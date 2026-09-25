import {
  AnalysisStatusSchema,
  DreamSchema,
  DreamSummarySchema,
  InsightSchema,
  MonthSummarySchema,
  PlanSchema,
  ProfileSchema,
  RecordingUploadSchema,
  RedirectSchema,
  SessionSchema,
  SubscriptionSchema,
  SymbolDetailSchema,
  SymbolTileSchema,
  WeekStripSchema,
} from '@dreamer/shared/web';
import { z } from 'zod';
import { ApiError, type HttpClient } from '@/shared/api/http-client';
import { NotFoundError, type Gateways } from '../contracts';

const DraftCreatedSchema = z.object({ id: z.string() });

/** Maps a 404 to the transport-neutral NotFoundError the screens understand. */
async function orNotFound<T>(what: string, call: Promise<T>): Promise<T> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) throw new NotFoundError(what);
    throw error;
  }
}

/** The NestJS API (docs/04, "API"). The session travels as an httpOnly cookie. */
export function createHttpGateways(http: HttpClient): Gateways {
  return {
    auth: {
      async session() {
        try {
          return await http.get('/auth/session', SessionSchema);
        } catch (error) {
          if (error instanceof ApiError && error.isUnauthorized) return null;
          throw error;
        }
      },
      requestMagicLink: (email, mode) => http.send('POST', '/auth/magic-link', { email, mode }),
      googleUrl: (mode) => http.url(`/auth/google?mode=${mode}`),
      // The API verified the link and set the cookie before redirecting to /auth/callback.
      completeSignIn: () => http.get('/auth/session', SessionSchema),
      signOut: () => http.send('POST', '/auth/logout'),
    },

    profile: {
      get: () => http.get('/me', ProfileSchema),
      update: (patch) => http.patch('/me', patch, ProfileSchema),
      deleteAccount: () => http.send('DELETE', '/me'),
    },

    dreams: {
      list: () => http.get('/dreams', z.array(DreamSummarySchema)),
      get: (id) => orNotFound('Dream', http.get(`/dreams/${encodeURIComponent(id)}`, DreamSchema)),
      updateNotes: (id, notes) =>
        http.send('PATCH', `/dreams/${encodeURIComponent(id)}`, { notes }),
      async createDraft(input) {
        const { id } = await http.post('/dreams', input, DraftCreatedSchema);
        return { draftId: id };
      },
      analysisStatus: (draftId) =>
        orNotFound(
          'Dream',
          http.get(`/dreams/${encodeURIComponent(draftId)}/status`, AnalysisStatusSchema),
        ),
    },

    recordings: {
      upload(blob, mimeType) {
        const form = new FormData();
        const extension = mimeType.includes('mp4')
          ? 'm4a'
          : mimeType.includes('ogg')
            ? 'ogg'
            : 'webm';
        form.append('audio', blob, `dream.${extension}`);
        return http.post('/recordings', form, RecordingUploadSchema);
      },
    },

    library: {
      symbols(query, category) {
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        if (category) params.set('category', category);
        const qs = params.toString();
        return http.get(`/library/symbols${qs ? `?${qs}` : ''}`, z.array(SymbolTileSchema));
      },
      symbol: (id) =>
        orNotFound(
          'Symbol',
          http.get(`/library/symbols/${encodeURIComponent(id)}`, SymbolDetailSchema),
        ),
    },

    billing: {
      plans: () => http.get('/billing/plans', z.array(PlanSchema)),
      startCheckout: (plan) => http.post('/billing/checkout', { plan }, RedirectSchema),
      portalUrl: () => http.post('/billing/portal', undefined, RedirectSchema),
      subscription: () => http.get('/billing/subscription', SubscriptionSchema),
    },

    insights: {
      week: () => http.get('/insights/week', WeekStripSchema),
      morningInsight: () => http.get('/insights/morning', InsightSchema.nullable()),
      month: () => http.get('/insights/month', MonthSummarySchema),
    },
  };
}
