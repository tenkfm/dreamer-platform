import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common';
import { AiKindSchemaForExport, EmotionSchema, LensSchema, RecurrenceSchema } from './enums';
import { LensTextsSchema } from './interpretation';
import { DreamSymbolSchema } from './dreams';
import { ProfileSchema } from './profile';
import { PlanIdSchema, StoreSchema, SubscriptionStatusSchema } from './subscription';

/**
 * GET /v1/me/export - everything the service holds about a person (GDPR
 * art. 15 and 20), in one JSON document. Files (images, voice-overs) are
 * links valid for an hour.
 */
export const DataExportSchema = z.object({
  format: z.literal('dreamer-export-v1'),
  exportedAt: IsoDateTimeSchema,
  account: z.object({
    id: UuidSchema,
    email: z.string().nullable(),
    createdAt: IsoDateTimeSchema,
    signInMethods: z.array(z.enum(['apple', 'google', 'email'])),
    paywallVariant: z.string().nullable(),
    freeInterpretationsUsed: z.number().int(),
  }),
  profile: ProfileSchema,
  subscription: z
    .object({
      status: SubscriptionStatusSchema,
      plan: PlanIdSchema.nullable(),
      store: StoreSchema.nullable(),
      expiresAt: IsoDateTimeSchema.nullable(),
      willRenew: z.boolean(),
    })
    .nullable(),
  devices: z.array(
    z.object({
      platform: z.string(),
      environment: z.string(),
      /** The last characters only - enough to recognise a device. */
      tokenEnding: z.string(),
      registeredAt: IsoDateTimeSchema,
      lastSeenAt: IsoDateTimeSchema,
    }),
  ),
  dreams: z.array(
    z.object({
      id: UuidSchema,
      createdAt: IsoDateTimeSchema,
      recordedAt: IsoDateTimeSchema.nullable(),
      title: z.string().nullable(),
      text: z.string(),
      emotions: z.array(EmotionSchema),
      recurrence: RecurrenceSchema.nullable(),
      someoneSpecific: z.boolean().nullable(),
      notes: z.string(),
      interpretation: z
        .object({
          lenses: LensTextsSchema.or(z.record(z.string(), z.string())),
          forYou: z.string(),
          symbols: z.array(DreamSymbolSchema),
          safetyFlag: z.boolean(),
          createdAt: IsoDateTimeSchema,
        })
        .nullable(),
      images: z.array(
        z.object({
          version: z.number().int(),
          url: z.string().url(),
          createdAt: IsoDateTimeSchema,
        }),
      ),
      voiceOvers: z.array(
        z.object({ lens: LensSchema, url: z.string().url(), durationSec: z.number().nullable() }),
      ),
    }),
  ),
  /** How the account used the AI features (counts, no content). */
  aiUsage: z.array(z.object({ kind: AiKindSchemaForExport, calls: z.number().int() })),
});
export type DataExport = z.infer<typeof DataExportSchema>;
