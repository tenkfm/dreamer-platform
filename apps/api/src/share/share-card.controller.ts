import { Controller, Get, Param, Res } from '@nestjs/common';
import type { ShareCard } from '@dreamer/shared';
import type { Response } from 'express';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { DreamId } from '../dreams/dreams.controller';
import { ShareCardService } from './share-card.service';

@Controller('dreams')
export class ShareCardController {
  constructor(private readonly cards: ShareCardService) {}

  /** 200 with the card, or 202 (empty, Retry-After: 1) while it is rendered. */
  @Get(':id/share-card')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', DreamId) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ShareCard | undefined> {
    const card = await this.cards.get(user.id, id);
    if (card) return card;
    res.status(202).setHeader('Retry-After', '1');
    return undefined;
  }
}
