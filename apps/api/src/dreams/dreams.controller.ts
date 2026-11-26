import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  CreateDreamSchema,
  DreamListQuerySchema,
  UpdateDreamSchema,
  type CreateDream,
  type DreamList,
  type DreamListQuery,
  type UpdateDream,
  type DreamDetail,
  type DreamStatusResponse,
  AnswerDreamSchema,
  type AnswerDream,
} from '@dreamer/shared';
import type { Response } from 'express';
import { Attested } from '../attest/attested';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { AppException } from '../common/errors/app-exception';
import { UserRateLimit } from '../common/rate-limit/user-rate-limit';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { DreamStreamService } from './dream-stream.service';
import { DreamsService } from './dreams.service';

/** A malformed id is a 404 for the app, not a validation error it could act on. */
export const DreamId = new ParseUUIDPipe({
  exceptionFactory: () => new AppException('NOT_FOUND', 'Dream not found'),
});

@Controller('dreams')
export class DreamsController {
  constructor(
    private readonly dreams: DreamsService,
    private readonly stream: DreamStreamService,
  ) {}

  /** 201 when created, 200 when this clientId was already sent. */
  @Attested()
  @Post()
  @UserRateLimit({ name: 'dreams:create', limit: 10, windowSec: 60 })
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateDreamSchema)) body: CreateDream,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DreamDetail> {
    const { dream, created } = await this.dreams.create(user.id, body);
    res.status(created ? 201 : 200);
    return dream;
  }

  /** The journal: pages of 20, newest first; `emotion` and `q` narrow it. */
  @Get()
  @UserRateLimit({ name: 'dreams:list', limit: 120, windowSec: 60 })
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(DreamListQuerySchema)) query: DreamListQuery,
  ): Promise<DreamList> {
    return this.dreams.list(user.id, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', DreamId) id: string): Promise<DreamDetail> {
    return this.dreams.detail(user.id, id);
  }

  @Patch(':id')
  // Notes save as the user types: generous, but not a firehose.
  @UserRateLimit({ name: 'dreams:update', limit: 120, windowSec: 60 })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
    @Body(new ZodValidationPipe(UpdateDreamSchema)) body: UpdateDream,
  ): Promise<DreamDetail> {
    return this.dreams.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', DreamId) id: string): Promise<void> {
    return this.dreams.remove(user.id, id);
  }

  /** Server-Sent Events: step, text, then ready or error. Falls back to /status when dropped. */
  @Get(':id/events')
  events(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
    @Res() res: Response,
  ): Promise<void> {
    return this.stream.open(user.id, id, res);
  }

  @Get(':id/status')
  status(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
  ): Promise<DreamStatusResponse> {
    return this.dreams.status(user.id, id);
  }

  /** Answers to the waiting questions (BE-17); the reading goes on. 202 with the new status. */
  @Post(':id/answers')
  @UserRateLimit({ name: 'dreams:answers', limit: 12, windowSec: 60 })
  @HttpCode(202)
  answer(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
    @Body(new ZodValidationPipe(AnswerDreamSchema)) body: AnswerDream,
  ): Promise<DreamStatusResponse> {
    return this.dreams.answer(user.id, id, body);
  }

  @Post(':id/retry')
  @UserRateLimit({ name: 'dreams:retry', limit: 6, windowSec: 60 })
  @HttpCode(202)
  retry(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
  ): Promise<DreamStatusResponse> {
    return this.dreams.retry(user.id, id);
  }
}
