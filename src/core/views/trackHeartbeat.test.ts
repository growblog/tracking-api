import { jest } from '@jest/globals';
import * as pushToHeartbeatQueue from '../../services/views/pushToHeartbeatQueue';
import trackHeartbeat, { MAX_VISIT_SECONDS, sanitizeScrollPercent, sanitizeVisitTime } from './trackHeartbeat';

describe('core/views/trackHeartbeat', () => {
  const pushToHeartbeatQueueSpy = jest.spyOn(pushToHeartbeatQueue, 'default');

  test('should not track the heartbeat view if missing viewId', async () => {
    const output = await trackHeartbeat('', 0, undefined, undefined, undefined);
    expect(output).toEqual(false);
  });

  test('should not track the heartbeat view if viewId is not valid', async () => {
    const output = await trackHeartbeat('test', 0, undefined, undefined, undefined);
    expect(output).toEqual(false);
  });

  test('should track the heartbeat', async () => {
    pushToHeartbeatQueueSpy.mockImplementation(() => Promise.resolve(true));

    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    const output = await trackHeartbeat(
      '12345678901234',
      12,
      'unload',
      useragent,
	    10
    );
    expect(output).toEqual(true);
    expect(pushToHeartbeatQueueSpy).toHaveBeenCalled();
  });

  test('stores a bounded time and scroll, whatever the browser sent', async () => {
    pushToHeartbeatQueueSpy.mockReset();
    pushToHeartbeatQueueSpy.mockImplementation(() => Promise.resolve(true));
    await trackHeartbeat('12345678901234', 999999999, 'unload', '', 250);
    expect(pushToHeartbeatQueueSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ time: MAX_VISIT_SECONDS, scrollPercent: 100 })
    );
  });
});

describe('sanitizeVisitTime', () => {
  test.each([
    [42, 42],
    [12.9, 12],
    [-50, 0],
    [999999999, MAX_VISIT_SECONDS],
    [NaN, 0],
    [Infinity, 0],
    ['abc', 0],
    [undefined, 0],
  ])('%p -> %p', (input, expected) => {
    expect(sanitizeVisitTime(input)).toBe(expected);
  });
});

describe('sanitizeScrollPercent', () => {
  test.each([
    [55, 55],
    [-3, 0],
    [180, 100],
    [NaN, undefined],
    [undefined, undefined],
  ])('%p -> %p', (input, expected) => {
    expect(sanitizeScrollPercent(input)).toBe(expected);
  });
});
