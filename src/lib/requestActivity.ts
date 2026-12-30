import type { ActiveTab } from '../components/Navbar';

export type RequestTab = Exclude<ActiveTab, 'roadmap'>;

export type RequestKind =
  | 'generate-ideas'
  | 'generate-spec'
  | 'expand-sketch'
  | 'expand-draft'
  | 'refine-spec'
  | 'chat-reply';

export type RequestStatus = 'pending' | 'success' | 'error' | 'cancelled';

export interface TrackedRequest {
  id: string;
  tab: RequestTab;
  kind: RequestKind;
  title: string;
  model: string;
  hints: string[];
  status: RequestStatus;
  startedAt: number;
  endedAt?: number;
  error?: string;
  summary?: string;
  actionLabel?: string;
  hasRetry: boolean;
}

const DEFAULT_HINTS_BY_KIND: Record<RequestKind, string[]> = {
  'generate-ideas': [
    'Drafting fresh project angles…',
    'Balancing scope and domain variety…',
    'Filtering duplicate concepts…',
    'Polishing pitches and estimates…',
  ],
  'generate-spec': [
    'Drafting app architecture and stack…',
    'Mapping core user and data flow…',
    'Identifying edge cases and pitfalls…',
    'Assembling phased MVP roadmap…',
  ],
  'expand-sketch': [
    'Expanding sketch into full blueprint…',
    'Designing core modules and workflows…',
    'Structuring milestones and challenges…',
    'Finalizing project specification…',
  ],
  'expand-draft': [
    'Expanding saved draft into full spec…',
    'Mapping components and trade-offs…',
    'Building implementation phases…',
    'Finalizing project plan…',
  ],
  'refine-spec': [
    'Inspecting target project spec…',
    'Deep-diving into workflow details…',
    'Checking edge cases and ergonomics…',
    'Formatting actionable output…',
  ],
  'chat-reply': [
    'Weighing product and technical trade-offs…',
    'Reviewing your project context…',
    'Drafting practical recommendations…',
    'Polishing code and workflow details…',
  ],
};

const REFINER_MODE_HINTS: Record<string, string[]> = {
  starter_code: [
    'Reviewing core project modules…',
    'Drafting idiomatic starter scaffold…',
    'Structuring entry point and types…',
    'Checking setup instructions…',
  ],
  sql_schema: [
    'Modeling app entities and state…',
    'Choosing storage tables and types…',
    'Defining validation and indexes…',
    'Formatting data model blueprint…',
  ],
  pitfalls_edge_cases: [
    'Scanning for tricky user flows…',
    'Checking state and error-handling gaps…',
    'Evaluating offline and integration edge cases…',
    'Compiling practical mitigation fixes…',
  ],
  implementation_roadmap: [
    'Breaking down build milestones…',
    'Sequencing MVP features by week…',
    'Defining test and demo checklists…',
    'Finalizing step-by-step build plan…',
  ],
  interview_defense: [
    'Framing project elevator pitch…',
    'Drafting README and live demo flow…',
    'Sharpening design trade-off answers…',
    'Polishing showcase talking points…',
  ],
  custom_query: [
    'Analyzing your project question…',
    'Checking project context and stack…',
    'Working through practical trade-offs…',
    'Formatting actionable breakdown…',
  ],
};

const CHAT_ROLE_HINTS: Record<string, string[]> = {
  product_strategist: [
    'Sharpening MVP scope and value…',
    'Evaluating user workflows and UX…',
    'Drafting product recommendations…',
  ],
  tech_lead: [
    'Reviewing stack and module structure…',
    'Checking API and CLI ergonomics…',
    'Drafting clean implementation guidance…',
  ],
  code_reviewer: [
    'Auditing for bugs and edge cases…',
    'Checking error handling and accessibility…',
    'Summarizing review findings…',
  ],
  launch_coach: [
    'Framing portfolio and demo angle…',
    'Preparing thoughtful follow-up questions…',
    'Refining README and pitch points…',
  ],
};

export function getTurnHints(kind: RequestKind, detail?: string): string[] {
  if (kind === 'refine-spec' && detail && REFINER_MODE_HINTS[detail]) {
    return REFINER_MODE_HINTS[detail];
  }
  if (kind === 'chat-reply' && detail && CHAT_ROLE_HINTS[detail]) {
    return CHAT_ROLE_HINTS[detail];
  }
  return DEFAULT_HINTS_BY_KIND[kind];
}

/** Formats live elapsed duration as tabular m:ss (e.g. 0:04, 1:12). */
export function formatElapsedClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Formats final elapsed duration concisely (e.g. 4.2s, 1m 12s). */
export function formatFinalDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  if (safeMs < 60_000) {
    const secs = safeMs / 1000;
    return `${secs < 10 ? secs.toFixed(1) : Math.round(secs)}s`;
  }
  const totalSeconds = Math.round(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

export function extractRequestError(err: unknown, fallback: string): string {
  if (err instanceof TypeError && /fetch|network|load failed/i.test(err.message)) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}
