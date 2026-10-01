import { z } from 'zod';

/*
  The free web dream interpreter on dreamerapp.io (/dream-interpreter). The
  site reaches these endpoints through its own proxy, never the browser
  directly: one lens and three symbols for free, the rest of Dreamer behind
  the App Store link.
*/

export const WEB_EMOTIONS = ['anxious', 'calm', 'scared', 'happy', 'confused'] as const;
export const WebEmotionSchema = z.enum(WEB_EMOTIONS);

/** Where the visitor is: decides the call to action (App Store, QR + email, Android waitlist). */
export const WebPlatformSchema = z.enum(['ios', 'android', 'desktop']);

/** An anonymous per-browser id the site keeps in localStorage - the unit of the daily limit. */
const DeviceId = z.uuid();

export const WebInterpretRequestSchema = z.object({
  text: z.string().trim().min(20).max(3000),
  emotions: z.array(WebEmotionSchema).max(5).default([]),
  deviceId: DeviceId,
  /** Cloudflare Turnstile token; required once the server has a Turnstile key. */
  turnstileToken: z.string().max(2048).optional(),
});
export type WebInterpretRequest = z.infer<typeof WebInterpretRequestSchema>;

export const WebSymbolSchema = z.object({
  /** 1-3 words, e.g. "Staircase down". */
  name: z.string(),
  /** 2-8 words. */
  meaning: z.string(),
});

export const WebInterpretationSchema = z.object({
  /** Short id: the share link's last segment. */
  id: z.string(),
  title: z.string(),
  /** The free lens. */
  lens: z.literal('psychology'),
  /** 120-150 words. */
  text: z.string(),
  symbols: z.array(WebSymbolSchema),
  /**
   * The dream suggests self-harm, abuse or acute distress: the page shows the
   * support block instead of an interpretation (`text` is then a gentle note).
   */
  safetyFlag: z.boolean(),
  /** Free interpretations left today on this device. */
  remainingToday: z.number().int().min(0),
});
export type WebInterpretation = z.infer<typeof WebInterpretationSchema>;

export const WebShareRequestSchema = z.object({ deviceId: DeviceId });
export const WebShareSchema = z.object({ url: z.url() });
export type WebShare = z.infer<typeof WebShareSchema>;

export const WebLeadSourceSchema = z.enum(['send_to_phone', 'android_waitlist']);

export const WebLeadRequestSchema = z.object({
  email: z.email().max(254),
  source: WebLeadSourceSchema,
  /** The visitor ticked "send me news and tips about my dreams". */
  marketingConsent: z.boolean().default(false),
  deviceId: DeviceId,
});
export type WebLeadRequest = z.infer<typeof WebLeadRequestSchema>;

export const WebLeadSchema = z.object({ ok: z.literal(true) });

export const WEB_EVENTS = [
  'interpret_submit',
  'result_view',
  'locked_lens_click',
  'appstore_click',
  'email_submit',
] as const;

export const WebEventRequestSchema = z.object({
  event: z.enum(WEB_EVENTS),
  deviceId: DeviceId,
  platform: WebPlatformSchema,
  /** locked_lens_click: which locked part was tapped. */
  locked: z.enum(['spiritual', 'dreamBook', 'image', 'voice', 'journal']).optional(),
  /** appstore_click / email_submit: which call to action. */
  cta: z
    .enum(['button', 'qr', 'locked', 'share_page', 'send_to_phone', 'android_waitlist'])
    .optional(),
});
export type WebEventRequest = z.infer<typeof WebEventRequestSchema>;

export const WebConfigSchema = z.object({
  /** Cloudflare Turnstile site key, or null while the server has none. */
  turnstileSiteKey: z.string().nullable(),
  dailyLimit: z.number().int(),
});
export type WebConfig = z.infer<typeof WebConfigSchema>;
