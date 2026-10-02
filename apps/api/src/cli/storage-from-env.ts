import { join } from 'node:path';
import { LocalStorage } from '../storage/local.storage';
import type { ObjectStorage } from '../storage/object-storage';
import { R2Storage } from '../storage/r2.storage';

/** The same storage the API uses (StorageModule): R2 when configured, the local folder otherwise. */
export function storageFromEnv(): ObjectStorage {
  const env = process.env;
  if (env.R2_ENDPOINT && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET)
    return new R2Storage({
      endpoint: env.R2_ENDPOINT,
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      bucket: env.R2_BUCKET,
      publicBaseUrl: env.R2_PUBLIC_BASE_URL ?? '',
      signedUrlTtlSec: Number(env.R2_SIGNED_URL_TTL_SECONDS ?? 3600),
    });
  return new LocalStorage(
    join(process.cwd(), '.storage'),
    `${env.APP_URL ?? 'http://localhost:3100'}/v1`,
  );
}
