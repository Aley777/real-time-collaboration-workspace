import { Body, Controller, Param, Post, Put } from '@nestjs/common';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { CurrentUser } from './current-user.decorator';
import { TaskService } from './task.service';

class CreateTaskDto {
  @IsString() @MinLength(2) title!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']) priority?: 'LOW'|'MEDIUM'|'HIGH'|'URGENT';
  @IsOptional() @IsString() assigneeId?: string;
}
class UpdateTaskDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsIn(['TODO', 'IN_PROGRESS', 'DONE']) status?: 'TODO'|'IN_PROGRESS'|'DONE';
  @IsOptional() @IsIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']) priority?: 'LOW'|'MEDIUM'|'HIGH'|'URGENT';
  @IsOptional() @IsString() assigneeId?: string;
}
class CommentDto { @IsString() @MinLength(1) body!: string; }

@Controller()
export class TaskController {
  constructor(private service: TaskService) {}
  @Post('workspaces/:workspaceId/tasks') create(@CurrentUser() user: any, @Param('workspaceId') id: string, @Body() dto: CreateTaskDto) { return this.service.create(id, user.sub, dto); }
  @Put('tasks/:id') update(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: UpdateTaskDto) { return this.service.update(id, user.sub, dto); }
  @Post('tasks/:id/comments') comment(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: CommentDto) { return this.service.comment(id, user.sub, dto.body); }
}
