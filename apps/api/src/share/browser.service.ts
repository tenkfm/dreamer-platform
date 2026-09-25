import { existsSync } from 'node:fs';
import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { chromium, type Browser } from 'playwright-core';
import { AppConfigService } from '../config/app-config.service';

/** Chrome installs to look for when neither CHROMIUM_PATH nor Playwright's own is there. */
const SYSTEM_CHROMES = [
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
];

export function findChromium(configured?: string): string | null {
  if (configured) return configured;
  const bundled = chromium.executablePath();
  if (bundled && existsSync(bundled)) return bundled;
  return SYSTEM_CHROMES.find((path) => existsSync(path)) ?? null;
}

/**
 * One headless Chromium per worker process, started on first use and reused:
 * launching costs seconds, a render on a warm browser a fraction of one.
 */
@Injectable()
export class BrowserService implements OnApplicationShutdown {
  private readonly logger = new Logger(BrowserService.name);
  private browser: Promise<Browser> | null = null;

  constructor(private readonly config: AppConfigService) {}

  private launch(): Promise<Browser> {
    const executablePath = findChromium(this.config.get('CHROMIUM_PATH') || undefined);
    if (!executablePath)
      throw new Error(
        'No Chromium found - set CHROMIUM_PATH or run `playwright-core install chromium`',
      );
    const launching = chromium.launch({
      executablePath,
      args: ['--disable-dev-shm-usage', '--font-render-hinting=none'],
    });
    launching
      .then((browser) =>
        browser.on('disconnected', () => {
          this.browser = null;
        }),
      )
      .catch(() => {
        this.browser = null;
      });
    return launching;
  }

  /** A PNG screenshot of the page, exactly `width` x `height`. */
  async screenshot(html: string, width: number, height: number): Promise<Buffer> {
    this.browser ??= this.launch();
    const browser = await this.browser;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    try {
      // Everything is inline (fonts, image): nothing to wait for but the fonts' decoding.
      await page.setContent(html, { waitUntil: 'load' });
      // Runs in the page: the API's TypeScript has no DOM types, hence the string.
      await page.evaluate('document.fonts.ready');
      return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } });
    } finally {
      await page.close();
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (!this.browser) return;
    await (await this.browser.catch(() => null))?.close().catch(() => undefined);
    this.logger.log('Browser closed');
  }
}
