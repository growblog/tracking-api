import { jest } from '@jest/globals';
import build from '../../../api';
import * as pushToQueue from '../../../services/clicks/pushToQueue';
import * as getBlogForVisits from '../../../services/blogs/getBlogForVisits';
import * as getBlogFilters from '../../../services/blogs/getBlogFilters';
import * as getBlogHasClickTracking from '../../../services/blogs/getBlogHasClickTracking';

let api;
beforeAll(async () => {
  api = await build();
  await api.ready();
});

afterAll(() => api?.close());

describe('GET /v2/clicks/{blogId}', () => {
  const getBlogForVisitsSpy = jest.spyOn(getBlogForVisits, 'default');
  const getBlogFiltersSpy = jest.spyOn(getBlogFilters, 'default');
  const getBlogHasClickTrackingSpy = jest.spyOn(
    getBlogHasClickTracking,
    'default'
  );
  const pushToQueueSpy = jest.spyOn(pushToQueue, 'default');

  test('should track the click', async () => {
    getBlogForVisitsSpy.mockResolvedValue({
      enableClient: true,
      domain: 'test.com',
    });
    getBlogHasClickTrackingSpy.mockResolvedValue(true);
    getBlogFiltersSpy.mockResolvedValue([]);
    pushToQueueSpy.mockResolvedValue(true);
    const response = await api.inject({
      method: 'GET',
      url: '/v2/clicks/test?l=https://test.com/a&a=test',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion',
        Referer: 'https://test.com/post',
      },
    });
    expect(response.statusCode).toEqual(200);
    expect(response.body).toEqual('');
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should not track the click when params are missing', async () => {
    pushToQueueSpy.mockClear();
    const response = await api.inject({
      method: 'GET',
      url: '/v2/clicks/test',
    });
    expect(response.statusCode).toEqual(200);
    expect(response.body).toEqual('');
    expect(pushToQueueSpy).not.toHaveBeenCalled();
  });
});