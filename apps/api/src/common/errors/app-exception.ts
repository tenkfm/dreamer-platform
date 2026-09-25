import { HttpException } from '@nestjs/common';
import { API_ERROR_STATUS, type ApiErrorCode } from '@dreamer/shared';

/**
 * The one way a handler reports a failure the client should act on. The code
 * decides the HTTP status (shared table), so a code can never go out with two
 * different statuses from two different places.
 *
 *   throw new AppException('PREMIUM_REQUIRED', 'A subscription is required');
 */
export class AppException extends HttpException {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, details }, API_ERROR_STATUS[code]);
  }
}

export const notFound = (what: string) => new AppException('NOT_FOUND', `${what} not found`);
