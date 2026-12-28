import { useCallback, useRef, useState } from 'react';
import {
  extractRequestError,
  getTurnHints,
  isAbortError,
  type RequestKind,
  type RequestTab,
  type TrackedRequest,
} from './requestActivity';

export interface RunTrackedOptions<T> {
  tab: RequestTab;
  kind: RequestKind;
  title: string;
  model: string;
  hintDetail?: string;
  /** Abort any existing pending request on the same tab with the same kind (default: true). */
  replacePendingSameKind?: boolean;
  /** Optional custom retry handler; if omitted, replays the same runner. */
  onRetry?: () => void;
  /** Formats a concise completion summary from the result. */
  getSuccessSummary?: (result: T) => string;
  /** Optional post-success action button shown in the status dock (e.g. "Open spec"). */
  getSuccessAction?: (result: T) => { label: string; onClick: () => void } | undefined;
  /** Actual async model call receiving an AbortSignal. */
  run: (signal: AbortSignal) => Promise<T>;
  /** Called if the request succeeds and was not aborted. */
  onSuccess?: (result: T) => void;
  /** Called if the request fails with a non-abort error. */
  onError?: (message: string) => void;
  /** Called when the request was aborted. */
  onCancel?: () => void;
}

interface RequestHandles {
  controller: AbortController;
  retry?: () => void;
  action?: () => void;
}

export function useRequestTracker() {
  const [requests, setRequests] = useState<TrackedRequest[]>([]);
  const handlesRef = useRef<Map<string, RequestHandles>>(new Map());
  const seqRef = useRef(0);

  const cleanupHandle = (id: string) => {
    const existing = handlesRef.current.get(id);
    if (existing) {
      handlesRef.current.delete(id);
    }
  };

  const cancelRequest = useCallback((id: string) => {
    const handles = handlesRef.current.get(id);
    if (handles) {
      handles.controller.abort();
      handlesRef.current.set(id, { ...handles, action: undefined });
    }
    setRequests((prev) =>
      prev.map((req) =>
        req.id === id && req.status === 'pending'
          ? { ...req, status: 'cancelled', endedAt: Date.now() }
          : req
      )
    );
  }, []);

  const cancelTabRequests = useCallback((tab: RequestTab, kind?: RequestKind) => {
    setRequests((prev) => {
      let changed = false;
      const next = prev.map((req) => {
        if (req.tab === tab && req.status === 'pending' && (!kind || req.kind === kind)) {
          const handles = handlesRef.current.get(req.id);
          handles?.controller.abort();
          changed = true;
          return { ...req, status: 'cancelled' as const, endedAt: Date.now() };
        }
        return req;
      });
      return changed ? next : prev;
    });
  }, []);

  const dismissRequest = useCallback((id: string) => {
    cleanupHandle(id);
    setRequests((prev) => prev.filter((req) => req.id !== id));
  }, []);

  const retryRequest = useCallback((id: string) => {
    const retry = handlesRef.current.get(id)?.retry;
    if (retry) {
      retry();
    }
  }, []);

  const runRequestAction = useCallback((id: string) => {
    const action = handlesRef.current.get(id)?.action;
    if (action) {
      action();
    }
  }, []);

  const runTracked = useCallback(async <T,>(options: RunTrackedOptions<T>): Promise<T | null> => {
    const {
      tab,
      kind,
      title,
      model,
      hintDetail,
      replacePendingSameKind = true,
      onRetry,
      getSuccessSummary,
      getSuccessAction,
      run,
      onSuccess,
      onError,
      onCancel,
    } = options;

    const id = `req-${Date.now()}-${++seqRef.current}`;
    const controller = new AbortController();
    const hints = getTurnHints(kind, hintDetail);

    const replay = () => {
      if (onRetry) {
        onRetry();
      } else {
        void runTracked(options);
      }
    };

    handlesRef.current.set(id, { controller, retry: replay });

    setRequests((prev) => {
      const next: TrackedRequest[] = [];
      for (const req of prev) {
        if (req.tab !== tab) {
          next.push(req);
          continue;
        }
        // Keep other in-flight requests on the same tab unless replacing same kind.
        if (req.status === 'pending') {
          if (replacePendingSameKind && req.kind === kind) {
            handlesRef.current.get(req.id)?.controller.abort();
            cleanupHandle(req.id);
            continue;
          }
          next.push(req);
        } else {
          // Clear stale terminal items on this tab so the dock stays compact.
          cleanupHandle(req.id);
        }
      }

      next.push({
        id,
        tab,
        kind,
        title,
        model,
        hints,
        status: 'pending',
        startedAt: Date.now(),
        hasRetry: true,
      });
      return next;
    });

    try {
      const result = await run(controller.signal);
      if (controller.signal.aborted) {
        onCancel?.();
        return null;
      }

      const successAction = getSuccessAction?.(result);
      if (successAction) {
        const existing = handlesRef.current.get(id);
        if (existing) {
          handlesRef.current.set(id, { ...existing, action: successAction.onClick });
        }
      }

      setRequests((prev) =>
        prev.map((req) =>
          req.id === id
            ? {
                ...req,
                status: 'success',
                endedAt: Date.now(),
                summary: getSuccessSummary ? getSuccessSummary(result) : 'Completed',
                actionLabel: successAction?.label,
              }
            : req
        )
      );

      onSuccess?.(result);
      return result;
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) {
        setRequests((prev) =>
          prev.map((req) =>
            req.id === id && req.status === 'pending'
              ? { ...req, status: 'cancelled', endedAt: Date.now() }
              : req
          )
        );
        onCancel?.();
        return null;
      }

      const message = extractRequestError(err, 'Model request failed. Please try again.');
      setRequests((prev) =>
        prev.map((req) =>
          req.id === id
            ? {
                ...req,
                status: 'error',
                endedAt: Date.now(),
                error: message,
              }
            : req
        )
      );
      onError?.(message);
      return null;
    }
  }, []);

  const isTabPending = useCallback(
    (tab: RequestTab, kind?: RequestKind) =>
      requests.some(
        (req) => req.tab === tab && req.status === 'pending' && (!kind || req.kind === kind)
      ),
    [requests]
  );

  const getTabRequests = useCallback(
    (tab: RequestTab) => requests.filter((req) => req.tab === tab),
    [requests]
  );

  return {
    requests,
    runTracked,
    cancelRequest,
    cancelTabRequests,
    dismissRequest,
    retryRequest,
    runRequestAction,
    isTabPending,
    getTabRequests,
  };
}
