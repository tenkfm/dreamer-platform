import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AccountDeletionService } from './account-deletion.service';
import { AccountController } from './account.controller';
import { CleanupProcessor } from './cleanup.processor';

@Module({
  imports: [AuthModule],
  controllers: [AccountController],
  providers: [AccountDeletionService, CleanupProcessor],
  exports: [AccountDeletionService],
})
export class AccountModule {}
