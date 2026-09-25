import { Module } from '@nestjs/common';
import { Gate1ReportService } from './gate1-report.service';

@Module({ providers: [Gate1ReportService], exports: [Gate1ReportService] })
export class AcquisitionModule {}
