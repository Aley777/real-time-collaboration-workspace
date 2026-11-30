import { Controller, Get } from '@nestjs/common';
import { Public } from './public.decorator';
@Controller()
export class HealthController {
  @Public() @Get('health') health() { return { status: 'ok', service: 'collabspace-api' }; }
}
