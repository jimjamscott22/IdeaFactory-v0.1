import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildGeminiInteractionParams,
  cleanModelText,
  createGeminiClient,
  createLlmClient,
  extractInteractionText,
  getValidGeminiModel,
  redactUrl,
  resolveProvider,
  toJsonSchema,
} from './llm';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const completion = (content: string, model = 'qwen-test') => json(200, { model, choices: [{ message: { content } }] });

// Body of the chat/completions request among the mock's calls.
const chatBody = (fn: { mock: { calls: unknown[][] } }) => {
  const call = fn.mock.calls.find(([url]) => String(url).endsWith('/chat/completions'))!;
  return JSON.parse((call[1] as RequestInit).body as string);
};

const lmEnv = { LLM_PROVIDER: 'lmstudio', LMSTUDIO_MODEL: 'qwen-test' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('resolveProvider', () => {
  it('uses Gemini when only a key is set', () => {
    expect(resolveProvider({ GEMINI_API_KEY: 'k' })).toBe('gemini');
  });

  it('returns null (demo mode) with no key and no provider', () => {
    expect(resolveProvider({})).toBeNull();
    expect(resolveProvider({ GEMINI_API_KEY: '' })).toBeNull();
  });

  it('lets LM Studio win over a configured Gemini key', () => {
    expect(resolveProvider({ LLM_PROVIDER: 'LMStudio', GEMINI_API_KEY: 'k' })).toBe('lmstudio');
    expect(resolveProvider({ LLM_PROVIDER: 'lm-studio' })).toBe('lmstudio');
  });

  it('treats explicit gemini without a key as demo mode', () => {
    expect(resolveProvider({ LLM_PROVIDER: 'gemini' })).toBeNull();
  });

  it('rejects an unknown provider', () => {
    expect(() => resolveProvider({ LLM_PROVIDER: 'ollama' })).toThrow('Unknown LLM_PROVIDER "ollama"');
  });
});

describe('createLlmClient', () => {
  it('returns null in demo mode', () => {
    expect(createLlmClient({})).toBeNull();
  });
});

describe('getValidGeminiModel', () => {
  it('keeps known models and falls back otherwise', () => {
    expect(getValidGeminiModel('gemini-helium')).toBe('gemini-helium');
    expect(getValidGeminiModel('gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');
    expect(getValidGeminiModel('gemini-4-hydrogen')).toBe('gemini-4-hydrogen');
    expect(getValidGeminiModel('gemini-3.8-flash')).toBe('gemini-helium');
    expect(getValidGeminiModel('qwen-test')).toBe('gemini-helium');
    expect(getValidGeminiModel()).toBe('gemini-helium');
  });
});

describe('Gemini Interactions API client', () => {
  it('builds a stateless single-turn request with lowercase JSON schema and omits deprecated temperature on gemini-helium', () => {
    const params = buildGeminiInteractionParams(
      {
        system: 'Return JSON only.',
        messages: [{ role: 'user', content: 'Generate an idea' }],
        schema: { type: 'OBJECT', properties: { title: { type: 'STRING' } }, required: ['title'] },
        temperature: 0.7,
      },
      'gemini-helium'
    );

    expect(params).toEqual({
      model: 'gemini-helium',
      input: 'Generate an idea',
      store: false,
      system_instruction: 'Return JSON only.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
      },
    });
    expect(params).not.toHaveProperty('generation_config');
  });

  it('omits deprecated temperature on gemini-4-hydrogen and forwards it on gemini-3.5-flash-lite', () => {
    const hydrogen = buildGeminiInteractionParams(
      { messages: [{ role: 'user', content: 'Hi' }], temperature: 0.6 },
      'gemini-4-hydrogen'
    );
    expect(hydrogen).not.toHaveProperty('generation_config');

    const lite = buildGeminiInteractionParams(
      { messages: [{ role: 'user', content: 'Hi' }], temperature: 0.6 },
      'gemini-3.5-flash-lite'
    );
    expect(lite.generation_config).toEqual({ temperature: 0.6 });
  });

  it('maps multi-turn messages to typed user_input and model_output steps', () => {
    const params = buildGeminiInteractionParams(
      {
        system: 'Be concise.',
        messages: [
          { role: 'user', content: 'First question' },
          { role: 'assistant', content: 'First answer' },
          { role: 'user', content: 'Follow-up' },
        ],
      },
      'gemini-4-hydrogen'
    );

    expect(params.input).toEqual([
      { type: 'user_input', content: [{ type: 'text', text: 'First question' }] },
      { type: 'model_output', content: [{ type: 'text', text: 'First answer' }] },
      { type: 'user_input', content: [{ type: 'text', text: 'Follow-up' }] },
    ]);
  });

  it('extracts output_text or falls back to model_output steps', () => {
    expect(extractInteractionText({ output_text: 'direct answer' })).toBe('direct answer');
    expect(
      extractInteractionText({
        steps: [
          { type: 'thought', content: [{ type: 'text', text: 'internal' }] },
          { type: 'model_output', content: [{ type: 'text', text: 'part 1 ' }] },
          { type: 'model_output', content: [{ type: 'text', text: 'part 2' }] },
        ],
      })
    ).toBe('part 1 part 2');
  });

  it('calls interactions.create and reports Gemini Helium status', async () => {
    const createMock = vi.fn().mockResolvedValue({ output_text: '```json\n{"ok":true}\n```' });
    const client = createGeminiClient('test-key', { create: createMock });

    const res = await client.generate(
      {
        system: 'json',
        messages: [{ role: 'user', content: 'go' }],
        schema: { type: 'OBJECT', properties: { ok: { type: 'BOOLEAN' } } },
      },
      'gemini-4-hydrogen'
    );

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ text: '{"ok":true}', model: 'gemini-4-hydrogen' });
    await expect(client.status()).resolves.toEqual({
      provider: 'gemini',
      label: 'Gemini Helium',
      model: 'gemini-helium',
    });
  });

  it('formats 403 and 429 API errors with actionable Settings > Secrets guidance', async () => {
    const authClient = createGeminiClient('bad-key', {
      create: vi.fn().mockRejectedValue(Object.assign(new Error('PERMISSION_DENIED'), { status: 403 })),
    });
    await expect(authClient.generate({ messages: [{ role: 'user', content: 'hi' }] })).rejects.toThrow(
      'Settings > Secrets'
    );

    const quotaClient = createGeminiClient('free-key', {
      create: vi.fn().mockRejectedValue(Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 })),
    });
    await expect(quotaClient.generate({ messages: [{ role: 'user', content: 'hi' }] })).rejects.toThrow(
      'quota exceeded'
    );
  });
});

