import { Controller, Get, Query, Res } from '@nestjs/common';
import {
  MonthQuerySchema,
  type MonthInsight,
  type MonthQuery,
  type MorningInsight,
  type WeekInsight,
} from '@dreamer/shared';
import type { Response } from 'express';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { InsightsService } from './insights.service';

@Controller('insights')
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('week')
  week(@CurrentUser() user: AuthUser): Promise<WeekInsight> {
    return this.insights.week(user.id);
  }

  /** JSON `null` when there is no pattern - Nest would send an empty body for a null result. */
  @Get('morning')
  async morning(@CurrentUser() user: AuthUser, @Res() res: Response): Promise<void> {
    const insight: MorningInsight = await this.insights.morning(user.id);
    res.json(insight);
  }

  @Get('month')
  month(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(MonthQuerySchema)) query: MonthQuery,
  ): Promise<MonthInsight> {
    return this.insights.month(user.id, query.month);
  }
}
