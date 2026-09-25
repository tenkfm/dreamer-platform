import { z } from 'zod';

export const UuidSchema = z.uuid();
export const IsoDateTimeSchema = z.iso.datetime({ offset: true });
/** Local wall-clock time, "07:30". */
export const TimeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM, 24-hour');
/** IANA time zone, e.g. "Europe/Warsaw". Checked for shape here and by Intl on the server. */
export const TimeZoneSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$|^UTC$/);

/** Opaque pagination cursor; the client passes back what it got. */
export const CursorSchema = z.string().min(1).max(200);

/** `{ items, nextCursor }` - nextCursor is null on the last page. */
export const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), nextCursor: CursorSchema.nullable() });

/** Words in a text, the unit of the interpretation length rules. */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Upper bounds of user input (also checked by the API before any AI call). */
export const INPUT_LIMITS = {
  dreamTextMaxChars: 6000,
  dreamTextMinChars: 3,
  notesMaxChars: 4000,
  nameMaxChars: 60,
  clientIdMaxChars: 64,
} as const;