describe('redactUrl', () => {
  it('removes credentials and query strings', () => {
    expect(redactUrl('http://user:pw@box:1234/v1/?token=x')).toBe('http://box:1234/v1');
    expect(redactUrl('not a url')).toBe('(invalid LMSTUDIO_BASE_URL)');
  });
});

describe('toJsonSchema', () => {
  it('lowercases type values but leaves property names alone', () => {
    const converted = toJsonSchema({
      type: 'OBJECT',
      properties: { type: { type: 'STRING' }, list: { type: 'ARRAY', items: { type: 'STRING' } } },
      required: ['type'],
    });
    expect(converted).toEqual({
      type: 'object',
      properties: { type: { type: 'string' }, list: { type: 'array', items: { type: 'string' } } },
      required: ['type'],
    });
  });
});

describe('cleanModelText', () => {
  it('removes reasoning blocks', () => {
    expect(cleanModelText('<think>hmm\nlet me see</think>\nHello', false)).toBe('Hello');
  });

  it('unwraps fenced JSON', () => {
    expect(cleanModelText('```json\n{"a":1}\n```', true)).toBe('{"a":1}');
  });

  it('cuts chatter around a JSON object', () => {
    expect(cleanModelText('Sure! Here you go: {"a":1} Hope that helps.', true)).toBe('{"a":1}');
  });

  it('leaves plain text untouched when JSON is not expected', () => {
    expect(cleanModelText('use {braces} freely', false)).toBe('use {braces} freely');
  });
});

