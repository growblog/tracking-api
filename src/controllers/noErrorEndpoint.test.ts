import fg from 'fast-glob';
import { readFileSync } from 'fs';

/**
 * GET /v2/blogs/:blogId/errors queued a job per request into a queue that no
 * service consumed, so anyone could fill the shared Redis. No client used it.
 * Guard against bringing back a public endpoint that only writes to Redis.
 */
test('no controller exposes the removed tracking errors endpoint', async () => {
  const files = await fg(['src/controllers/**/*.ts'], { ignore: ['**/*.test.ts'] });
  const offenders = files.filter((file) => /\/errors['"`]/.test(readFileSync(file, 'utf8')));
  expect(offenders).toEqual([]);
});
