import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Square,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatElapsedClock,
  formatFinalDuration,
  type TrackedRequest,
} from '../lib/requestActivity';

const BRAILLE_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'] as const;
const HINT_ROTATION_MS = 3400;
const SLOW_TURN_THRESHOLD_MS = 20_000;

interface RequestStatusDockProps {
  requests: TrackedRequest[];
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onDismiss: (id: string) => void;
  onRunAction: (id: string) => void;
}

interface SingleRequestCardProps {
  request: TrackedRequest;
  now: number;
  brailleIndex: number;
  reducedMotion: boolean;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onDismiss: (id: string) => void;
  onRunAction: (id: string) => void;
}

const SingleRequestCard: React.FC<SingleRequestCardProps> = ({
  request,
  now,
  brailleIndex,
  reducedMotion,
  onCancel,
  onRetry,
  onDismiss,
  onRunAction,
}) => {
  const [minimized, setMinimized] = useState(false);

  const isPending = request.status === 'pending';
  const isError = request.status === 'error';
  const isSuccess = request.status === 'success';
  const isCancelled = request.status === 'cancelled';

  const elapsedMs = (request.endedAt ?? now) - request.startedAt;
  const durationLabel = isPending ? formatElapsedClock(elapsedMs) : formatFinalDuration(elapsedMs);

  // Rotate through contextual turn hints like Claude Code / Codex while the model works.
  const activeHints =
    elapsedMs >= SLOW_TURN_THRESHOLD_MS
      ? [...request.hints, 'Still working — waiting on model response…']
      : request.hints;
  const hintIndex = Math.floor(Math.max(0, elapsedMs) / HINT_ROTATION_MS) % activeHints.length;
  const currentHint = activeHints[hintIndex] || 'Working…';

  const borderClass = isError
    ? 'border-rose-500/45'
    : isSuccess
      ? 'border-emerald-500/35'
      : 'border-slate-800/95';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`relative overflow-hidden rounded-xl border ${borderClass} bg-slate-950/95 backdrop-blur-md shadow-2xl shadow-black/50 transition-opacity duration-150`}
    >
      {/* Header Row */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isPending && (
            <span
              aria-hidden="true"
              className="font-mono text-sm leading-none text-emerald-400 w-3.5 text-center shrink-0 select-none"
            >
              {reducedMotion ? '◐' : BRAILLE_FRAMES[brailleIndex]}
            </span>
          )}
          {isSuccess && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {isError && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          {isCancelled && <XCircle className="w-4 h-4 text-amber-400 shrink-0" />}

          <span
            className={`text-xs font-medium truncate ${
              isError
                ? 'text-rose-200'
                : isSuccess
                  ? 'text-emerald-200'
                  : isCancelled
                    ? 'text-amber-200'
                    : 'text-slate-100'
            }`}
            title={isPending ? currentHint : request.summary || request.title}
          >
            {isPending && currentHint}
            {isSuccess && (request.summary || 'Completed')}
            {isError && 'Model request failed'}
            {isCancelled && 'Request cancelled'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="font-mono tabular-nums text-[11px] text-slate-400 pr-1">
            {durationLabel}
          </span>

          {isPending ? (
            <>
              <button
                type="button"
                onClick={() => setMinimized((prev) => !prev)}
                aria-label={minimized ? 'Expand request details' : 'Minimize request details'}
                title={minimized ? 'Expand details' : 'Minimize'}
                className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {minimized ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onCancel(request.id)}
                aria-label="Cancel request"
                title="Cancel request"
                className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/30 inline-flex items-center gap-1 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Stop</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onDismiss(request.id)}
              aria-label="Dismiss status"
              title="Dismiss"
              className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Detail Section */}
      {!minimized && (
        <div className="px-3.5 pb-3 space-y-2.5 border-t border-slate-900/90 pt-2">
          {/* Unboxed metadata line (zero-pill discipline) */}
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 min-w-0">
            <span className="truncate text-slate-300">{request.title}</span>
            <span aria-hidden="true" className="text-slate-600 shrink-0">
              ·
            </span>
            <span className="truncate shrink-0 max-w-[145px] text-slate-400" title={request.model}>
              {request.model}
            </span>
          </div>

          {isError && request.error && (
            <div className="space-y-2">
              <p className="text-xs text-rose-200/90 leading-relaxed break-words max-h-28 overflow-y-auto bg-rose-950/35 border border-rose-500/20 rounded-lg px-2.5 py-2">
                {request.error}
              </p>
              <div className="flex items-center justify-end gap-2">
                {request.hasRetry && (
                  <button
                    type="button"
                    onClick={() => onRetry(request.id)}
                    className="px-2.5 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/35 text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDismiss(request.id)}
                  className="px-2.5 py-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-900 text-[11px] font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {isCancelled && request.hasRetry && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Stopped before model finished.</span>
              <button
                type="button"
                onClick={() => onRetry(request.id)}
                className="text-slate-200 hover:text-emerald-300 inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Run again</span>
              </button>
            </div>
          )}

          {isSuccess && request.actionLabel && (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onRunAction(request.id);
                  onDismiss(request.id);
                }}
                className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <span>{request.actionLabel}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Razor-thin compositor-only active turn bar */}
      {isPending && (
        <div className="h-[2px] w-full bg-slate-900 overflow-hidden" aria-hidden="true">
          <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-emerald-400/90 to-transparent turn-progress-bar" />
        </div>
      )}
    </div>
  );
};

export const RequestStatusDock: React.FC<RequestStatusDockProps> = ({
  requests,
  onCancel,
  onRetry,
  onDismiss,
  onRunAction,
}) => {
  const hasPending = requests.some((req) => req.status === 'pending');
  const [now, setNow] = useState(() => Date.now());
  const [brailleIndex, setBrailleIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    if (!hasPending) return;
    setNow(Date.now());
    const clockTimer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(clockTimer);
  }, [hasPending]);

  useEffect(() => {
    if (!hasPending || reducedMotion) return;
    const frameTimer = window.setInterval(() => {
      setBrailleIndex((prev) => (prev + 1) % BRAILLE_FRAMES.length);
    }, 95);
    return () => window.clearInterval(frameTimer);
  }, [hasPending, reducedMotion]);

  if (requests.length === 0) return null;

  return (
    <aside
      aria-label="Model request status"
      className="fixed bottom-4 right-4 z-[60] w-[340px] max-w-[calc(100vw-2rem)] flex flex-col gap-2 pointer-events-none"
    >
      {requests.map((req) => (
        <div key={req.id} className="pointer-events-auto">
          <SingleRequestCard
            request={req}
            now={now}
            brailleIndex={brailleIndex}
            reducedMotion={reducedMotion}
            onCancel={onCancel}
            onRetry={onRetry}
            onDismiss={onDismiss}
            onRunAction={onRunAction}
          />
        </div>
      ))}
    </aside>
  );
};
