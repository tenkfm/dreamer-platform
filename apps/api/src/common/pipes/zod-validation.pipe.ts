import { Injectable, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { AppException } from '../errors/app-exception';

/**
 * Validates a handler argument against a zod schema from @dreamer/shared, so
 * the API, openapi.yaml and (later) the web forms enforce one contract.
 *
 *   @Post() create(@Body(new ZodValidationPipe(CreateDreamSchema)) dto: CreateDream) {}
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new AppException('VALIDATION_FAILED', 'Request validation failed', {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}
