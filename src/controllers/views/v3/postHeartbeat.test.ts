import { jest } from '@jest/globals';
import FormData from 'form-data';
import build from '../../../api';
import * as pushToHeartbeatQueue from '../../../services/views/pushToHeartbeatQueue';
import logger from '../../../sources/logger';

let api;
beforeAll(async () => {
  api = await build();
  await api.ready();
});

afterAll(() => api?.close());

describe('POST /v3/views/{viewId}/heartbeat', () => {
  const pushToHeartbeatQueueSpy = jest.spyOn(pushToHeartbeatQueue, 'default');
  const useragent =
    'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';

  test('should not track the heartbeat if viewId is not valid', async () => {
    const response = await api.inject({
      method: 'POST',
      url: '/v3/views/test/heartbeat',
      headers: {
        'User-Agent': useragent,
      },
      payload: {},
    });
    expect(response.statusCode).toEqual(200);
    expect(response.body).toEqual('');
    expect(pushToHeartbeatQueueSpy).not.toHaveBeenCalled();
  });

  test('should track the heartbeat', async () => {
    pushToHeartbeatQueueSpy.mockImplementation(() => Promise.resolve(true));

    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    const response = await api.inject({
      method: 'POST',
      url: '/v3/views/12345678901234/heartbeat',
      headers: {
        'User-Agent': useragent,
      },
      payload: {
        A: '2',
        B: 'unload',
      },
    });
    expect(response.statusCode).toEqual(200);
    expect(response.body).toEqual('');
    expect(pushToHeartbeatQueueSpy).toHaveBeenCalled();
  });

  test('should track the heartbeat via beacon', async () => {
    pushToHeartbeatQueueSpy.mockImplementation(() => Promise.resolve(true));

    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    const formData = new FormData();
    formData.append('A', '2');
    formData.append('B', 'unload');

    const body = formData.getBuffer();
    const response = await api.inject({
      method: 'POST',
      url: '/v3/views/12345678901234/heartbeat',
      headers: {
        'User-Agent': useragent,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      payload: body,
    });
    expect(response.statusCode).toEqual(200);
    expect(response.body).toEqual('');
    expect(pushToHeartbeatQueueSpy).toHaveBeenCalled();
  });
  test('answers 400 and tracks nothing when the request has no body', async () => {
    pushToHeartbeatQueueSpy.mockClear();
    const response = await api.inject({
      method: 'POST',
      url: '/v3/views/12345678901234/heartbeat',
      headers: { 'User-Agent': useragent },
    });
    expect(response.statusCode).toEqual(400);
    expect(pushToHeartbeatQueueSpy).not.toHaveBeenCalled();
  });

  test('answers 400 and tracks nothing for a beacon whose JSON is not an object', async () => {
    pushToHeartbeatQueueSpy.mockClear();
    const response = await api.inject({
      method: 'POST',
      url: '/v3/views/12345678901234/heartbeat',
      headers: { 'User-Agent': useragent, 'Content-Type': 'text/plain' },
      payload: 'null',
    });
    expect(response.statusCode).toEqual(400);
    expect(pushToHeartbeatQueueSpy).not.toHaveBeenCalled();
  });

  test('logs the error and still answers 200 when the queue is down', async () => {
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => logger);
    pushToHeartbeatQueueSpy.mockImplementation(() =>
      Promise.reject(new Error('Redis is down'))
    );

    const response = await api.inject({
      method: 'POST',
      url: '/v3/views/12345678901234/heartbeat',
      headers: { 'User-Agent': useragent },
      payload: { A: '2', B: 'pagehide' },
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(response.statusCode).toEqual(200);
    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('Redis is down')
    );
    expect(unhandled).not.toHaveBeenCalled();
    process.off('unhandledRejection', unhandled);
    loggerSpy.mockRestore();
  });
});
