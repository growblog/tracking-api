import db from '../../sources/postgres';
import logger from '../../sources/logger';
import formatError from '../../lib/formatError';
import { parseCachedJson, readCache, writeCache } from '../../sources/cache';

const EXPIRATION_SECONDS = 5 * 60;

export interface BlogFilterFlags {
  filterOwnIP?: boolean | null;
  filterTeamIP?: boolean | null;
}

export default async function getBlogFilters(
  blogId: string,
  blogFlags?: BlogFilterFlags | null
): Promise<string[]> {
  const key = `blog:${blogId}:ip_filters`;
  const cached = await readCachedRows(key);
  if (cached) {
    return activeIps(cached, blogFlags);
  }
  try {
    const filters: FilterRow[] = await db('blog_filters')
      .select('ip', 'visible', 'ownIP', 'teamIP')
      .where('blog', blogId)
      .whereNull('deleted');
    writeCache(key, EXPIRATION_SECONDS, JSON.stringify(filters));
    return activeIps(filters, blogFlags);
  } catch (error) {
    logger.error(`getBlogFilters(${blogId}) ${formatError(error)}`);
    throw error;
  }
}

interface FilterRow {
  ip: string;
  visible?: boolean | null;
  ownIP?: boolean | null;
  teamIP?: boolean | null;
}

function isFilterRowActive(
  row: FilterRow,
  blogFlags?: BlogFilterFlags | null
): boolean {
  if (row.visible) {
    return true;
  }
  if (row.ownIP && blogFlags?.filterOwnIP) {
    return true;
  }
  if (row.teamIP && blogFlags?.filterTeamIP) {
    return true;
  }
  return false;
}

function activeIps(
  rows: FilterRow[],
  blogFlags?: BlogFilterFlags | null
): string[] {
  return rows
    .filter((row) => isFilterRowActive(row, blogFlags))
    .map((row) => row.ip);
}

async function readCachedRows(key: string): Promise<FilterRow[] | null> {
  let raw: string | null;
  try {
    raw = await readCache(key);
  } catch (error) {
    logger.error(`getBlogFilters cache read ${key} ${formatError(error)}`);
    return null;
  }
  if (!raw) {
    return null;
  }
  try {
    const data = parseCachedJson<unknown>(raw);
    if (!Array.isArray(data)) {
      return null;
    }
    if (data.length === 0) {
      return [];
    }
    if (typeof data[0] === 'string') {
      return (data as string[]).map((ip) => ({
        ip,
        visible: true,
        ownIP: false,
        teamIP: false,
      }));
    }
    return data as FilterRow[];
  } catch (error) {
    logger.error(`getBlogFilters cache parse ${key} ${formatError(error)}`);
  }
  return null;
}
