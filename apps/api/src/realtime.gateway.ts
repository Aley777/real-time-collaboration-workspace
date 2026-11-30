import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer, OnGatewayInit } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { createClient, RedisClientType } from 'redis';
import { createAdapter } from '@socket.io/redis-adapter';
import { PrismaService } from './prisma.service';

@WebSocketGateway({
  cors: { origin: (process.env.WEB_ORIGIN || 'http://localhost:3000').split(',').map(v => v.trim()) },
  maxHttpBufferSize: 1e6,
})
export class RealtimeGateway implements OnGatewayInit {
  @WebSocketServer() server!: Server;
  private pubClient?: RedisClientType;
  private subClient?: RedisClientType;

  constructor(private jwt: JwtService, private prisma: PrismaService) {}

  async afterInit(server: Server) {
    if (!process.env.REDIS_URL) return; // Single-process development fallback.
    this.pubClient = createClient({ url: process.env.REDIS_URL });
    this.subClient = this.pubClient.duplicate();
    this.pubClient.on('error', e => console.error('Redis publisher:', e.message));
    this.subClient.on('error', e => console.error('Redis subscriber:', e.message));
    await Promise.all([this.pubClient.connect(), this.subClient.connect()]);
    server.adapter(createAdapter(this.pubClient, this.subClient));
  }

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token;
      if (!token) return client.disconnect();
      const payload = await this.jwt.verifyAsync(token);
      if (!payload.sub) return client.disconnect();
      client.data.userId = payload.sub;
      await client.join(`user:${payload.sub}`);
    } catch { client.disconnect(); }
  }

  @SubscribeMessage('workspace:join')
  async joinWorkspace(@ConnectedSocket() client: Socket, @MessageBody() workspaceId: string) {
    if (typeof workspaceId !== 'string' || workspaceId.length > 128) return { joined: false };
    const membership = await this.prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: client.data.userId, workspaceId } }, select: { id: true },
    });
    if (!membership) return { joined: false, error: 'Workspace membership required' };
    await client.join(`workspace:${workspaceId}`);
    return { joined: true };
  }

  @SubscribeMessage('document:update')
  async updateDocument(@ConnectedSocket() client: Socket, @MessageBody() payload: { workspaceId?: string; content?: string }) {
    if (!payload || typeof payload.workspaceId !== 'string' || typeof payload.content !== 'string')
      return { saved: false, error: 'Invalid document payload' };
    if (payload.content.length > 100_000) return { saved: false, error: 'Document is too large' };
    const membership = await this.prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: client.data.userId, workspaceId: payload.workspaceId } }, select: { id: true },
    });
    if (!membership) return { saved: false, error: 'Workspace membership required' };
    const document = await this.prisma.workspaceDocument.upsert({
      where: { workspaceId: payload.workspaceId }, update: { content: payload.content },
      create: { workspaceId: payload.workspaceId, content: payload.content },
    });
    const update = { workspaceId: payload.workspaceId, content: document.content, updatedAt: document.updatedAt, updatedBy: client.data.userId };
    this.server.to(`workspace:${payload.workspaceId}`).emit('document:updated', update);
    return { saved: true, updatedAt: document.updatedAt };
  }

  emitWorkspace(workspaceId: string, event: string, payload: unknown) {
    this.server.to(`workspace:${workspaceId}`).emit(event, payload);
  }
  emitUser(userId: string, event: string, payload: unknown) {
    this.server.to(`user:${userId}`).emit(event, payload);
  }
  async onModuleDestroy() {
    await Promise.all([
      this.pubClient?.isOpen ? this.pubClient.quit() : Promise.resolve(),
      this.subClient?.isOpen ? this.subClient.quit() : Promise.resolve(),
    ]);
  }
}
