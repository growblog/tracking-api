import { client as cache } from './redis';
import logger from './logger';
import formatError from '../lib/formatError';

const CACHE_READ_TIMEOUT_MS = 2000;

export async function readCache(key: string): Promise<string | null> {
  const value = await withTimeout(cache.get(key), `Redis GET timed out for ${key}`);
  return value ?? null;
}

/**
 * Saves `value` only if nobody saved one before, and returns the one that stays:
 * every process that asks for the same key gets the same answer.
 */
export async function readOrCreateCache(
  key: string,
  ttlSeconds: number,
  value: string
): Promise<string> {
  await withTimeout(
    cache.set(key, value, { EX: ttlSeconds, NX: true }),
    `Redis SET timed out for ${key}`
  );
  const stored = await readCache(key);
  if (!stored) {
    throw new Error(`Redis did not keep ${key}`);
  }
  return stored;
}

async function withTimeout<T>(
  command: Promise<T>,
  message: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      command,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(message)),
          CACHE_READ_TIMEOUT_MS
        );
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export function writeCache(key: string, ttlSeconds: number, value: string): void {
  void cache.setEx(key, ttlSeconds, value).catch((error) => {
    logger.error(`cache setEx ${key} ${formatError(error)}`);
  });
}

export function parseCachedJson<T>(raw: string): T {
  let data: unknown = JSON.parse(raw);
  if (typeof data === 'string') {
    data = JSON.parse(data);
  }
  return data as T;
}
