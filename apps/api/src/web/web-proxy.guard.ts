import { timingSafeEqual } from 'node:crypto';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../common/errors/app-exception';
import { AppConfigService } from '../config/app-config.service';
import { sha256 } from '../crypto/tokens';
import { RedisService } from '../redis/redis.service';

/** Requests per minute one visitor may make to the web interpreter's endpoints. */
export const WEB_REQUESTS_PER_MINUTE = 60;

/** The visitor's IP: Cloudflare's header (the site sits behind it), else the socket's. */
export function visitorIp(req: Request): string {
  const cf = req.headers['cf-connecting-ip'];
  return (typeof cf === 'string' && cf) || req.ip || 'unknown';
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * The web interpreter is reached only through the site's proxy, which adds
 * x-web-proxy-key - so nobody calls it directly around the site's bot check,
 * and the Cloudflare IP header can be trusted. Also a per-visitor request
 * budget: behind the proxy every request shares one socket address, so the
 * global per-IP throttle is skipped for these routes.
 */
@Injectable()
export class WebProxyGuard implements CanActivate {
  constructor(
    private readonly config: AppConfigService,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const key = this.config.get('WEB_PROXY_KEY');
    const sent = req.headers['x-web-proxy-key'];
    if (key ? typeof sent !== 'string' || !same(sent, key) : this.config.isProduction)
      throw new AppException(
        'AUTH_REQUIRED',
        'The web interpreter is reached through dreamerapp.io',
      );

    const bucket = `web:rpm:${sha256(visitorIp(req)).slice(0, 32)}:${Math.floor(Date.now() / 60_000)}`;
    const count = await this.redis.client.incr(bucket);
    if (count === 1) await this.redis.client.expire(bucket, 120);
    if (count > WEB_REQUESTS_PER_MINUTE)
      throw new AppException('RATE_LIMITED', 'Too many requests - try again in a minute', {
        retryAfterSec: 60,
      });
    return true;
  }
}
