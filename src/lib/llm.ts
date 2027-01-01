// Server-side text generation behind one interface, so routes do not care whether
// Gemini or a local LM Studio server answers. Imported by server.ts only.
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_GEMINI_DISPLAY_NAME,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_IDS,
  type GeminiModelId,
  type LmStudioModelInfo,
  isValidGeminiModel,
} from './models.ts';

export { DEFAULT_GEMINI_MODEL, GEMINI_MODEL_IDS, type GeminiModelId, type LmStudioModelInfo };

export type LlmProvider = 'gemini' | 'lmstudio';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  system?: string;
  messages: LlmMessage[];
  /** Gemini-style response schema (uppercase `type` values). Requests JSON output. */
  schema?: Record<string, unknown>;
  schemaName?: string;
  temperature?: number;
}

export interface LlmResult {
  text: string;
  model: string;
}

export interface LlmStatus {
  provider: LlmProvider | 'demo';
  label: string;
  model?: string;
  reachable?: boolean;
  models?: LmStudioModelInfo[];
}

export interface LlmClient {
  provider: LlmProvider;
  generate(request: LlmRequest, requestedModel?: string): Promise<LlmResult>;
  status(): Promise<LlmStatus>;
  listModels?(): Promise<LmStudioModelInfo[]>;
}

type Env = Record<string, string | undefined>;
type FetchLike = typeof fetch;

export const DEFAULT_LMSTUDIO_BASE_URL = 'http://localhost:1234/v1';
const DEFAULT_LMSTUDIO_TIMEOUT_MS = 300_000; // local models can be slow

const NO_TEMPERATURE_GEMINI_MODELS = new Set<GeminiModelId>([
  'gemini-helium',
  'gemini-4-hydrogen',
]);

export function getValidGeminiModel(requestedModel?: string): GeminiModelId {
  return isValidGeminiModel(requestedModel) ? requestedModel : DEFAULT_GEMINI_MODEL;
}

/** Which provider the environment asks for, or null for demo mode. Throws on an unknown name. */
export function resolveProvider(env: Env): LlmProvider | null {
  const explicit = env.LLM_PROVIDER?.trim().toLowerCase();
  if (explicit === 'lmstudio' || explicit === 'lm-studio') return 'lmstudio';
  if (explicit && explicit !== 'gemini') {
    throw new Error(`Unknown LLM_PROVIDER "${env.LLM_PROVIDER}". Use "gemini" or "lmstudio".`);
  }
  return env.GEMINI_API_KEY ? 'gemini' : null;
}

/** Drops credentials and query strings so a URL is safe to show in messages. */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return '(invalid LMSTUDIO_BASE_URL)';
  }
}

/** Gemini schemas use uppercase types (Type.OBJECT === 'OBJECT'); JSON Schema wants lowercase. */
export function toJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toJsonSchema);
  if (schema && typeof schema === 'object') {
    return Object.fromEntries(
      Object.entries(schema).map(([key, value]) => [
        key,
        key === 'type' && typeof value === 'string' ? value.toLowerCase() : toJsonSchema(value),
      ])
    );
  }
  return schema;
}

/** Strips reasoning blocks and, for JSON output, code fences and chatter around the object. */
export function cleanModelText(text: string, expectJson: boolean): string {
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!expectJson) return cleaned;

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) cleaned = fenced[1].trim();
  try {
    JSON.parse(cleaned);
    return cleaned;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    return start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  }
}

interface GeminiInteractionsApi {
  create(params: Record<string, unknown>): Promise<{
    output_text?: string;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  }>;
}

/** Builds a stateless Interactions API request payload for Gemini text models. */
export function buildGeminiInteractionParams(request: LlmRequest, model: GeminiModelId): Record<string, unknown> {
  const input =
    request.messages.length === 1 && request.messages[0].role === 'user'
      ? request.messages[0].content
      : request.messages.map((message) => ({
          type: message.role === 'assistant' ? 'model_output' : 'user_input',
          content: [{ type: 'text', text: message.content }],
        }));

  const params: Record<string, unknown> = {
    model,
    input,
    store: false,
  };

  if (request.system) {
    params.system_instruction = request.system;
  }

  if (request.schema) {
    params.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: toJsonSchema(request.schema) as Record<string, unknown>,
    };
  }

  if (request.temperature !== undefined && !NO_TEMPERATURE_GEMINI_MODELS.has(model)) {
    params.generation_config = { temperature: request.temperature };
  }

  return params;
}

