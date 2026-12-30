import { describe, expect, it } from 'vitest';
import {
  extractRequestError,
  formatElapsedClock,
  formatFinalDuration,
  getTurnHints,
  isAbortError,
} from './requestActivity';

describe('requestActivity helpers', () => {
  it('formats live elapsed clock as tabular m:ss', () => {
    expect(formatElapsedClock(0)).toBe('0:00');
    expect(formatElapsedClock(4200)).toBe('0:04');
    expect(formatElapsedClock(65_900)).toBe('1:05');
    expect(formatElapsedClock(-500)).toBe('0:00');
  });

  it('formats final duration concisely', () => {
    expect(formatFinalDuration(1460)).toBe('1.5s');
    expect(formatFinalDuration(14_200)).toBe('14s');
    expect(formatFinalDuration(72_000)).toBe('1m 12s');
  });

  it('returns contextual turn hints for modes and roles', () => {
    expect(getTurnHints('generate-ideas').length).toBeGreaterThan(2);
    expect(getTurnHints('refine-spec', 'sql_schema')[0]).toMatch(/model|entities/i);
    expect(getTurnHints('chat-reply', 'code_reviewer')[0]).toMatch(/bugs|audit/i);
    expect(getTurnHints('chat-reply', 'product_strategist')[0]).toMatch(/scope|value/i);
    expect(getTurnHints('refine-spec', 'unknown_mode')).toEqual(getTurnHints('refine-spec'));
  });

  it('detects AbortError cleanly', () => {
    const domAbort = new DOMException('Aborted', 'AbortError');
    const errAbort = new Error('cancelled');
    errAbort.name = 'AbortError';
    expect(isAbortError(domAbort)).toBe(true);
    expect(isAbortError(errAbort)).toBe(true);
    expect(isAbortError(new Error('network error'))).toBe(false);
    expect(isAbortError(null)).toBe(false);
  });

  it('extracts friendly network errors and preserves server messages', () => {
    expect(extractRequestError(new TypeError('Failed to fetch'), 'Fallback')).toMatch(
      /Could not reach the server/i
    );
    expect(extractRequestError(new Error('Gemini API rate limit exceeded'), 'Fallback')).toBe(
      'Gemini API rate limit exceeded'
    );
    expect(extractRequestError({}, 'Fallback')).toBe('Fallback');
  });
});
