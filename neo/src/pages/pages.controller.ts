import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { homeView } from '../views/home';
import { guideView, statusView } from '../views/pages';
import { StatsService } from '../stats/stats.service';

@Controller()
export class PagesController {
  constructor(private readonly stats: StatsService) {}

  private html(res: Response, markup: string) {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    res.send(markup);
  }

  @Get()
  home(@Res() res: Response) {
    this.html(res, homeView(this.stats.getStats()));
  }

  @Get('panduan')
  guide(@Res() res: Response) {
    this.html(res, guideView());
  }

  @Get('status')
  status(@Res() res: Response) {
    this.html(res, statusView(this.stats.getStats(), this.stats.recent(10)));
  }

  @Get('healthz')
  health(@Res() res: Response) {
    res.json({ ok: true, ts: new Date().toISOString() });
  }
}