/** Extracts text output from an Interactions API response, falling back to model_output steps. */
export function extractInteractionText(interaction: {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }
  if (!Array.isArray(interaction.steps)) return '';

  let combined = '';
  for (const step of interaction.steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part?.type === 'text' && typeof part.text === 'string') {
          combined += part.text;
        }
      }
    }
  }
  return combined;
}

function formatGeminiError(error: unknown, model: GeminiModelId): Error {
  const status = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : undefined;
  const message = error instanceof Error ? error.message : String(error);

  if (status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
    return new Error(
      `Gemini API authentication failed (${message}). Check your API key in Settings > Secrets.`
    );
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
    return new Error(
      `Gemini API rate limit or quota exceeded for ${model}. Try again shortly or select a billing-enabled API key in Settings > Secrets.`
    );
  }
  if (status === 404 || /NOT_FOUND/i.test(message)) {
    return new Error(`Gemini model "${model}" was not found (${message}).`);
  }
  return error instanceof Error ? error : new Error(message);
}

export function createGeminiClient(apiKey: string, interactionsOverride?: GeminiInteractionsApi): LlmClient {
  const interactions: GeminiInteractionsApi =
    interactionsOverride ??
    (new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    }).interactions as unknown as GeminiInteractionsApi);

  return {
    provider: 'gemini',
    async generate(request, requestedModel) {
      const model = getValidGeminiModel(requestedModel);
      const params = buildGeminiInteractionParams(request, model);

      let interaction;
      try {
        interaction = await interactions.create(params);
      } catch (error) {
        throw formatGeminiError(error, model);
      }

      const rawText = extractInteractionText(interaction);
      const text = cleanModelText(rawText, !!request.schema);
      if (!text) {
        throw new Error(`Gemini model "${model}" returned an empty response.`);
      }
      return { text, model };
    },
    async status() {
      return { provider: 'gemini', label: DEFAULT_GEMINI_DISPLAY_NAME, model: DEFAULT_GEMINI_MODEL };
    },
  };
}

function sanitizeRequestedLmStudioModel(requestedModel?: string): string | null {
  if (typeof requestedModel !== 'string') return null;
  const trimmed = requestedModel.trim();
  if (!trimmed || trimmed.toLowerCase() === 'auto') return null;
  // Ignore Gemini model IDs so a Gemini picker value is never forwarded to LM Studio.
  if (isValidGeminiModel(trimmed)) return null;
  if (trimmed.length > 256 || /[\r\n\0]/.test(trimmed)) return null;
  return trimmed;
}

function sortLmStudioModels(models: LmStudioModelInfo[]): LmStudioModelInfo[] {
  return [...models].sort((a, b) => {
    const aLoaded = a.state === 'loaded' ? 0 : 1;
    const bLoaded = b.state === 'loaded' ? 0 : 1;
    if (aLoaded !== bLoaded) return aLoaded - bLoaded;
    return a.id.localeCompare(b.id);
  });
}

function normalizeLmStudioBaseUrl(raw?: string): string {
  const trimmed = (raw?.trim() || DEFAULT_LMSTUDIO_BASE_URL).replace(/\/+$/, '');
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname === '/' || parsed.pathname === '') {
      return `${trimmed}/v1`;
    }
  } catch {
    // Keep invalid URL as-is so redactUrl reports it clearly.
  }
  return trimmed;
}

function toIpv4LoopbackUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.toLowerCase() !== 'localhost') return null;
    parsed.hostname = '127.0.0.1';
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseV1LmStudioModels(payload: any): LmStudioModelInfo[] | null {
  if (!Array.isArray(payload?.models)) return null;
  const byId = new Map<string, LmStudioModelInfo>();

  for (const raw of payload.models) {
    const key =
      typeof raw?.key === 'string' && raw.key.trim()
        ? raw.key.trim()
        : typeof raw?.id === 'string'
          ? raw.id.trim()
          : '';
    if (!key) continue;

    const rawType = typeof raw?.type === 'string' ? raw.type.toLowerCase() : '';
    if (rawType && rawType !== 'llm' && rawType !== 'vlm') continue;
    if (!rawType && /embed/i.test(key)) continue;

    const arch =
      typeof raw?.architecture === 'string' && raw.architecture.trim()
        ? raw.architecture.trim()
        : typeof raw?.arch === 'string' && raw.arch.trim()
          ? raw.arch.trim()
          : undefined;

    const quantRaw =
      typeof raw?.quantization === 'string'
        ? raw.quantization
        : typeof raw?.quantization?.name === 'string'
          ? raw.quantization.name
          : '';
    const quantization = quantRaw.trim() || undefined;

    const baseMaxCtx =
      typeof raw?.max_context_length === 'number' && Number.isFinite(raw.max_context_length)
        ? raw.max_context_length
        : undefined;

    const loadedInstances = Array.isArray(raw?.loaded_instances) ? raw.loaded_instances : [];
    const modelType: 'llm' | 'vlm' = rawType === 'vlm' ? 'vlm' : 'llm';

    if (loadedInstances.length > 0) {
      for (const inst of loadedInstances) {
        const instId = typeof inst?.id === 'string' && inst.id.trim() ? inst.id.trim() : key;
        const instCtx =
          typeof inst?.config?.context_length === 'number' && Number.isFinite(inst.config.context_length)
            ? inst.config.context_length
            : typeof inst?.context_length === 'number' && Number.isFinite(inst.context_length)
              ? inst.context_length
              : baseMaxCtx;
        byId.set(instId, {
          id: instId,
          state: 'loaded',
          type: modelType,
          arch,
          quantization,
          maxContextLength: instCtx,
        });
      }
    } else if (!byId.has(key)) {
      byId.set(key, {
        id: key,
        state: 'not-loaded',
        type: modelType,
        arch,
        quantization,
        maxContextLength: baseMaxCtx,
      });
    }
  }

  return sortLmStudioModels(Array.from(byId.values()));
}

