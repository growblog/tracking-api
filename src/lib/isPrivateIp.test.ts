import isPrivateIp from './isPrivateIp';

describe('isPrivateIp', () => {
  test('detects private ranges', () => {
    expect(isPrivateIp('10.0.0.1')).toBe(true);
    expect(isPrivateIp('192.168.1.10')).toBe(true);
    expect(isPrivateIp('::ffff:10.0.0.1')).toBe(true);
  });

  test('public addresses are not private', () => {
    expect(isPrivateIp('8.8.8.8')).toBe(false);
  });

  test('never throws on bad input', () => {
    expect(isPrivateIp('')).toBe(false);
    expect(isPrivateIp(undefined)).toBe(false);
    expect(isPrivateIp('not-an-ip')).toBe(false);
    expect(isPrivateIp('1.2.3.4, 5.6.7.8')).toBe(false);
  });
});
