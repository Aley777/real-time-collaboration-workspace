import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { PrismaService } from './prisma.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { WorkspaceController } from './workspace.controller';
import { WorkspaceService } from './workspace.service';
import { TaskController } from './task.controller';
import { TaskService } from './task.service';
import { RealtimeGateway } from './realtime.gateway';
import { NotificationsController } from './notifications.controller';
import { HealthController } from './health.controller';

@Module({
  imports: [JwtModule.register({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '7d' } })],
  controllers: [AuthController, WorkspaceController, TaskController, NotificationsController, HealthController],
  providers: [
    PrismaService, AuthService, WorkspaceService, TaskService, RealtimeGateway,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
