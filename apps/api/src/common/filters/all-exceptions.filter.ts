import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { API_ERROR_CODES, type ApiErrorBody, type ApiErrorCode } from '@dreamer/shared';
import type { Request, Response } from 'express';

/** Default code for an HttpException that was not raised as an AppException. */
const CODE_BY_STATUS: Record<number, ApiErrorCode> = {
  400: 'VALIDATION_FAILED',
  401: 'AUTH_REQUIRED',
  402: 'PREMIUM_REQUIRED',
  403: 'AUTH_REQUIRED',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
};

/**
 * The body parser rejects before any Nest code runs. A body over the limit
 * arrives as an http-errors object (`expose`: the client's fault, 4xx) rather
 * than an HttpException, and would otherwise be a 500.
 */
const clientBodyError = (e: unknown): number | null => {
  const err = e as { expose?: unknown; status?: unknown } | null;
  return err?.expose === true && typeof err.status === 'number' && err.status < 500
    ? err.status
    : null;
};
/**
 * Malformed JSON reaches us as Nest's BadRequestException carrying V8's
 * message, which quotes the body - part of a dream, possibly. Our own 400s
 * always carry a code, so a bare one gets this instead.
 */
const UNREADABLE = 'The request body or parameters cannot be read';

const isKnownCode = (value: unknown): value is ApiErrorCode =>
  typeof value === 'string' && (API_ERROR_CODES as readonly string[]).includes(value);

/**
 * Every failure leaves the API in the same shape -
 * `{ error: { code, message, details } }` - so the iOS app has one decoder.
 *
 * An unexpected error says nothing beyond that it happened: messages from a
 * driver or a parser routinely quote SQL, a connection string or a user's
 * dream. Those go to the log (with the request id), never to the client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Http');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    if (response.headersSent) return;

    const { status, body, retryAfterSec } = this.describe(exception);
    if (retryAfterSec) response.setHeader('Retry-After', String(retryAfterSec));

    if (status >= 500) {
      this.logger.error(
        { err: exception, method: request.method, path: request.route?.path ?? request.path },
        `${request.method} ${request.path} -> ${status}`,
      );
    }
    response.status(status).json(body);
  }

  private describe(exception: unknown): {
    status: number;
    body: ApiErrorBody;
    retryAfterSec?: number;
  } {
    if (exception instanceof ThrottlerException) {
      const retryAfterSec = 60;
      return {
        status: HttpStatus.TOO_MANY_REQUESTS,
        retryAfterSec,
        body: {
          error: { code: 'RATE_LIMITED', message: 'Too many requests', details: { retryAfterSec } },
        },
      };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const record =
        typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
      const code = isKnownCode(record.code)
        ? record.code
        : (CODE_BY_STATUS[status] ?? 'INTERNAL_ERROR');
      const message =
        !isKnownCode(record.code) && status === 400
          ? UNREADABLE
          : typeof record.message === 'string'
            ? record.message
            : typeof payload === 'string'
              ? payload
              : exception.message;
      const details =
        record.details && typeof record.details === 'object' && !Array.isArray(record.details)
          ? (record.details as Record<string, unknown>)
          : Array.isArray(record.details)
            ? { issues: record.details }
            : undefined;
      const retryAfterSec =
        typeof details?.retryAfterSec === 'number' ? details.retryAfterSec : undefined;
      return {
        status,
        retryAfterSec,
        body: { error: { code, message, ...(details ? { details } : {}) } },
      };
    }
    const bodyStatus = clientBodyError(exception);
    if (bodyStatus)
      return {
        status: bodyStatus,
        body: {
          error: {
            code:
              bodyStatus === 413
                ? 'VALIDATION_FAILED'
                : (CODE_BY_STATUS[bodyStatus] ?? 'VALIDATION_FAILED'),
            message: bodyStatus === 413 ? 'The request body is too large' : UNREADABLE,
          },
        },
      };
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { error: { code: 'INTERNAL_ERROR', message: 'Unexpected error' } },
    };
  }
}
