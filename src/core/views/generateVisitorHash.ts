import crypto from 'crypto';
import getDailySalt from './getDailySalt';

/**
 * Generates a unique visitor hash based on blogId, IP, useragent, and current date (YYYYMMDD)
 * The hash changes every 24 hours for the same visitor, which is intentional for daily unique visitor tracking
 *
 * The daily salt is what keeps the IP private: without it, anyone holding the hash
 * could try every IP until one matches. When the salt is not available there is no
 * hash: the visit is counted, but not as a unique visitor.
 *
 * @param blogId - The blog identifier
 * @param ip - The visitor's IP address
 * @param useragent - The visitor's user agent string
 * @param date - Optional date string in YYYYMMDD format. If not provided, uses current UTC date
 * @returns HMAC-SHA-256 in hexadecimal format, or undefined without a salt
 */
export default async function generateVisitorHash(
  blogId: string,
  ip: string,
  useragent: string,
  date: string = getCurrentDateYYYYMMDD()
): Promise<string | undefined> {
  const salt = await getDailySalt(date);
  if (!salt) {
    return undefined;
  }
  return crypto
    .createHmac('sha256', salt)
    .update(`${blogId}|${ip}|${useragent}|${date}`)
    .digest('hex');
}

/**
 * Gets current UTC date in YYYYMMDD format
 */
function getCurrentDateYYYYMMDD(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}
