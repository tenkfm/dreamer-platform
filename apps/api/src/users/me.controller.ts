import { Body, Controller, Get, Patch } from '@nestjs/common';
import { UpdateProfileSchema, type Profile, type UpdateProfile } from '@dreamer/shared';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ProfileService } from './profile.service';

@Controller('me')
export class MeController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  get(@CurrentUser() user: AuthUser): Promise<Profile> {
    return this.profiles.get(user.id);
  }

  @Patch()
  update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) body: UpdateProfile,
  ): Promise<Profile> {
    return this.profiles.update(user.id, body);
  }
}
