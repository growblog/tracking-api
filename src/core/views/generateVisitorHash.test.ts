import crypto from 'crypto';
import { jest } from '@jest/globals';
import * as redis from '../../sources/redis';

const VISITOR = ['blog-1', '203.0.113.8', 'Firefox'] as const;

/** Redis shared by the tasks of a test, with the two commands the salt uses. */
function sharedRedis() {
  const values = new Map<string, string>();
  return {
    values,
    failing: false,
    set: jest.fn(async function (this: any, key: string, value: string, options: any) {
      if (this.failing) throw new Error('redis down');
      if (options.NX && values.has(key)) return null;
      values.set(key, value);
      return 'OK';
    }),
    get: jest.fn(async function (this: any, key: string) {
      if (this.failing) throw new Error('redis down');
      return values.get(key) ?? null;
    }),
  };
}

/** Each task has its own memory: the module is loaded again. */
function startTask(store: any) {
  let hash: any;
  jest.isolateModules(() => {
    jest.doMock('../../sources/redis', () => ({ ...redis, client: store }));
    hash = require('./generateVisitorHash').default;
  });
  return hash as (...args: any[]) => Promise<string | undefined>;
}

describe('core/views/generateVisitorHash', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.dontMock('../../sources/redis');
  });

  test('gives a visitor the same hash in every task, also when they start at once', async () => {
    const store = sharedRedis();
    const tasks = [startTask(store), startTask(store), startTask(store)];
    const hashes = await Promise.all(tasks.map((hash) => hash(...VISITOR)));
    expect(new Set(hashes).size).toBe(1);
    expect(hashes[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(await tasks[0]('blog-1', '203.0.113.9', 'Firefox')).not.toBe(hashes[0]);
    expect(await tasks[0]('blog-2', '203.0.113.8', 'Firefox')).not.toBe(hashes[0]);
  });

  test('cannot be worked out from the visitor data alone', async () => {
    const plain = crypto.createHash('sha256').update('blog-1|203.0.113.8|Firefox|20261223').digest('hex');
    const first = await startTask(sharedRedis())(...VISITOR, '20261223');
    const second = await startTask(sharedRedis())(...VISITOR, '20261223');
    expect(first).not.toBe(plain);
    expect(first).not.toBe(second);
  });

  test('asks Redis once a day and changes the salt at midnight UTC', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-23T23:59:59.900Z') });
    const store = sharedRedis();
    const hash = startTask(store);
    const today = await hash(...VISITOR);
    expect(await hash(...VISITOR)).toBe(today);
    expect(store.set).toHaveBeenCalledTimes(1);

    jest.setSystemTime(new Date('2026-12-24T00:00:00.100Z'));
    expect(await hash(...VISITOR)).not.toBe(today);
    expect(Array.from(store.values.keys())).toEqual(['visitor_salt:20261223', 'visitor_salt:20261224']);
    expect(store.set.mock.calls[0][2]).toEqual({ EX: 172800, NX: true });
  });

  test('has no hash while Redis fails, and recovers the shared salt afterwards', async () => {
    const store = sharedRedis();
    const other = await startTask(store)(...VISITOR);
    const hash = startTask(store);
    store.failing = true;
    expect(await hash(...VISITOR)).toBeUndefined();
    store.failing = false;
    expect(await hash(...VISITOR)).toBe(other);
  });
});
