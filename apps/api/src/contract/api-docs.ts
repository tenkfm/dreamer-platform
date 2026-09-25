import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { buildOpenApi } from './openapi';

export const API_DOCS_PATH = 'docs';

/**
 * The contract as a page for the iOS developer: Swagger UI at /docs, the
 * document at /docs/openapi.json and /docs/openapi.yaml. It is the same
 * document as openapi.yaml (built from the zod schemas), so the page cannot
 * drift from the code. The server that serves it comes first, so "Try it out"
 * talks to this API.
 */
export function mountApiDocs(app: NestExpressApplication, selfUrl: string): void {
  const document = buildOpenApi() as unknown as OpenAPIObject;
  document.servers = [{ url: selfUrl, description: 'This server' }, ...(document.servers ?? [])];
  SwaggerModule.setup(API_DOCS_PATH, app, document, {
    jsonDocumentUrl: `${API_DOCS_PATH}/openapi.json`,
    yamlDocumentUrl: `${API_DOCS_PATH}/openapi.yaml`,
    customSiteTitle: 'Dreamer API',
    swaggerOptions: { persistAuthorization: true, displayRequestDuration: true },
  });
}
