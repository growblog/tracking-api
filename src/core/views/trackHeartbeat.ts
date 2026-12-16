import isDesktop from './isDesktop';
import pushToHeartbeatQueue from '../../services/views/pushToHeartbeatQueue';

/**
 * Longest reading time one visit can report (4 h). The value comes from the
 * visitor's browser: without a bound, one request with a huge or negative
 * time moved the blog's average reading time.
 */
export const MAX_VISIT_SECONDS = 4 * 60 * 60;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Seconds read, as a whole number in [0, MAX_VISIT_SECONDS]. */
export function sanitizeVisitTime(time: unknown): number {
  const n = Math.trunc(Number(time));
  return Number.isFinite(n) ? clamp(n, 0, MAX_VISIT_SECONDS) : 0;
}

/** Scroll depth as a whole percent in [0, 100], or undefined when not a number. */
export function sanitizeScrollPercent(scrollPercent: unknown): number | undefined {
  if (scrollPercent === undefined || scrollPercent === null) return undefined;
  const n = Math.trunc(Number(scrollPercent));
  return Number.isFinite(n) ? clamp(n, 0, 100) : undefined;
}

export default async function trackHeartbeat(
  viewId: string,
  time: number,
  event: string | undefined,
  useragent: string | undefined,
  scrollPercent: number | undefined
): Promise<any> {
  const isValidId = viewId && viewId.length > 12;
  if (!isValidId) {
    return false;
  }
  const isUseragentDesktop = isDesktop(useragent);
  const params = {
    viewId,
    time: sanitizeVisitTime(time),
    event,
    isDesktop: isUseragentDesktop,
    scrollPercent: sanitizeScrollPercent(scrollPercent),
  };
  return pushToHeartbeatQueue(params);
}
