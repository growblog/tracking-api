import { jest } from '@jest/globals';
import * as pushToQueue from '../../services/views/pushToQueue';
import * as getBlogForVisits from '../../services/blogs/getBlogForVisits';
import * as getBlogFilters from '../../services/blogs/getBlogFilters';
import * as getBlogHasClickTracking from '../../services/blogs/getBlogHasClickTracking';
import logger from '../../sources/logger';
import trackView from './trackView';

describe('core/views/trackView', () => {
  const getBlogForVisitsSpy = jest.spyOn(getBlogForVisits, 'default');
  const getBlogFiltersSpy = jest.spyOn(getBlogFilters, 'default');
  const getBlogHasClickTrackingSpy = jest.spyOn(
    getBlogHasClickTracking,
    'default'
  );
  const pushToQueueSpy = jest.spyOn(pushToQueue, 'default');

  test('should not track the view if missing blogId', async () => {
    try {
      await trackView('', '', '', '', '', '', '', {});
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('INVALID_BLOG_ID');
      expect(error.statusCode).toEqual(401);
    }
  });

  test('should not track the view if the useragent is a bot', async () => {
    try {
      await trackView('test', '/', '', '', '', 'Bot test', '', {});
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('USERAGENT_IS_BOT');
      expect(error.statusCode).toEqual(202);
    }
  });

  test('should not track the view if the blog is not found', async () => {
    getBlogForVisitsSpy.mockReturnValue(Promise.resolve(false));
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    try {
      await trackView('test', '/', '', '', '', useragent, '', {});
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('BLOG_NOT_FOUND');
      expect(error.statusCode).toEqual(404);
    }
  });

  test('should not track the view if it is a post preview', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    try {
      await trackView('test', '/p/whatever-123', '', '', '', useragent, '', {});
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('IS_PREVIEW');
      expect(error.statusCode).toEqual(202);
    }
  });

  test('should not track the view if the user IP is blocked', async () => {
    const requestIp = '12.34.56.78';
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([requestIp]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain: 'test.com' })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    try {
      await trackView(
        'test',
        '/',
        'http://test.com',
        '',
        '',
        useragent,
        requestIp,
        {}
      );
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('BLOCKED_IP');
      expect(error.statusCode).toEqual(202);
    }
  });

  test('should not track the view if the blog is inactive', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: false })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    try {
      await trackView('test', '/', '', '', '', useragent, '', {});
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('INACTIVE_BLOG');
      expect(error.statusCode).toEqual(400);
    }
  });

  test('should not track the view if it is a different domain', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain: 'test.com' })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    const requestIp = '12.34.56.78';
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    try {
      await trackView(
        'test',
        '/',
        'http://invalid.com',
        '',
        '',
        useragent,
        requestIp,
        {}
      );
      expect(true).toEqual(false);
    } catch (error: any) {
      expect(error.message).toBe('INVALID_REFERER');
      expect(error.statusCode).toEqual(400);
    }
  });

  test('should track the view and include click tracking', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain: 'test.com' })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(true));
    pushToQueueSpy.mockImplementation(() => Promise.resolve(true));
    const requestIp = '12.34.56.78';
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    const output = await trackView(
      'test',
      '/',
      'http://test.com',
      '',
      '',
      useragent,
      requestIp,
      {}
    );
    expect(output).toHaveProperty('id');
    expect(output).toHaveProperty('tc');
    expect(output.tc).toEqual(1);
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should track the view, from www subdomain', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain: 'test.com' })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(true));
    pushToQueueSpy.mockImplementation(() => Promise.resolve(true));
    const requestIp = '12.34.56.78';
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    const output = await trackView(
      'test',
      '/',
      'http://www.test.com',
      '',
      '',
      useragent,
      requestIp,
      {}
    );
    expect(output).toHaveProperty('id');
    expect(output).toHaveProperty('tc');
    expect(output.tc).toEqual(1);
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should track the view, without www subdomain', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain: 'www.test.com' })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(true));
    pushToQueueSpy.mockImplementation(() => Promise.resolve(true));
    const requestIp = '12.34.56.78';
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    const output = await trackView(
      'test',
      '/',
      'http://test.com',
      '',
      '',
      useragent,
      requestIp,
      {}
    );
    expect(output).toHaveProperty('id');
    expect(output).toHaveProperty('tc');
    expect(output.tc).toEqual(1);
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should track the view when the referer host matches exactly', async () => {
    const output = await trackWithReferer(
      'example.com',
      'https://example.com/posts/hello?utm=1'
    );
    expect(output).toHaveProperty('id');
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should track the view when the referer host is www and the query contains another domain', async () => {
    const output = await trackWithReferer(
      'example.com',
      'https://www.example.com/hello?next=https://example.com.evil.com'
    );
    expect(output).toHaveProperty('id');
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should track the view from a legitimate subdomain', async () => {
    const output = await trackWithReferer(
      'example.com',
      'https://blog.example.com/post'
    );
    expect(output).toHaveProperty('id');
  });

  test('should not track the view when the referer only prefixes the domain', async () => {
    await expectInvalidReferer('example.com', 'https://evilexample.com/');
  });

  test('should not track the view when the domain is a label of another host', async () => {
    await expectInvalidReferer('example.com', 'https://example.com.evil.com/');
  });

  test('should not track the view when the domain is only in the query string', async () => {
    await expectInvalidReferer(
      'example.com',
      'https://evil.com/?next=https://example.com'
    );
  });

  test('should not track the view when the domain is only userinfo on another host', async () => {
    await expectInvalidReferer('example.com', 'https://example.com@evil.com/');
  });

  test('should not track the apex when the blog domain is a subdomain', async () => {
    await expectInvalidReferer('blog.example.com', 'https://example.com/');
  });

  test('should track the view from the same ghost.io subdomain', async () => {
    const output = await trackWithReferer(
      'my-site.ghost.io',
      'https://my-site.ghost.io/welcome'
    );
    expect(output).toHaveProperty('id');
  });

  test('should not track from a different ghost.io subdomain', async () => {
    await expectInvalidReferer(
      'my-site.ghost.io',
      'https://preview.ghost.io/welcome'
    );
  });

  test('should not track a ghost.io blog from a referer that only mentions ghost.io in the query', async () => {
    await expectInvalidReferer(
      'my-site.ghost.io',
      'https://evil.com/?next=https://foo.ghost.io'
    );
  });

  test('should track the view from newDomain', async () => {
    const output = await trackWithReferer(
      'old.example.com',
      'https://new.example.com/post',
      { newDomain: 'new.example.com' }
    );
    expect(output).toHaveProperty('id');
    expect(pushToQueueSpy).toHaveBeenCalled();
  });

  test('should log the host of a rejected view, not its page', async () => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
    await expectInvalidReferer(
      'moved-example.com',
      'https://new-home.com/secret-page?token=1'
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /^INVALID_REFERER blog=.* domain=moved-example\.com from=new-home\.com$/
    );
    warn.mockRestore();
  });

  test('should not track when Referer and Origin are missing for a configured domain', async () => {
    await expect(trackWithReferer('example.com', '')).rejects.toMatchObject({
      message: 'INVALID_REFERER',
      statusCode: 400,
    });
    expect(pushToQueueSpy).not.toHaveBeenCalled();
  });

  test('should return 503 when the view queue is unavailable', async () => {
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain: 'example.com' })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    pushToQueueSpy.mockImplementation(() => {
      const error: any = new Error('QUEUE_UNAVAILABLE');
      error.statusCode = 503;
      return Promise.reject(error);
    });
    await expect(
      trackView(
        'test',
        '/',
        'https://example.com/',
        '',
        '',
        'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion',
        '12.34.56.78',
        {}
      )
    ).rejects.toMatchObject({
      message: 'QUEUE_UNAVAILABLE',
      statusCode: 503,
    });
  });

  test('should track the view when Referer is missing but Origin matches', async () => {
    const output = await trackWithReferer('example.com', '', {}, 'https://example.com');
    expect(output).toHaveProperty('id');
  });

  test('should not track when Referer is missing and Origin is foreign', async () => {
    await expect(
      trackWithReferer('example.com', '', {}, 'https://evil.com')
    ).rejects.toMatchObject({
      message: 'INVALID_REFERER',
      statusCode: 400,
    });
    expect(pushToQueueSpy).not.toHaveBeenCalled();
  });

  async function trackWithReferer(
    domain: string,
    referer: string,
    blog: Record<string, unknown> = {},
    origin: string = ''
  ) {
    pushToQueueSpy.mockClear();
    getBlogFiltersSpy.mockReturnValue(Promise.resolve([]));
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ enableClient: true, domain, ...blog })
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    pushToQueueSpy.mockImplementation(() => Promise.resolve(true));
    return trackView(
      'test',
      '/',
      referer,
      '',
      '',
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion',
      '12.34.56.78',
      {},
      origin
    );
  }

  async function expectInvalidReferer(domain: string, referer: string) {
    await expect(trackWithReferer(domain, referer)).rejects.toMatchObject({
      message: 'INVALID_REFERER',
      statusCode: 400,
    });
    expect(pushToQueueSpy).not.toHaveBeenCalled();
  }

  test('applies IP filters by blogs.id when called with a trackingId', async () => {
    const requestIp = '12.34.56.78';
    getBlogForVisitsSpy.mockReturnValue(
      Promise.resolve({ id: 'blog-id', enableClient: true, domain: 'test.com' })
    );
    getBlogFiltersSpy.mockImplementation((id: string) =>
      Promise.resolve(id === 'blog-id' ? [requestIp] : [])
    );
    getBlogHasClickTrackingSpy.mockReturnValue(Promise.resolve(false));
    pushToQueueSpy.mockClear();
    const useragent =
      'Mozilla/5.0 (platform; rv:geckoversion) Gecko/geckotrail Firefox/firefoxversion';
    await expect(
      trackView(
        'tracking-id',
        '/',
        'http://test.com',
        '',
        '',
        useragent,
        requestIp,
        {}
      )
    ).rejects.toMatchObject({ message: 'BLOCKED_IP', statusCode: 202 });
    expect(getBlogFiltersSpy).toHaveBeenCalledWith(
      'blog-id',
      expect.objectContaining({ id: 'blog-id' })
    );
    expect(pushToQueueSpy).not.toHaveBeenCalled();
  });
});
