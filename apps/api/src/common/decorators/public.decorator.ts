import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/** Opens a route to callers without a session (health, sign-in, webhooks). */
export const Public = () => SetMetadata(IS_PUBLIC, true);
