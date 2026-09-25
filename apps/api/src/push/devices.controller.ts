import { Body, Controller, Delete, HttpCode, Post } from '@nestjs/common';
import {
  RegisterDeviceSchema,
  UnregisterDeviceSchema,
  type RegisterDevice,
  type UnregisterDevice,
} from '@dreamer/shared';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PushService } from './push.service';

@Controller('devices')
export class DevicesController {
  constructor(private readonly push: PushService) {}

  /** On every launch with notification permission: registers or refreshes this device's token. */
  @Post()
  @HttpCode(204)
  register(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(RegisterDeviceSchema)) body: RegisterDevice,
  ): Promise<void> {
    return this.push.register(user.id, body);
  }

  /** On sign-out, or when the user turns notifications off. */
  @Delete()
  @HttpCode(204)
  unregister(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(UnregisterDeviceSchema)) body: UnregisterDevice,
  ): Promise<void> {
    return this.push.unregister(user.id, body.token);
  }
}
