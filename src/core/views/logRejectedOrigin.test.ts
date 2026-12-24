import { jest } from '@jest/globals';
import logger from '../../sources/logger';
import logRejectedOrigin from './logRejectedOrigin';

const HOUR = 60 * 60 * 1000;

describe('core/views/logRejectedOrigin', () => {
  let warn: any;

  beforeEach(() => {
    warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
  });

  afterEach(() => {
    warn.mockRestore();
  });

  test('logs the host without the page or its query', () => {
    logRejectedOrigin('b1', 'old.com', 'https://new.com/post?email=a@b.c', 0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      'INVALID_REFERER blog=b1 domain=old.com from=new.com'
    );
  });

  test('logs a blog and host once an hour', () => {
    expect(logRejectedOrigin('b2', 'a.com', 'https://x.com/', 0)).toBe(true);
    expect(logRejectedOrigin('b2', 'a.com', 'https://x.com/2', HOUR - 1)).toBe(
      false
    );
    expect(logRejectedOrigin('b2', 'a.com', 'https://y.com/', 1)).toBe(true);
    expect(logRejectedOrigin('b3', 'a.com', 'https://x.com/', 1)).toBe(true);
    expect(logRejectedOrigin('b2', 'a.com', 'https://x.com/', HOUR)).toBe(true);
    expect(warn).toHaveBeenCalledTimes(4);
  });

  test('a missing or broken origin is still one readable line', () => {
    logRejectedOrigin('b4', null, '', 0);
    logRejectedOrigin('b4', 'a.com', 'http://%%%\nfake line', 0);
    logRejectedOrigin('b4', 'a.com', 'x.com:8080', 0);
    expect(warn.mock.calls.map((c: any[]) => c[0])).toEqual([
      'INVALID_REFERER blog=b4 domain=none from=none',
      'INVALID_REFERER blog=b4 domain=a.com from=invalid',
      'INVALID_REFERER blog=b4 domain=a.com from=x.com',
    ]);
  });
});
