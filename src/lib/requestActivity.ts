import type { ActiveTab } from '../components/Navbar';

export type RequestTab = Exclude<ActiveTab, 'architecture'>;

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
    'Synthesizing system architecture…',
    'Mapping execution data flow…',
    'Identifying technical hurdles…',
    'Assembling phased MVP roadmap…',
  ],
  'expand-sketch': [
    'Expanding sketch into full blueprint…',
    'Designing core subsystems…',
    'Structuring milestones and challenges…',
    'Finalizing technical specification…',
  ],
  'expand-draft': [
    'Expanding saved draft into full spec…',
    'Mapping components and trade-offs…',
    'Building implementation phases…',
    'Finalizing architecture notes…',
  ],
  'refine-spec': [
    'Inspecting target architecture…',
    'Deep-diving into subsystem details…',
    'Reviewing edge cases and invariants…',
    'Formatting engineering output…',
  ],
  'chat-reply': [
    'Reasoning through trade-offs…',
    'Evaluating architecture constraints…',
    'Drafting engineering response…',
    'Refining technical details…',
  ],
};

const REFINER_MODE_HINTS: Record<string, string[]> = {
  starter_code: [
    'Reviewing core project abstractions…',
    'Drafting idiomatic starter code…',
    'Structuring main runtime loop…',
    'Checking types and interfaces…',
  ],
  sql_schema: [
    'Modeling relational entities…',
    'Defining constraints and indexes…',
    'Checking migration safety…',
    'Formatting PostgreSQL DDL…',
  ],
  pitfalls_edge_cases: [
    'Scanning for concurrency hazards…',
    'Evaluating crash and recovery modes…',
    'Checking backpressure and leaks…',
    'Compiling failure mitigation notes…',
  ],
  implementation_roadmap: [
    'Breaking down engineering milestones…',
    'Sequencing dependencies by week…',
    'Defining acceptance test targets…',
    'Finalizing day-by-day plan…',
  ],
  interview_defense: [
    'Framing architecture pitch…',
    'Anticipating Staff-level follow-ups…',
    'Sharpening trade-off justifications…',
    'Polishing interview Q&A notes…',
  ],
  custom_query: [
    'Analyzing your architecture inquiry…',
    'Checking project context and stack…',
    'Working through edge cases…',
    'Formatting technical breakdown…',
  ],
};

const CHAT_ROLE_HINTS: Record<string, string[]> = {
  system_architect: [
    'Weighing system trade-offs…',
    'Tracing protocol and latency bounds…',
    'Drafting architectural guidance…',
  ],
  principal_engineer: [
    'Inspecting low-level implementation details…',
    'Evaluating memory and hot-path costs…',
    'Drafting idiomatic code guidance…',
  ],
  code_reviewer: [
    'Auditing for races and edge cases…',
    'Checking failure paths and invariants…',
    'Summarizing review findings…',
  ],
  interview_coach: [
    'Framing Staff-level interview angle…',
    'Preparing probing follow-up questions…',
    'Refining defense talking points…',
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
