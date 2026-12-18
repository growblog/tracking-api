import moment from 'moment';
import db from '../../sources/postgres';
import logger from '../../sources/logger';
import formatError from '../../lib/formatError';
import { parseCachedJson, readCache, writeCache } from '../../sources/cache';

const EXPIRATION_SECONDS = 2 * 60;
// A deleted blog (or one with no owner) still gets views from its old
// tracking code: cache the answer longer so it does not query postgres.
const NO_BLOG_EXPIRATION_SECONDS = 10 * 60;

export default async function getBlogHasClickTracking(
  blogId: string
): Promise<boolean> {
  const key = `blog:${blogId}:hasClickTracking`;
  const cached = await readCachedFlag(key);
  if (cached !== null) {
    return cached;
  }
  try {
    const blog: any = await db('blogs')
      .select('user')
      .where('id', blogId)
      .orWhere('trackingId', blogId)
      .first();
    if (!blog?.user) {
      writeCache(key, NO_BLOG_EXPIRATION_SECONDS, JSON.stringify(false));
      return false;
    }
    const user: any = await db('users')
      .select('plan', 'trialEndsAt', 'subscriptionId')
      .where('id', blog.user)
      .first();
    if (!user?.plan) {
      logger.error(
        `User plan not found blogId=${blogId} user=${user ? 'exists' : 'undefined'} plan=${user?.plan || 'undefined'}`
      );
      return false;
    }
    const plan: any = await db('plans').where('id', user.plan).first();
    const isOnTrial = isUserOnTrial(user);
    const output = isOnTrial || plan?.hasClicks === true;
    writeCache(key, EXPIRATION_SECONDS, JSON.stringify(output));
    return output;
  } catch (error) {
    logger.error(`getBlogHasClickTracking(${blogId}) ${formatError(error)}`);
    throw error;
  }
}

/**
 * trialEndsAt is set by the syncer when it processes the user's first view.
 * Until then (null, no subscription) the trial has not started yet, so treat
 * the user as on trial, same as legacy onDashboardView.
 */
function isUserOnTrial(user: {
  trialEndsAt?: Date | string | null;
  subscriptionId?: string | null;
}): boolean {
  if (!user.trialEndsAt) {
    return !user.subscriptionId;
  }
  return moment().isBefore(moment(user.trialEndsAt), 'hours');
}

async function readCachedFlag(key: string): Promise<boolean | null> {
  let raw: string | null;
  try {
    raw = await readCache(key);
  } catch (error) {
    logger.error(
      `getBlogHasClickTracking cache read ${key} ${formatError(error)}`
    );
    return null;
  }
  if (!raw) {
    return null;
  }
  try {
    const data = parseCachedJson<unknown>(raw);
    if (typeof data === 'boolean') {
      return data;
    }
  } catch (error) {
    logger.error(
      `getBlogHasClickTracking cache parse ${key} ${formatError(error)}`
    );
  }
  return null;
}
