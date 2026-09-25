import { Controller, Delete, Get, HttpCode, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { DataExport } from '@dreamer/shared';
import type { Response } from 'express';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { UserRateLimit } from '../common/rate-limit/user-rate-limit';
import { AccountDeletionService } from './account-deletion.service';
import { DataExportService } from './data-export.service';

@Controller('me')
export class AccountController {
  constructor(
    private readonly deletions: AccountDeletionService,
    private readonly exports: DataExportService,
  ) {}

  /** All personal data as one JSON file (GDPR access and portability). */
  @Get('export')
  @UserRateLimit({ name: 'me:export', limit: 3, windowSec: 3600 })
  async export(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataExport> {
    const data = await this.exports.export(user.id);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="dreamer-export-${data.exportedAt.slice(0, 10)}.json"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    return data;
  }

  /** Irreversible: the account, every dream and every file. */
  @Delete()
  @HttpCode(204)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async delete(@CurrentUser() user: AuthUser): Promise<void> {
    await this.deletions.deleteAccount(user.id);
  }
}
