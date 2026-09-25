import { Module } from '@nestjs/common';
import { ALERTER, ChannelAlerter } from './alerter';
import { HealthMonitorService } from './health-monitor.service';

@Module({
  providers: [HealthMonitorService, { provide: ALERTER, useClass: ChannelAlerter }],
  exports: [HealthMonitorService],
})
export class MonitoringModule {}
