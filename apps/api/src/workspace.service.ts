import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class WorkspaceService {
  constructor(private prisma: PrismaService, private realtime: RealtimeGateway) {}
  async list(userId: string) {
    return this.prisma.workspace.findMany({
      where: { members: { some: { userId } } },
      include: { members: { include: { user: { select: { id: true, name: true, email: true } } } }, _count: { select: { tasks: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }
  async create(userId: string, name: string, description?: string) {
    return this.prisma.workspace.create({
      data: { name, description, members: { create: { userId, role: 'OWNER' } }, document: { create: {} } },
      include: { members: true },
    });
  }
  async assertMember(workspaceId: string, userId: string) {
    const member = await this.prisma.membership.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!member) throw new ForbiddenException('You are not a member of this workspace');
    return member;
  }
  async detail(workspaceId: string, userId: string) {
    await this.assertMember(workspaceId, userId);
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        members: { include: { user: { select: { id: true, name: true, email: true } } } },
        tasks: { include: { assignee: { select: { id: true, name: true, email: true } }, comments: { include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' } } }, orderBy: { updatedAt: 'desc' } },
        activities: { include: { actor: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' }, take: 30 },
        document: true,
      },
    });
    if (!workspace) throw new NotFoundException('Workspace not found');
    return workspace;
  }
  async addMember(workspaceId: string, actorId: string, email: string) {
    const actor = await this.assertMember(workspaceId, actorId);
    if (!['OWNER', 'ADMIN'].includes(actor.role)) throw new ForbiddenException('Only workspace admins can add members');
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user) throw new NotFoundException('No account found for this email. Ask them to register first.');
    const membership = await this.prisma.membership.upsert({
      where: { userId_workspaceId: { userId: user.id, workspaceId } },
      update: {},
      create: { userId: user.id, workspaceId, role: 'MEMBER' },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    await this.prisma.notification.create({ data: { userId: user.id, title: 'Workspace invitation', body: 'You were added to a workspace.' } });
    this.realtime.emitUser(user.id, 'notification:new', { title: 'Workspace invitation', body: 'You were added to a workspace.' });
    return membership;
  }
  async saveDocument(workspaceId: string, userId: string, content: string) {
    await this.assertMember(workspaceId, userId);
    const document = await this.prisma.workspaceDocument.upsert({
      where: { workspaceId }, update: { content }, create: { workspaceId, content },
    });
    this.realtime.emitWorkspace(workspaceId, 'document:updated', { content, updatedAt: document.updatedAt, updatedBy: userId });
    return document;
  }
}
