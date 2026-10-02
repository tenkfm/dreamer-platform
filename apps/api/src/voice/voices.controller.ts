import { Controller, Get } from '@nestjs/common';
import type { VoiceList } from '@dreamer/shared';
import { VoicesService } from './voices.service';

/** Settings -> Voice: the voices to pick from; the pick is saved with PATCH /v1/me { voice }. */
@Controller('voices')
export class VoicesController {
  constructor(private readonly voices: VoicesService) {}

  @Get()
  list(): Promise<VoiceList> {
    return this.voices.list();
  }
}
