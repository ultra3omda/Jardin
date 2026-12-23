import { Module } from '@nestjs/common';

import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
import { PromotionHistoryService } from './promotion-history.service';
import { PromotionController } from './promotion.controller';
import { PromotionService } from './promotion.service';
import { TimetableService } from './timetable.service';

/** V4 — Classes + Teachers assignments + EDT TimeSlots. G7 — passage de classe. */
@Module({
  controllers: [ClassesController, PromotionController],
  providers: [ClassesService, PromotionService, PromotionHistoryService, TimetableService],
  exports: [ClassesService],
})
export class ClassesModule {}
