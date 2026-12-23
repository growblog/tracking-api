import crypto from 'crypto';
import logger from '../../sources/logger';
import formatError from '../../lib/formatError';
import { readOrCreateCache } from '../../sources/cache';

/** Longer than a day, so tasks that start late in the day still find it. */
const EXPIRATION_SECONDS = 48 * 60 * 60;

let current: { date: string; salt: Promise<string | null> } | undefined;

/**
 * Random salt of a UTC day, the same in every task: they share it through Redis
 * and keep it in memory. Null when Redis fails; the next visit tries again.
 */
export default function getDailySalt(date: string): Promise<string | null> {
  if (current?.date !== date) {
    current = { date, salt: loadSalt(date) };
  }
  return current.salt;
}

async function loadSalt(date: string): Promise<string | null> {
  try {
    return await readOrCreateCache(
      `visitor_salt:${date}`,
      EXPIRATION_SECONDS,
      crypto.randomBytes(32).toString('hex')
    );
  } catch (error) {
    logger.error(`getDailySalt(${date}) ${formatError(error)}`);
    current = undefined;
    return null;
  }
}
