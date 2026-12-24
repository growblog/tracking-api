import logger from '../../sources/logger';

const HOUR_MS = 60 * 60 * 1000;
const MAX_KEYS = 1000;
const lastLogged = new Map<string, number>();

/**
 * One line per blog and rejected host an hour: enough to tell a blog that
 * moved to a new domain (its visits are being lost) from someone else's site
 * using the script. Only the host is logged, never the page or its query.
 */
export default function logRejectedOrigin(
  blogId: string,
  domain: string | null | undefined,
  source: string | null | undefined,
  now: number = Date.now()
): boolean {
  const host = hostOf(source);
  const key = `${blogId}|${host}`;
  const last = lastLogged.get(key);
  if (last !== undefined && now - last < HOUR_MS) {
    return false;
  }
  // The host comes from the request: do not let made-up ones fill the memory.
  if (lastLogged.size >= MAX_KEYS) {
    lastLogged.clear();
  }
  lastLogged.set(key, now);
  logger.warn(
    `INVALID_REFERER blog=${blogId} domain=${domain || 'none'} from=${host}`
  );
  return true;
}

function hostOf(source: string | null | undefined): string {
  const text = String(source || '').trim();
  if (!text) {
    return 'none';
  }
  try {
    const hostname = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`
    ).hostname;
    return hostname.slice(0, 253) || 'invalid';
  } catch {
    return 'invalid';
  }
}
