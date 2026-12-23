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

  test.each([
    ['an image outside a link', 'i=https://test.com/a.png', true],
    ['a text outside a link', 'a=test', false],
    ['a link without text or image', 'l=https://test.com/a', false],
  ])('a click on %s', async (_name, query, isTracked) => {
    pushToQueueSpy.mockClear();
    const response = await api.inject({
      method: 'GET',
      url: `/v2/clicks/test?${query}`,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion',
        Referer: 'https://test.com/post',
      },
    });
    expect(response.statusCode).toEqual(200);
    expect(pushToQueueSpy).toHaveBeenCalledTimes(isTracked ? 1 : 0);
    if (isTracked) {
      expect(pushToQueueSpy.mock.calls[0][0]).toMatchObject({
        target: undefined,
        image: 'https://test.com/a.png',
      });
    }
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

  test('applies IP filters by blogs.id when called with a trackingId', async () => {
    const requestIp = '12.34.56.78';
    getBlogForVisitsSpy.mockResolvedValue({
      id: 'blog-id',
      enableClient: true,
      domain: 'test.com',
    });
    getBlogHasClickTrackingSpy.mockResolvedValue(true);
    getBlogFiltersSpy.mockImplementation((id: string) =>
      Promise.resolve(id === 'blog-id' ? [requestIp] : [])
    );
    pushToQueueSpy.mockClear();
    const response = await api.inject({
      method: 'GET',
      url: '/v2/clicks/tracking-id?l=https://test.com/a&a=test',
      remoteAddress: requestIp,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion',
        Referer: 'https://test.com/post',
      },
    });
    expect(response.statusCode).toEqual(200);
    expect(getBlogFiltersSpy).toHaveBeenCalledWith(
      'blog-id',
      expect.objectContaining({ id: 'blog-id' })
    );
    expect(pushToQueueSpy).not.toHaveBeenCalled();
  });
});
