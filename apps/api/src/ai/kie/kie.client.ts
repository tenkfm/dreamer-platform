import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { evenAlignment, silentMp3 } from '../../voice/timings';

export type KieState = 'pending' | 'success' | 'fail';

/** A kie.ai task as this API reads it, whatever the model. */
export interface KieTaskInfo {
  taskId: string;
  state: KieState;
  /** Files produced (image, audio) - short-lived URLs at kie.ai. */
  resultUrls: string[];
  /** The parsed `resultJson`, for models that return more than URLs (voice timestamps). */
  result: Record<string, unknown>;
  failCode: string | null;
  failMsg: string | null;
  /** `creditsConsumed` - what kie.ai billed for the task, when it says. */
  credits?: number | null;
}

export class KieError extends Error {
  constructor(
    /** kie.ai's code (HTTP-like: 401, 402 no credits, 422, 429, 500) or 0 for a network error. */
    readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = 'KieError';
  }
}

/**
 * The one client for kie.ai's asynchronous models (images, voice, video).
 * The LLM goes through its OpenAI-compatible endpoint instead (ai/llm).
 */
export interface KieClient {
  readonly mock: boolean;
  createTask(
    model: string,
    input: Record<string, unknown>,
    callBackUrl: string | null,
  ): Promise<string>;
  getTask(taskId: string): Promise<KieTaskInfo>;
  download(url: string): Promise<{ body: Buffer; contentType: string }>;
}

export const KIE_CLIENT = Symbol('KIE_CLIENT');

const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;

function parseResult(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string' || !raw)
    return typeof raw === 'object' && raw ? (raw as Record<string, unknown>) : {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** kie.ai states: waiting / queuing / generating are all "not yet". */
function stateOf(raw: unknown): KieState {
  if (raw === 'success') return 'success';
  if (raw === 'fail') return 'fail';
  return 'pending';
}

/**
 * kie.ai jobs API: POST /api/v1/jobs/createTask, GET /api/v1/jobs/recordInfo.
 * Every answer is `{ code, msg, data }`; a non-200 `code` is a failure even
 * with HTTP 200.
 */
export class HttpKieClient implements KieClient {
  readonly mock = false;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 15_000,
  ) {}

  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new KieError(0, `kie.ai unreachable: ${(error as Error).message}`);
    }
    const body = (await res.json().catch(() => ({}))) as { code?: number; msg?: string; data?: T };
    const code = body.code ?? res.status;
    if (!res.ok || code !== 200 || body.data === undefined)
      throw new KieError(res.ok ? code : res.status, body.msg ?? `HTTP ${res.status}`);
    return body.data;
  }

  async createTask(
    model: string,
    input: Record<string, unknown>,
    callBackUrl: string | null,
  ): Promise<string> {
    const data = await this.call<{ taskId?: string }>('/api/v1/jobs/createTask', {
      method: 'POST',
      body: JSON.stringify({ model, input, ...(callBackUrl ? { callBackUrl } : {}) }),
    });
    if (!data.taskId) throw new KieError(500, 'kie.ai returned no taskId');
    return data.taskId;
  }

  async getTask(taskId: string): Promise<KieTaskInfo> {
    const data = await this.call<Record<string, unknown>>(
      `/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
    );
    const result = parseResult(data.resultJson);
    const credits = Number(data.creditsConsumed);
    const urls = Array.isArray(result.resultUrls)
      ? result.resultUrls.filter((u): u is string => typeof u === 'string')
      : [];
    return {
      taskId,
      state: stateOf(data.state),
      resultUrls: urls,
      result,
      failCode: (data.failCode as string) || null,
      failMsg: (data.failMsg as string) || null,
      credits: data.creditsConsumed != null && Number.isFinite(credits) ? credits : null,
    };
  }

  /** Only https, bounded in size and time: the URL comes from a third party. */
  async download(url: string): Promise<{ body: Buffer; contentType: string }> {
    if (!/^https:\/\//.test(url)) throw new KieError(422, 'Refusing a non-https result URL');
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new KieError(res.status, `Result download failed: HTTP ${res.status}`);
    const length = Number(res.headers.get('content-length') ?? 0);
    if (length > MAX_DOWNLOAD_BYTES) throw new KieError(413, 'Result file too large');
    const body = Buffer.from(await res.arrayBuffer());
    if (body.length > MAX_DOWNLOAD_BYTES) throw new KieError(413, 'Result file too large');
    return { body, contentType: res.headers.get('content-type') ?? 'application/octet-stream' };
  }
}

/** What the mock hears in any recording. */
export const MOCK_TRANSCRIPT =
  'I was walking through a quiet forest at night and every tree was glowing softly.';

/** A calm reading pace: about 2.6 words a second. */
const secondsOf = (text: string) => Math.max(1, text.split(/\s+/).length / 2.6);

/** Morning-sky palettes for the stand-in images (brand colours of the design). */
const SKIES = [
  ['#f6d5e5', '#c9d8f2', '#fbe7c6'],
  ['#d9e4f5', '#f5d0dc', '#fff1d6'],
  ['#e3d7f4', '#cfe4f1', '#fde2cf'],
];

/**
 * Development stand-in without KIE_API_KEY: tasks finish at once, images are
 * pastel gradients rendered locally. Labelled `mock` everywhere.
 */
export class MockKieClient implements KieClient {
  readonly mock = true;
  private readonly tasks = new Map<string, { model: string; input: Record<string, unknown> }>();

  async createTask(model: string, input: Record<string, unknown>): Promise<string> {
    const taskId = `mock-${randomUUID()}`;
    this.tasks.set(taskId, { model, input });
    return taskId;
  }

  async getTask(taskId: string): Promise<KieTaskInfo> {
    if (typeof this.tasks.get(taskId)?.input.audio_url === 'string')
      return {
        taskId,
        state: 'success',
        resultUrls: [],
        result: { text: MOCK_TRANSCRIPT },
        failCode: null,
        failMsg: null,
      };
    const text = this.voiceText(taskId);
    return {
      taskId,
      state: 'success',
      resultUrls: [`mock://${taskId}`],
      // A voice-over comes with its timestamps, as ElevenLabs' do.
      result: text === null ? {} : { alignment: evenAlignment(text, secondsOf(text)) },
      failCode: null,
      failMsg: null,
    };
  }

  /** The text of a voice-over task, null for any other kind. */
  private voiceText(taskId: string): string | null {
    const task = this.tasks.get(taskId);
    return task && typeof task.input.text === 'string' && !('prompt' in task.input)
      ? task.input.text
      : null;
  }

  async download(url: string): Promise<{ body: Buffer; contentType: string }> {
    const text = this.voiceText(url.replace('mock://', ''));
    if (text !== null) return { body: silentMp3(secondsOf(text)), contentType: 'audio/mpeg' };
    const seed = [...url].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    const [top, middle, bottom] = SKIES[seed % SKIES.length]!;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${top}"/><stop offset="0.55" stop-color="${middle}"/><stop offset="1" stop-color="${bottom}"/>
      </linearGradient></defs>
      <rect width="1080" height="1920" fill="url(#g)"/>
      <circle cx="${300 + (seed % 480)}" cy="620" r="150" fill="#fff" fill-opacity="0.55"/>
    </svg>`;
    return { body: await sharp(Buffer.from(svg)).png().toBuffer(), contentType: 'image/png' };
  }
}