describe('LM Studio client', () => {
  it('posts an OpenAI chat request with a JSON schema and returns the content', async () => {
    const fetchMock = vi.fn().mockResolvedValue(completion('{"ok":true}'));
    const client = createLlmClient(lmEnv, fetchMock)!;
    const result = await client.generate({
      system: 'be brief',
      messages: [{ role: 'user', content: 'hi' }],
      schemaName: 'thing',
      schema: { type: 'OBJECT', properties: { ok: { type: 'BOOLEAN' } } },
    });

    expect(result).toEqual({ text: '{"ok":true}', model: 'qwen-test' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:1234/v1/chat/completions');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('qwen-test');
    expect(body.stream).toBe(false);
    expect(body.messages).toEqual([
      { role: 'system', content: 'be brief' },
      { role: 'user', content: 'hi' },
    ]);
    expect(body.response_format).toEqual({
      type: 'json_schema',
      json_schema: {
        name: 'thing',
        strict: true,
        schema: { type: 'object', properties: { ok: { type: 'boolean' } } },
      },
    });
  });

  it('omits response_format for plain text and sends the API key when set', async () => {
    const fetchMock = vi.fn().mockResolvedValue(completion('plain'));
    const client = createLlmClient({ ...lmEnv, LMSTUDIO_API_KEY: 'secret', LMSTUDIO_BASE_URL: 'http://box:5555/v1/' }, fetchMock)!;
    await client.generate({ messages: [{ role: 'user', content: 'hi' }], temperature: 0.2 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://box:5555/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer secret');
    const body = JSON.parse(init.body);
    expect(body.response_format).toBeUndefined();
    expect(body.temperature).toBe(0.2);
    expect(body.messages).toEqual([{ role: 'user', content: 'hi' }]);
  });

  it('strips reasoning from the reply and reports the model LM Studio used', async () => {
    const fetchMock = vi.fn().mockResolvedValue(completion('<think>x</think>answer', 'loaded-model'));
    const client = createLlmClient(lmEnv, fetchMock)!;
    await expect(client.generate({ messages: [{ role: 'user', content: 'hi' }] })).resolves.toEqual({
      text: 'answer',
      model: 'loaded-model',
    });
  });

  it('ignores Gemini model IDs and blank/auto values and falls back to configured model', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => completion('ok'));
    const client = createLlmClient(lmEnv, fetchMock as unknown as typeof fetch)!;
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] }, 'gemini-helium');
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] }, 'gemini-3.5-flash-lite');
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] }, 'gemini-4-hydrogen');
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] }, '');
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] }, 'auto');
    for (const [, init] of fetchMock.mock.calls) {
      expect(JSON.parse(init?.body as string).model).toBe('qwen-test');
    }
  });

  it('uses an explicit LM Studio model ID from the LM Studio picker instead of the default', async () => {
    const fetchMock = vi.fn().mockResolvedValue(completion('ok', 'llama-3.2-8b-instruct'));
    const client = createLlmClient(lmEnv, fetchMock)!;
    const result = await client.generate(
      { messages: [{ role: 'user', content: 'hi' }] },
      'llama-3.2-8b-instruct'
    );
    expect(chatBody(fetchMock).model).toBe('llama-3.2-8b-instruct');
    expect(result.model).toBe('llama-3.2-8b-instruct');
  });

  it('lists models from native LM Studio /api/v1/models with loaded_instances and quantization objects', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === 'http://localhost:1234/api/v1/models') {
        return json(200, {
          models: [
            {
              type: 'embedding',
              key: 'text-embedding-nomic',
              loaded_instances: [{ id: 'text-embedding-nomic' }],
            },
            {
              type: 'llm',
              key: 'meta/llama-3.2-8b',
              architecture: 'llama',
              quantization: { name: 'Q4_K_M', bits_per_weight: 4.8 },
              loaded_instances: [],
            },
            {
              type: 'llm',
              key: 'qwen/qwen3.5-9b',
              architecture: 'qwen3',
              quantization: { name: 'Q4_K_M', bits_per_weight: 4.8 },
              loaded_instances: [{ id: 'qwen/qwen3.5-9b', config: { context_length: 16384 } }],
            },
          ],
        });
      }
      return json(404, {});
    });

    const client = createLlmClient({ LLM_PROVIDER: 'lmstudio' }, fetchMock as unknown as typeof fetch)!;
    const status = await client.status();
    expect(status).toEqual({
      provider: 'lmstudio',
      label: 'LM Studio · qwen/qwen3.5-9b',
      model: 'qwen/qwen3.5-9b',
      reachable: true,
      models: [
        {
          id: 'qwen/qwen3.5-9b',
          state: 'loaded',
          type: 'llm',
          arch: 'qwen3',
          quantization: 'Q4_K_M',
          maxContextLength: 16384,
        },
        {
          id: 'meta/llama-3.2-8b',
          state: 'not-loaded',
          type: 'llm',
          arch: 'llama',
          quantization: 'Q4_K_M',
          maxContextLength: undefined,
        },
      ],
    });
  });

  it('falls back to 127.0.0.1 when localhost fails with a network error and appends /v1 to bare hosts', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith('http://localhost:')) {
        throw new TypeError('fetch failed');
      }
      if (url === 'http://127.0.0.1:1234/api/v1/models') {
        return json(200, {
          models: [
            {
              type: 'llm',
              key: 'qwen/qwen3.5-9b',
              loaded_instances: [{ id: 'qwen/qwen3.5-9b' }],
            },
          ],
        });
      }
      if (url === 'http://127.0.0.1:1234/v1/chat/completions') {
        return completion('hello from ipv4', 'qwen/qwen3.5-9b');
      }
      return json(404, {});
    });

    const client = createLlmClient(
      { LLM_PROVIDER: 'lmstudio', LMSTUDIO_BASE_URL: 'http://localhost:1234' },
      fetchMock as unknown as typeof fetch
    )!;

    await expect(client.status()).resolves.toMatchObject({
      provider: 'lmstudio',
      model: 'qwen/qwen3.5-9b',
      reachable: true,
    });
    await expect(client.generate({ messages: [{ role: 'user', content: 'hi' }] })).resolves.toEqual({
      text: 'hello from ipv4',
      model: 'qwen/qwen3.5-9b',
    });
  });

  it('lists chat/vision models from /api/v0/models, filters embeddings, and sorts loaded models first', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === 'http://localhost:1234/api/v0/models') {
        return json(200, {
          data: [
            { id: 'text-embedding-nomic', type: 'embeddings', state: 'loaded' },
            { id: 'zeta-7b', type: 'llm', state: 'not-loaded', quantization: 'Q4_K_M' },
            { id: 'alpha-14b', type: 'llm', state: 'not-loaded' },
            { id: 'qwen-vl-8b', type: 'vlm', state: 'loaded', quantization: 'Q8_0', max_context_length: 32768 },
            { id: 'deepseek-r1-8b', type: 'llm', state: 'loaded', arch: 'llama' },
          ],
        });
      }
      return json(404, {});
    });

    const client = createLlmClient({ LLM_PROVIDER: 'lmstudio' }, fetchMock as unknown as typeof fetch)!;
    const models = await client.listModels!();
    expect(models).toEqual([
      { id: 'deepseek-r1-8b', state: 'loaded', type: 'llm', arch: 'llama', quantization: undefined, maxContextLength: undefined },
      { id: 'qwen-vl-8b', state: 'loaded', type: 'vlm', arch: undefined, quantization: 'Q8_0', maxContextLength: 32768 },
      { id: 'alpha-14b', state: 'not-loaded', type: 'llm', arch: undefined, quantization: undefined, maxContextLength: undefined },
      { id: 'zeta-7b', state: 'not-loaded', type: 'llm', arch: undefined, quantization: 'Q4_K_M', maxContextLength: undefined },
    ]);
  });

  it('discovers the loaded model when LMSTUDIO_MODEL is blank', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === 'http://localhost:1234/api/v0/models') {
        return json(200, {
          data: [
            { id: 'text-embedding-x', type: 'embeddings', state: 'loaded' },
            { id: 'idle-model', type: 'llm', state: 'not-loaded' },
            { id: 'loaded-model', type: 'llm', state: 'loaded' },
          ],
        });
      }
      return completion('ok', 'loaded-model');
    });
    const client = createLlmClient({ LLM_PROVIDER: 'lmstudio' }, fetchMock as unknown as typeof fetch)!;
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] });
    expect(chatBody(fetchMock).model).toBe('loaded-model');
  });

  it('falls back to the first non-embedding model from /models', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('/api/v0/')) return json(404, {});
      if (url.endsWith('/models')) return json(200, { data: [{ id: 'nomic-embed-text' }, { id: 'llama-3' }] });
      return completion('ok');
    });
    const client = createLlmClient({ LLM_PROVIDER: 'lmstudio' }, fetchMock as unknown as typeof fetch)!;
    await client.generate({ messages: [{ role: 'user', content: 'hi' }] });
    expect(chatBody(fetchMock).model).toBe('llama-3');
    await expect(client.listModels!()).resolves.toEqual([{ id: 'llama-3' }]);
  });

  it('explains how to fix an unreachable server', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const client = createLlmClient(lmEnv, fetchMock)!;
    await expect(client.generate({ messages: [{ role: 'user', content: 'hi' }] })).rejects.toThrow(
      'Could not reach LM Studio at http://localhost:1234/v1'
    );
  });

  it('never puts URL credentials in the unreachable error or the status', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const client = createLlmClient({ ...lmEnv, LMSTUDIO_BASE_URL: 'http://user:pw@box:1234/v1' }, fetchMock)!;
    const failure = await client.generate({ messages: [{ role: 'user', content: 'hi' }] }).catch((e) => e.message);
    expect(failure).toContain('http://box:1234/v1');
    expect(failure).not.toContain('pw');

    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const status = await createLlmClient({ LLM_PROVIDER: 'lmstudio', LMSTUDIO_BASE_URL: 'http://user:pw@box:1234/v1' }, fetchMock)!.status();
    expect(JSON.stringify(status)).not.toContain('pw');
    expect(status).not.toHaveProperty('error');
  });

  it("surfaces LM Studio's error message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(400, { error: 'Model failed to load' }));
    const client = createLlmClient(lmEnv, fetchMock)!;
    await expect(client.generate({ messages: [{ role: 'user', content: 'hi' }] })).rejects.toThrow(
      'LM Studio returned 400: Model failed to load'
    );
  });

  it('rejects an empty completion', async () => {
    const fetchMock = vi.fn().mockResolvedValue(completion('<think>only thoughts</think>'));
    const client = createLlmClient(lmEnv, fetchMock)!;
    await expect(client.generate({ messages: [{ role: 'user', content: 'hi' }] })).rejects.toThrow('empty response');
  });

  it('reports status with available models for a reachable server and empty models when unreachable', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('/api/v0/')) {
        return json(200, {
          data: [
            { id: 'qwen-test', type: 'llm', state: 'loaded' },
            { id: 'llama-backup', type: 'llm', state: 'not-loaded' },
          ],
        });
      }
      return json(200, { data: [{ id: 'qwen-test' }] });
    });
    const ok = createLlmClient(lmEnv, fetchMock as unknown as typeof fetch)!;
    await expect(ok.status()).resolves.toMatchObject({
      provider: 'lmstudio',
      label: 'LM Studio · qwen-test',
      model: 'qwen-test',
      reachable: true,
      models: [
        expect.objectContaining({ id: 'qwen-test', state: 'loaded' }),
        expect.objectContaining({ id: 'llama-backup', state: 'not-loaded' }),
      ],
    });
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/models'))).toBe(true);

    const down = createLlmClient({ LLM_PROVIDER: 'lmstudio' }, vi.fn().mockRejectedValue(new TypeError('fetch failed')))!;
    await expect(down.status()).resolves.toMatchObject({ provider: 'lmstudio', reachable: false, models: [] });
  });

  it('pings LM Studio for status even when LMSTUDIO_MODEL is preset', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const client = createLlmClient(lmEnv, fetchMock)!;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(client.status()).resolves.toMatchObject({ reachable: false, models: [] });
    expect(fetchMock).toHaveBeenCalled();
  });

  it('reports unreachable when the configured LMSTUDIO_MODEL is not in /v1/models', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { data: [{ id: 'other-model' }] }));
    const client = createLlmClient(lmEnv, fetchMock)!;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(client.status()).resolves.toEqual({
      provider: 'lmstudio',
      label: 'LM Studio · not ready',
      reachable: false,
      models: [],
    });
  });
});
