import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppConfigService } from '../config/app-config.service';
import { jobContext } from './job-context';

/** Header the request id travels in, both ways - the app can quote it in a support ticket. */
export const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Paths never logged, whatever the log line: credentials, and anything a user
 * wrote. Dream texts, notes, emails and tokens must not reach the logs
 * (CLAUDE.md), and request bodies are where they travel - so bodies are not
 * logged at all, and these cover the headers and any object a handler passes.
 */
export const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-revenuecat-authorization"]',
  'req.headers["x-kie-signature"]',
  'res.headers["set-cookie"]',
  '*.email',
  '*.text',
  '*.transcript',
  '*.notes',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.identityToken',
];

/**
 * Tests only: where log lines go and at which level, to read them back and
 * prove no personal content is written (BE-10.5). Unset in the app.
 */
export const logCapture: { stream?: { write(line: string): void }; level?: string } = {};

/** Structured JSON logs with a request id on every line (pretty in development). */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => {
        const options = {
          level: logCapture.level ?? config.get('LOG_LEVEL'),
          // Inside a queue job: its queue, name, id and attempt on every line.
          mixin: () => ({ ...jobContext.getStore() }),
          genReqId: (req: IncomingMessage, res: ServerResponse) => {
            const incoming = req.headers[REQUEST_ID_HEADER];
            const id =
              typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming)
                ? incoming
                : randomUUID();
            res.setHeader(REQUEST_ID_HEADER, id);
            return id;
          },
          redact: { paths: REDACTED_PATHS, censor: '[redacted]' },
          // Keep request lines short: method, route and status, never the body or the query.
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({
              id: req.id,
              method: req.method,
              path: req.url.split('?')[0],
            }),
            res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
          },
          autoLogging: { ignore: (req: IncomingMessage) => req.url === '/health' },
          transport:
            config.get('NODE_ENV') === 'development' && !logCapture.stream
              ? { target: 'pino-pretty', options: { singleLine: true, translateTime: 'HH:MM:ss' } }
              : undefined,
        };
        return { pinoHttp: logCapture.stream ? [options, logCapture.stream] : options };
      },
    }),
  ],
})
export class LoggingModule {}
