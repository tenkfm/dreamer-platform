import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DreamsModule } from '../dreams/dreams.module';
import { UsersModule } from '../users/users.module';
import { AccountDeletionService } from './account-deletion.service';
import { AccountController } from './account.controller';
import { CleanupProcessor } from './cleanup.processor';
import { DataExportService } from './data-export.service';
import { RetentionService } from './retention.service';

@Module({
  imports: [AuthModule, DreamsModule, UsersModule],
  controllers: [AccountController],
  providers: [AccountDeletionService, CleanupProcessor, DataExportService, RetentionService],
  exports: [AccountDeletionService],
})
export class AccountModule {}
