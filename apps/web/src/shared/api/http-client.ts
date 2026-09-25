import type { z } from 'zod';

/** A failed API call, with the status and the server's message when it sent one. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isNotFound() {
    return this.status === 404;
  }
}

type Body = Record<string, unknown> | FormData | undefined;

/**
 * Thin fetch wrapper for the Dreamer API. The session is an httpOnly cookie, so
 * every call goes with credentials; responses are validated with the zod schema
 * of `@dreamer/shared` - a contract drift fails here, not three screens later.
 */
export class HttpClient {
  constructor(private readonly baseUrl: string) {}

  get<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
    return this.request('GET', path, undefined, schema);
  }
  post<S extends z.ZodType>(path: string, body: Body, schema: S): Promise<z.infer<S>> {
    return this.request('POST', path, body, schema);
  }
  patch<S extends z.ZodType>(path: string, body: Body, schema: S): Promise<z.infer<S>> {
    return this.request('PATCH', path, body, schema);
  }
  async send(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: Body): Promise<void> {
    await this.request(method, path, body, null);
  }

  url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private async request<S extends z.ZodType>(
    method: string,
    path: string,
    body: Body,
    schema: S | null,
  ): Promise<z.infer<S>> {
    const isForm = body instanceof FormData;
    const response = await fetch(this.url(path), {
      method,
      credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new ApiError(response.status, payload?.message ?? response.statusText);
    }
    if (!schema || response.status === 204) return undefined as z.infer<S>;
    return schema.parse(await response.json());
  }
}
