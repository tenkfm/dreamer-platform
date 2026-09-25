import { z } from 'zod';

/** POST /v1/devices - register (or refresh) the APNs token of this device. */
export const RegisterDeviceSchema = z.object({
  token: z.string().regex(/^[0-9a-fA-F]{64,200}$/, 'APNs token must be hex'),
  environment: z.enum(['sandbox', 'production']),
  platform: z.literal('ios').default('ios'),
});
export type RegisterDevice = z.infer<typeof RegisterDeviceSchema>;

/** DELETE /v1/devices - on sign-out or when the user turns notifications off. */
export const UnregisterDeviceSchema = z.object({
  token: z.string().regex(/^[0-9a-fA-F]{64,200}$/),
});
export type UnregisterDevice = z.infer<typeof UnregisterDeviceSchema>;
