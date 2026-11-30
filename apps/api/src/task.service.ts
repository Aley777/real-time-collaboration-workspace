import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class TaskService {
  constructor(private prisma: PrismaService, private realtime: RealtimeGateway) {}
  private async member(workspaceId: string, userId: string) {
    const m = await this.prisma.membership.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!m) throw new ForbiddenException('Workspace membership required');
    return m;
  }
  async create(workspaceId: string, userId: string, data: any) {
    await this.member(workspaceId, userId);
    if (data.assigneeId) await this.member(workspaceId, data.assigneeId);
    const task = await this.prisma.task.create({ data: { ...data, workspaceId }, include: { assignee: { select: { id: true, name: true } } } });
    await this.activity(workspaceId, userId, 'TASK_CREATED', `Created task "${task.title}"`);
    this.realtime.emitWorkspace(workspaceId, 'task:created', task);
    if (task.assigneeId) await this.notify(task.assigneeId, 'Task assigned', `You were assigned "${task.title}"`);
    return task;
  }
  async update(id: string, userId: string, data: any) {
    const old = await this.prisma.task.findUnique({ where: { id } });
    if (!old) throw new NotFoundException('Task not found');
    await this.member(old.workspaceId, userId);
    if (data.assigneeId) await this.member(old.workspaceId, data.assigneeId);
    const task = await this.prisma.task.update({ where: { id }, data, include: { assignee: { select: { id: true, name: true } } } });
    await this.activity(old.workspaceId, userId, 'TASK_UPDATED', `Updated task "${task.title}"`);
    this.realtime.emitWorkspace(old.workspaceId, 'task:updated', task);
    if (task.assigneeId && task.assigneeId !== userId) await this.notify(task.assigneeId, 'Task updated', `"${task.title}" was updated`);
    return task;
  }
  async comment(id: string, userId: string, body: string) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');
    await this.member(task.workspaceId, userId);
    const comment = await this.prisma.comment.create({ data: { taskId: id, authorId: userId, body }, include: { author: { select: { id: true, name: true } } } });
    await this.activity(task.workspaceId, userId, 'COMMENT_ADDED', `Commented on "${task.title}"`);
    this.realtime.emitWorkspace(task.workspaceId, 'comment:created', { taskId: id, comment });
    return comment;
  }
  private async activity(workspaceId: string, actorId: string, action: string, detail: string) {
    const activity = await this.prisma.activity.create({ data: { workspaceId, actorId, action, detail }, include: { actor: { select: { id: true, name: true } } } });
    this.realtime.emitWorkspace(workspaceId, 'activity:new', activity);
  }
  private async notify(userId: string, title: string, body: string) {
    const notification = await this.prisma.notification.create({ data: { userId, title, body } });
    this.realtime.emitUser(userId, 'notification:new', notification);
  }
}
