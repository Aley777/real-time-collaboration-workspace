import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { CurrentUser } from './current-user.decorator';
import { WorkspaceService } from './workspace.service';

class CreateWorkspaceDto { @IsString() @MinLength(2) name!: string; @IsOptional() @IsString() description?: string; }
class AddMemberDto { @IsEmail() email!: string; }
class DocumentDto { @IsString() content!: string; }

@Controller('workspaces')
export class WorkspaceController {
  constructor(private service: WorkspaceService) {}
  @Get() list(@CurrentUser() user: any) { return this.service.list(user.sub); }
  @Post() create(@CurrentUser() user: any, @Body() dto: CreateWorkspaceDto) { return this.service.create(user.sub, dto.name, dto.description); }
  @Get(':id') detail(@CurrentUser() user: any, @Param('id') id: string) { return this.service.detail(id, user.sub); }
  @Post(':id/members') addMember(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: AddMemberDto) { return this.service.addMember(id, user.sub, dto.email); }
  @Put(':id/document') saveDocument(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: DocumentDto) { return this.service.saveDocument(id, user.sub, dto.content); }
}
