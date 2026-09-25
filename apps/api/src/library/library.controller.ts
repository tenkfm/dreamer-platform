import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  LibraryQuerySchema,
  type LibraryQuery,
  type LibrarySymbol,
  type LibrarySymbolList,
} from '@dreamer/shared';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { LibraryService } from './library.service';

const Slug = new ZodValidationPipe(
  z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(80),
);

@Controller('library/symbols')
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(LibraryQuerySchema)) query: LibraryQuery,
  ): Promise<LibrarySymbolList> {
    return this.library.list(query);
  }

  @Get(':slug')
  detail(@Param('slug', Slug) slug: string): Promise<LibrarySymbol> {
    return this.library.detail(slug);
  }
}
