import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface RecordedRequest {
  path: string;
  body: Record<string, unknown>;
  authorization?: string;
}

type Reply = { status?: number; json?: unknown; sse?: unknown[]; delayMs?: number };

/**
 * A local stand-in for an OpenAI-compatible chat-completions endpoint (kie.ai,
 * AI Studio): records every request and answers with whatever the test queued.
 */
export async function fakeOpenAi() {
  const requests: RecordedRequest[] = [];
  const replies: Reply[] = [];
  const read = (req: IncomingMessage) =>
    new Promise<string>((resolve) => {
      let data = '';
      req.on('data', (chunk) => (data += chunk));
      req.on('end', () => resolve(data));
    });

  const server: Server = createServer(async (req, res) => {
    const text = await read(req);
    requests.push({
      path: req.url ?? '',
      body: text ? JSON.parse(text) : {},
      authorization: req.headers.authorization,
    });
    const reply = replies.shift() ?? {
      status: 500,
      json: { error: { message: 'no reply queued' } },
    };
    if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
    if (reply.sse) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      for (const event of reply.sse) res.write(`data: ${JSON.stringify(event)}\n\n`);
      res.end('data: [DONE]\n\n');
      return;
    }
    res.writeHead(reply.status ?? 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(reply.json ?? {}));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseURL: `http://127.0.0.1:${port}/v1`,
    requests,
    reply: (r: Reply) => replies.push(r),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** A chat-completions response whose only choice calls `tool` with `args`. */
export const toolCallResponse = (
  tool: string,
  args: unknown,
  extra: Record<string, unknown> = {},
) => ({
  id: 'chatcmpl-1',
  object: 'chat.completion',
  created: 1,
  model: 'gemini',
  choices: [
    {
      index: 0,
      finish_reason: 'tool_calls',
      message: {
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'call_1',
            type: 'function',
            function: { name: tool, arguments: JSON.stringify(args) },
          },
        ],
      },
    },
  ],
  ...extra,
});

export const textResponse = (content: string, extra: Record<string, unknown> = {}) => ({
  id: 'chatcmpl-2',
  object: 'chat.completion',
  created: 1,
  model: 'gemini',
  choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
  ...extra,
});
