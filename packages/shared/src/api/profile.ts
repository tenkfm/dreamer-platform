import { z } from 'zod';
import {
  INPUT_LIMITS,
  IsoDateTimeSchema,
  TimeOfDaySchema,
  TimeZoneSchema,
  UuidSchema,
} from './common';
import { GoalSchema, LensSchema } from './enums';

export const ReminderSchema = z.object({
  enabled: z.boolean(),
  /** Local time "07:30" in `timezone`. */
  time: TimeOfDaySchema,
});
export type Reminder = z.infer<typeof ReminderSchema>;

/** GET /v1/me */
export const ProfileSchema = z.object({
  id: UuidSchema,
  email: z.string().email().nullable(),
  name: z.string().nullable(),
  goal: GoalSchema.nullable(),
  preferredLens: LensSchema,
  reminder: ReminderSchema,
  timezone: TimeZoneSchema,
  nightMode: z.boolean(),
  createdAt: IsoDateTimeSchema,
});
export type Profile = z.infer<typeof ProfileSchema>;

/** PATCH /v1/me - any subset; quiz answers are sent right after sign-up. */
export const UpdateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(INPUT_LIMITS.nameMaxChars).nullable(),
    goal: GoalSchema.nullable(),
    preferredLens: LensSchema,
    reminder: ReminderSchema.partial(),
    timezone: TimeZoneSchema,
    nightMode: z.boolean(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Nothing to update');
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;
