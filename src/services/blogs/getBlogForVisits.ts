import db from '../../sources/postgres';
import logger from '../../sources/logger';
import formatError from '../../lib/formatError';
import { parseCachedJson, readCache, writeCache } from '../../sources/cache';

const EXPIRATION_SECONDS = 2 * 60;
// Deleted blogs whose tracking code is still installed send views all day:
// remember the miss so each one does not query postgres.
const MISSING_EXPIRATION_SECONDS = 10 * 60;
const MISSING_MARKER = '1';

export default async function getBlogForVisits(blogId: string): Promise<any> {
  const key = `blog:${blogId}:for_visits`;
  // Own key: legacy and syncer read `for_visits` and expect a blog in it.
  const missingKey = `blog:${blogId}:missing`;
  // In parallel, so a hung Redis costs one read timeout, not two.
  const [cached, missing] = await Promise.all([
    readOptionalJson<any>(key, 'getBlogForVisits'),
    isCachedMissing(missingKey),
  ]);
  if (cached && cached.id) {
    return cached;
  }
  if (missing) {
    return null;
  }
  try {
    const blog = await db('blogs')
      .select(
        'id',
        'url',
        'domain',
        'newDomain',
        'enableClient',
        'firstVisit',
        'filterOwnIP',
        'filterTeamIP',
        'user',
        'active'
      )
      .where('id', blogId)
      .orWhere('trackingId', blogId)
      .first();
    if (!blog) {
      writeCache(missingKey, MISSING_EXPIRATION_SECONDS, MISSING_MARKER);
    } else if (blog.firstVisit) {
      writeCache(key, EXPIRATION_SECONDS, JSON.stringify(blog));
    }
    return blog;
  } catch (error) {
    logger.error(`getBlogForVisits(${blogId}) ${formatError(error)}`);
    throw error;
  }
}

async function isCachedMissing(key: string): Promise<boolean> {
  try {
    return (await readCache(key)) === MISSING_MARKER;
  } catch (error) {
    logger.error(`getBlogForVisits cache read ${key} ${formatError(error)}`);
    return false;
  }
}

async function readOptionalJson<T>(
  key: string,
  label: string
): Promise<T | null> {
  let raw: string | null;
  try {
    raw = await readCache(key);
  } catch (error) {
    logger.error(`${label} cache read ${key} ${formatError(error)}`);
    return null;
  }
  if (!raw) {
    return null;
  }
  try {
    return parseCachedJson<T>(raw);
  } catch (error) {
    logger.error(`${label} cache parse ${key} ${formatError(error)}`);
    return null;
  }
}
