import type { DreamSummary } from '@dreamer/shared/web';
import { paths } from '@/shared/config/paths';

/** Placeholder until the generated image arrives (docs/04: the image comes after the interpretation). */
export const DREAM_IMAGE_PLACEHOLDER = '/images/sky-tall.webp';

/** Where a dream opens: its interpretation, or the analysis while it is still being read. */
export function dreamPath(dream: Pick<DreamSummary, 'id' | 'status'>): string {
  return dream.status === 'ANALYZING' ? paths.analysis(dream.id) : paths.dream(dream.id);
}
