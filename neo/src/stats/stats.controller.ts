import { Controller, Get } from '@nestjs/common';
import { StatsService } from './stats.service';

@Controller('api')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('stats')
  getStats() {
    const s = this.stats.getStats();
    return { success: true, ...s, timestamp: new Date().toISOString() };
  }

  @Get('status')
  getStatus() {
    return { status: 'online', runtime: 'nestjs', timestamp: new Date().toISOString() };
  }

  @Get('activity')
  getActivity() {
    return { success: true, items: this.stats.recent(20) };
  }
}
