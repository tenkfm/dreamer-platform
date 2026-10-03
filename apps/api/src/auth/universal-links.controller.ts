import { Controller, Get, Header, NotFoundException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { AppConfigService } from '../config/app-config.service';
import { MAGIC_LINK_PATH } from './magic-link.service';

/**
 * Universal links (outside /v1 - Apple and browsers expect these paths at the
 * root). iOS fetches the association file from APP_LINK_BASE_URL's host and
 * opens /auth/verify links in the app; the HTML page is what a browser shows
 * when the app is not installed.
 */
@Public()
@SkipThrottle()
@Controller()
export class UniversalLinksController {
  constructor(private readonly config: AppConfigService) {}

  @Get('.well-known/apple-app-site-association')
  @Header('Content-Type', 'application/json')
  association() {
    const team = this.config.get('APPLE_TEAM_ID');
    if (!team) throw new NotFoundException('Universal links are not configured (APPLE_TEAM_ID)');
    return {
      applinks: {
        details: [
          {
            appIDs: [`${team}.${this.config.get('APPLE_BUNDLE_ID')}`],
            components: [{ '/': `${MAGIC_LINK_PATH}*` }],
          },
        ],
      },
    };
  }

  @Get(MAGIC_LINK_PATH.slice(1))
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Referrer-Policy', 'no-referrer')
  fallbackPage(): string {
    // The token stays in the URL only; nothing on this page echoes it.
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mooncatch</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#9CC3EE,#EEF4FB);font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1E2A4A;text-align:center">
<main style="max-width:360px;padding:24px"><div style="font-family:Georgia,serif;font-style:italic;font-weight:600;font-size:40px;color:#fff">Mooncatch</div>
<h1 style="font-weight:500;font-size:22px">Open this link on your iPhone</h1>
<p style="color:#3A4666;line-height:22px">This sign-in link opens the Mooncatch app. Tap it on the iPhone where Mooncatch is installed.</p></main></body></html>`;
  }
}
