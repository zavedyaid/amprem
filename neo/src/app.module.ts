import { Module } from '@nestjs/common';
import { ActivateController } from './activate/activate.controller';
import { FirebaseService } from './firebase/firebase.service';
import { PagesController } from './pages/pages.controller';
import { StatsController } from './stats/stats.controller';
import { StatsService } from './stats/stats.service';

@Module({
  controllers: [PagesController, ActivateController, StatsController],
  providers: [FirebaseService, StatsService]
})
export class AppModule {}
