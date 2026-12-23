import isPrivateIp from '../../lib/isPrivateIp';
import turboGeoip from 'turbo-geoip-country';
import pushToQueue from '../../services/clicks/pushToQueue';
import getBlogFilters from '../../services/blogs/getBlogFilters';
import getBlogForVisits from '../../services/blogs/getBlogForVisits';
import getBlogHasClickTracking from '../../services/blogs/getBlogHasClickTracking';
import isAllowedReferer from '../views/isAllowedReferer';
import logger from '../../sources/logger';
import formatError from '../../lib/formatError';

export default async function trackClick(
  blogId: string,
  origin: string,
  target: string | undefined,
  title: string,
  text: string,
  image: string,
  useragent: string,
  ip: string,
  requestOrigin: string = ''
): Promise<any> {
  try {
    const [blog, hasClickTracking] = await Promise.all([
      getBlogForVisits(blogId),
      getBlogHasClickTracking(blogId),
    ]);
    if (!blog || blog.enableClient === false) {
      return false;
    }
    if (!hasClickTracking) {
      return false;
    }
    if (
      !isAllowedReferer(
        blog.domain,
        blog.newDomain,
        origin,
        requestOrigin
      )
    ) {
      return false;
    }
    const ipFilters = await getBlogFilters(blog.id, blog);
    const isPrivateIP =
      isPrivateIp(ip);
    if (!isPrivateIP && ip && ipFilters.includes(ip)) {
      return false;
    }
    const country = ip ? turboGeoip.getCountry(ip) : null;
    const params = {
      blogId,
      origin,
      target,
      title,
      text,
      image,
      useragent,
      country,
    };
    return await pushToQueue(params);
  } catch (error: any) {
    logger.error(
      `trackClick(${blogId}, ${origin}, ${target}) ${formatError(error)}`
    );
    throw error;
  }
}