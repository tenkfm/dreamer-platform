import { z } from 'zod';

/**
 * kie.ai task callback (POST /v1/webhooks/kie). Only the task id is read: the
 * API fetches the result from kie.ai itself, so nothing else in the body is
 * trusted. Everything else passes through.
 */
export const KieCallbackSchema = z.looseObject({
  code: z.number().optional(),
  msg: z.string().optional(),
  data: z.looseObject({ taskId: z.string().min(1).max(200) }),
});
export type KieCallback = z.infer<typeof KieCallbackSchema>;

export const KieCallbackResultSchema = z.object({ accepted: z.boolean() });
export type KieCallbackResult = z.infer<typeof KieCallbackResultSchema>;
