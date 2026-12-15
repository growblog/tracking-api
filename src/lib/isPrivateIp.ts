import libIP from 'ipaddr.js';

/**
 * True only for a valid private address. An empty or malformed IP used to make
 * ipaddr.parse throw and turn the tracking request into a 500.
 */
export default function isPrivateIp(ip: string | undefined | null): boolean {
  if (!ip || !libIP.isValid(ip)) return false;
  const parsed = libIP.process(ip);
  return parsed.range() === 'private';
}