function createLmStudioClient(env: Env, fetchImpl: FetchLike): LlmClient {
  const baseUrl = normalizeLmStudioBaseUrl(env.LMSTUDIO_BASE_URL);
  const configuredModel = env.LMSTUDIO_MODEL?.trim() || '';
  const timeoutMs = Number(env.LMSTUDIO_TIMEOUT_MS) > 0 ? Number(env.LMSTUDIO_TIMEOUT_MS) : DEFAULT_LMSTUDIO_TIMEOUT_MS;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (env.LMSTUDIO_API_KEY) headers.Authorization = `Bearer ${env.LMSTUDIO_API_KEY}`;

  const unreachable = () =>
    new Error(
      `Could not reach LM Studio at ${redactUrl(baseUrl)}. Start the local server in LM Studio (Developer tab) or set LMSTUDIO_BASE_URL.`
    );

  // On Windows, `localhost` can resolve to IPv6 `::1` while LM Studio listens on IPv4 `0.0.0.0`.
  // Automatically fall back to `127.0.0.1` if `localhost` fails with a network TypeError.
  const fetchLmStudio = async (url: string, init: RequestInit): Promise<Response> => {
    try {
      return await fetchImpl(url, init);
    } catch (error) {
      if (error instanceof TypeError) {
        const ipv4Url = toIpv4LoopbackUrl(url);
        if (ipv4Url) {
          return await fetchImpl(ipv4Url, init);
        }
      }
      throw error;
    }
  };

  const getJson = async (url: string): Promise<any> => {
    const response = await fetchLmStudio(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`LM Studio returned ${response.status} for ${redactUrl(url)}`);
    return response.json();
  };

  // Query LM Studio's native /api/v1/models first (LM Studio 0.4+), then /api/v0/models,
  // then fall back to the OpenAI-compatible /v1/models endpoint.
  const listModels = async (): Promise<LmStudioModelInfo[]> => {
    let origin: string | null = null;
    try {
      origin = new URL(baseUrl).origin;
    } catch {
      origin = null;
    }

    if (origin) {
      try {
        const v1 = await getJson(`${origin}/api/v1/models`);
        const parsedV1 = parseV1LmStudioModels(v1);
        if (parsedV1) return parsedV1;
      } catch {
        // Older LM Studio versions may not expose /api/v1/models; try /api/v0/models next.
      }

      try {
        const v0 = await getJson(`${origin}/api/v0/models`);
        if (Array.isArray(v0?.data)) {
          const byId = new Map<string, LmStudioModelInfo>();
          for (const raw of v0.data) {
            const id = typeof raw?.id === 'string' ? raw.id.trim() : '';
            if (!id) continue;
            if (raw?.type && raw.type !== 'llm' && raw.type !== 'vlm') continue;
            if (!raw?.type && /embed/i.test(id)) continue;

            const next: LmStudioModelInfo = {
              id,
              state: raw?.state === 'loaded' ? 'loaded' : 'not-loaded',
              type: raw?.type === 'vlm' ? 'vlm' : 'llm',
              arch: typeof raw?.arch === 'string' && raw.arch.trim() ? raw.arch.trim() : undefined,
              quantization:
                typeof raw?.quantization === 'string' && raw.quantization.trim()
                  ? raw.quantization.trim()
                  : undefined,
              maxContextLength:
                typeof raw?.max_context_length === 'number' && Number.isFinite(raw.max_context_length)
                  ? raw.max_context_length
                  : undefined,
            };

            const existing = byId.get(id);
            if (!existing || (existing.state !== 'loaded' && next.state === 'loaded')) {
              byId.set(id, next);
            }
          }
          return sortLmStudioModels(Array.from(byId.values()));
        }
      } catch {
        // The /api/v0 endpoint may be unavailable; fall back to /v1/models.
      }
    }

    let listed: any;
    try {
      listed = await getJson(`${baseUrl}/models`);
    } catch (error) {
      if (error instanceof TypeError) throw unreachable();
      throw error;
    }

    const byId = new Map<string, LmStudioModelInfo>();
    for (const raw of Array.isArray(listed?.data) ? listed.data : []) {
      const id = typeof raw?.id === 'string' ? raw.id.trim() : '';
      if (!id || /embed/i.test(id)) continue;
      if (!byId.has(id)) {
        byId.set(id, { id });
      }
    }
    return sortLmStudioModels(Array.from(byId.values()));
  };

  // Prefer a model that is actually loaded, then fall back to the first listed chat model.
  const discoverModel = async (): Promise<string> => {
    const models = await listModels();
    const loaded = models.find((m) => m.state === 'loaded');
    const chosen = loaded ?? models[0];
    if (!chosen) {
      throw new Error('No chat model is available in LM Studio. Load one, or set LMSTUDIO_MODEL.');
    }
    return chosen.id;
  };

  const resolveModel = async (requestedModel?: string): Promise<string> => {
    const explicit = sanitizeRequestedLmStudioModel(requestedModel);
    if (explicit) return explicit;
    return configuredModel || discoverModel();
  };

  const errorMessage = async (response: Response): Promise<string> => {
    const raw = await response.text();
    try {
      const parsed = JSON.parse(raw);
      const detail = parsed?.error?.message ?? parsed?.error ?? parsed?.message;
      if (typeof detail === 'string') return detail;
    } catch {
      // Not JSON; fall through to the raw body.
    }
    return raw.slice(0, 300) || response.statusText;
  };

  return {
    provider: 'lmstudio',
    listModels,
    async generate(request, requestedModel) {
      const model = await resolveModel(requestedModel);
      const body = {
        model,
        messages: [
          ...(request.system ? [{ role: 'system', content: request.system }] : []),
          ...request.messages,
        ],
        temperature: request.temperature ?? 0.7,
        stream: false,
        ...(request.schema
          ? {
              response_format: {
                type: 'json_schema',
                json_schema: { name: request.schemaName ?? 'response', strict: true, schema: toJsonSchema(request.schema) },
              },
            }
          : {}),
      };

      let response: Response;
      try {
        response = await fetchLmStudio(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error instanceof Error && error.name === 'TimeoutError') {
          throw new Error(`LM Studio did not answer within ${Math.round(timeoutMs / 1000)}s. Try a smaller model or raise LMSTUDIO_TIMEOUT_MS.`);
        }
        throw unreachable();
      }

      if (!response.ok) {
        throw new Error(`LM Studio returned ${response.status}: ${await errorMessage(response)}`);
      }
      const data: any = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      const text = typeof content === 'string' ? cleanModelText(content, !!request.schema) : '';
      if (!text) throw new Error('LM Studio returned an empty response.');
      return { text, model: data?.model || model };
    },
    async status() {
      try {
        const models = await listModels();
        let model: string;
        if (configuredModel) {
          const available = models.some((m) => m.id === configuredModel);
          if (!available) {
            throw new Error(`Configured LMSTUDIO_MODEL "${configuredModel}" is not available in LM Studio.`);
          }
          model = configuredModel;
        } else {
          const loaded = models.find((m) => m.state === 'loaded');
          const chosen = loaded ?? models[0];
          if (!chosen) {
            throw new Error('No chat model is available in LM Studio. Load one, or set LMSTUDIO_MODEL.');
          }
          model = chosen.id;
        }
        return { provider: 'lmstudio', label: `LM Studio · ${model}`, model, reachable: true, models };
      } catch (error) {
        // Details stay in the server log; the unauthenticated status route only reports readiness.
        console.warn('LM Studio status check failed:', error instanceof Error ? error.message : error);
        return { provider: 'lmstudio', label: 'LM Studio · not ready', reachable: false, models: [] };
      }
    },
  };
}

/** Builds the client the environment asks for; null means demo mode (canned responses). */
export function createLlmClient(env: Env = process.env, fetchImpl: FetchLike = fetch): LlmClient | null {
  const provider = resolveProvider(env);
  if (provider === 'lmstudio') return createLmStudioClient(env, fetchImpl);
  if (provider === 'gemini') return createGeminiClient(env.GEMINI_API_KEY as string);
  return null;
}
