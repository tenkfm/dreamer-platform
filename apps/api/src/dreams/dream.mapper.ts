import type {
  Dream,
  DreamAudio as AudioRow,
  DreamImage as ImageRow,
  DreamSymbol as SymbolRow,
  Interpretation as InterpretationRow,
  Lens,
} from '@prisma/client';
import {
  ApiErrorCodeSchema,
  GlyphSchema,
  LensTextsSchema,
  type AudioSummary,
  type DreamDetail,
  type DreamImage,
  type DreamListItem,
  type DreamVideo,
  ResearchReadingSchema,
} from '@dreamer/shared';
import { z } from 'zod';
import { IMAGE_WIDTHS } from '../images/image-style';
import { storageKeys } from '../storage/object-storage';

export type DreamWithRelations = Dream & {
  interpretation: InterpretationRow | null;
  symbols: SymbolRow[];
  images: ImageRow[];
  audio: AudioRow[];
};

export const DREAM_RELATIONS = {
  interpretation: true,
  symbols: { orderBy: { position: 'asc' } },
  images: { orderBy: { version: 'desc' } },
  audio: true,
  video: true,
} as const;

/** What is stored in Interpretation.content (schemaVersion 1; `research` since BE-17). */
export const StoredContentSchema = z.object({
  lenses: LensTextsSchema,
  forYou: z.string(),
  imagePrompt: z.string(),
  research: ResearchReadingSchema.optional(),
  traditionalSources: z.array(z.object({ title: z.string(), url: z.string() })).optional(),
});

type UrlOf = (key: string) => Promise<string>;

/** The image to show: the newest ready version, else the newest attempt. */
async function image(rows: ImageRow[], urlOf: UrlOf): Promise<DreamImage | null> {
  const shown = rows.find((row) => row.status === 'ready') ?? rows[0];
  if (!shown) return null;
  const key = shown.status === 'ready' ? shown.r2Key : null;
  const url = key ? await urlOf(key) : null;
  const latest = rows[0]!;
  return {
    status:
      latest.status === 'pending' && shown.status === 'ready' && latest !== shown
        ? 'pending'
        : shown.status,
    url,
    previewUrl: key ? await urlOf(storageKeys.imageVariant(key, IMAGE_WIDTHS.preview)) : null,
    thumbnailUrl: key ? await urlOf(storageKeys.imageVariant(key, IMAGE_WIDTHS.thumbnail)) : null,
    width: shown.width,
    height: shown.height,
    version: latest.version,
  };
}

async function audio(rows: AudioRow[], lens: Lens, urlOf: UrlOf): Promise<AudioSummary | null> {
  const row = rows.find((r) => r.lens === lens);
  if (!row) return null;
  return {
    status: row.status,
    url: row.status === 'ready' && row.r2Key ? await urlOf(row.r2Key) : null,
    durationSec: row.durationSec,
  };
}

/** Monday of the dream's week in the user's time zone, "2026-09-21". */
export function weekOf(date: Date, timeZone: string): string {
  const local = new Date(date.toLocaleString('en-US', { timeZone }));
  const monday = new Date(
    local.getFullYear(),
    local.getMonth(),
    local.getDate() - ((local.getDay() + 6) % 7),
  );
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
}

/**
 * A dream in the contract shape. `mainLens` is the profile's lens at the time
 * of the request (BE-02.4) - never stored with the dream. `text` and `notes`
 * arrive already decrypted.
 */
export async function toDreamDetail(
  dream: DreamWithRelations,
  mainLens: Lens,
  urlOf: UrlOf,
  video: DreamVideo | null = null,
): Promise<DreamDetail> {
  const stored = dream.interpretation
    ? StoredContentSchema.safeParse(dream.interpretation.content)
    : null;
  const errorCode = ApiErrorCodeSchema.safeParse(dream.errorCode);
  return {
    id: dream.id,
    clientId: dream.clientId,
    createdAt: dream.createdAt.toISOString(),
    recordedAt: dream.recordedAt?.toISOString() ?? null,
    title: dream.title,
    text: dream.text,
    emotions: dream.emotions,
    recurrence: dream.recurrence,
    someoneSpecific: dream.someoneSpecific,
    status: dream.status,
    analysisStep: dream.analysisStep,
    errorCode: errorCode.success ? errorCode.data : null,
    mainLens,
    interpretation:
      stored?.success && dream.interpretation
        ? {
            lenses: stored.data.lenses,
            forYou: stored.data.forYou,
            symbols: dream.symbols.map((s) => ({
              name: s.name,
              meaning: s.meaning,
              icon: GlyphSchema.catch('sparkle').parse(s.icon),
              keyword: s.keyword,
            })),
            safetyFlag: dream.interpretation.safetyFlag,
            research: stored.data.research ?? null,
            traditionalSources: stored.data.traditionalSources ?? null,
          }
        : null,
    image: await image(dream.images, urlOf),
    audio: {
      psychology: await audio(dream.audio, 'psychology', urlOf),
      spiritual: await audio(dream.audio, 'spiritual', urlOf),
      dreamBook: await audio(dream.audio, 'dreamBook', urlOf),
    },
    video,
    notes: dream.notes,
    updatedAt: dream.updatedAt.toISOString(),
  };
}

export async function toDreamListItem(
  dream: Dream & { symbols: SymbolRow[]; images: ImageRow[] },
  timeZone: string,
  urlOf: UrlOf,
  snippet: string | null = null,
): Promise<DreamListItem> {
  const ready = dream.images.find((row) => row.status === 'ready' && row.r2Key);
  return {
    id: dream.id,
    createdAt: dream.createdAt.toISOString(),
    weekOf: weekOf(dream.createdAt, timeZone),
    title: dream.title,
    status: dream.status,
    emotions: dream.emotions,
    thumbnailUrl: ready?.r2Key
      ? await urlOf(storageKeys.imageVariant(ready.r2Key, IMAGE_WIDTHS.thumbnail))
      : null,
    symbols: dream.symbols.map((s) => s.name),
    snippet,
  };
}
