import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.schema';

/**
 * Typed accessor over the validated env. Inject this rather than ConfigService,
 * so every read is checked against the schema at compile time.
 */
@Injectable()
export class AppConfigService {
  private readonly logger = new Logger(AppConfigService.name);
  private readonly warned = new Set<string>();

  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true });
  }

  get isProduction(): boolean {
    return this.get('NODE_ENV') === 'production';
  }

  get isTest(): boolean {
    return this.get('NODE_ENV') === 'test';
  }

  /** True when every listed key has a non-empty value. */
  has(...keys: (keyof Env)[]): boolean {
    return keys.every((key) => {
      const value = this.get(key);
      return typeof value === 'string' ? value.trim().length > 0 : value !== undefined;
    });
  }

  /**
   * For clients that can run on a mock: false (and one warning per feature)
   * when a credential is missing, so the stack boots without every key.
   */
  warnIfMissing(feature: string, ...keys: (keyof Env)[]): boolean {
    const missing = keys.filter((key) => !this.has(key));
    if (missing.length === 0) return true;
    if (!this.warned.has(feature)) {
      this.warned.add(feature);
      this.logger.warn(`${feature}: running on a mock - missing env ${missing.join(', ')}`);
    }
    return false;
  }
}
