export const GEMINI_MODEL_IDS = [
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
] as const;

export type GeminiModelId = (typeof GEMINI_MODEL_IDS)[number];

export interface GeminiModelOption {
  value: GeminiModelId;
  label: string;
}

export const DEFAULT_GEMINI_MODEL: GeminiModelId = 'gemini-helium';
export const DEFAULT_SKETCH_GEMINI_MODEL: GeminiModelId = 'gemini-3.5-flash-lite';
export const DEFAULT_GEMINI_DISPLAY_NAME = 'Gemini Helium';

export const SKETCH_MODEL_OPTIONS: readonly GeminiModelOption[] = [
  { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Fastest)' },
  { value: 'gemini-helium', label: 'gemini-helium (Recommended)' },
  { value: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen (Gemini 4)' },
];

export const GENERATOR_MODEL_OPTIONS: readonly GeminiModelOption[] = [
  { value: 'gemini-helium', label: 'gemini-helium (Recommended)' },
  { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Fast)' },
  { value: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen (Gemini 4)' },
];

export const CHAT_MODEL_OPTIONS: readonly GeminiModelOption[] = [
  { value: 'gemini-helium', label: 'gemini-helium (Default)' },
  { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Fast)' },
  { value: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen (Gemini 4)' },
];

export function isValidGeminiModel(model?: string): model is GeminiModelId {
  return typeof model === 'string' && (GEMINI_MODEL_IDS as readonly string[]).includes(model);
}
