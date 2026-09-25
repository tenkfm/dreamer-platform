import { Controller, Delete, HttpCode } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { AccountDeletionService } from './account-deletion.service';

@Controller('me')
export class AccountController {
  constructor(private readonly deletions: AccountDeletionService) {}

  /** Irreversible: the account, every dream and every file. */
  @Delete()
  @HttpCode(204)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async delete(@CurrentUser() user: AuthUser): Promise<void> {
    await this.deletions.deleteAccount(user.id);
  }
}
