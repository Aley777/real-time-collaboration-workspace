import { Controller, Get, Patch, Param } from '@nestjs/common';
import { CurrentUser } from './current-user.decorator';
import { PrismaService } from './prisma.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private prisma: PrismaService) {}
  @Get() list(@CurrentUser() user: any) {
    return this.prisma.notification.findMany({ where: { userId: user.sub }, orderBy: { createdAt: 'desc' }, take: 50 });
  }
  @Patch(':id/read') async markRead(@CurrentUser() user: any, @Param('id') id: string) {
    return this.prisma.notification.updateMany({ where: { id, userId: user.sub }, data: { read: true } });
  }
}
