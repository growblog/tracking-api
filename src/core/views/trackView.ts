import { v4 as uuidv4 } from 'uuid';
import turboGeoip from 'turbo-geoip-country';
import isPrivateIp from '../../lib/isPrivateIp';
import pushToQueue from '../../services/views/pushToQueue';
import isBot from '../../services/views/isBot';
import getBlogFilters from '../../services/blogs/getBlogFilters';
import getBlogForVisits from '../../services/blogs/getBlogForVisits';
import getBlogHasClickTracking from '../../services/blogs/getBlogHasClickTracking';
import getSlug from './getSlug';
import isPreview from './isPreview';
import generateVisitorHash from './generateVisitorHash';
import isAllowedReferer from './isAllowedReferer';
import logRejectedOrigin from './logRejectedOrigin';

export default async function trackView(
  blogId: string,
  path: string,
  requestReferer: string,
  viewReferer: string,
  lang: string,
  useragent: string,
  userIp: string,
  body: any,
  requestOrigin: string = ''
): Promise<any> {
  if (!blogId) {
    const error: any = new Error('INVALID_BLOG_ID');
    error.statusCode = 401;
    error.description = 'Invalid Blog Id';
    throw error;
  }
  const isUseragentBot = useragent && isBot(useragent);
  if (isUseragentBot) {
    const error: any = new Error('USERAGENT_IS_BOT');
    error.statusCode = 202;
    throw error;
  }
  const [blog, blogHasClickTracking] = await Promise.all([
    getBlogForVisits(blogId),
    getBlogHasClickTracking(blogId),
  ]);
  if (!blog) {
    const error: any = new Error('BLOG_NOT_FOUND');
    error.statusCode = 404;
    error.description = `Blog Id = ${blogId} not found, please check your tracking code`;
    throw error;
  }
  const ipFilters = await getBlogFilters(blog.id, blog);
  const slug = getSlug(blog, path, true, true);
  if (isPreview(slug)) {
    const error: any = new Error('IS_PREVIEW');
    error.statusCode = 202;
    throw error;
  }
  const enabled = blog && blog.enableClient !== false;
  if (!enabled) {
    const error: any = new Error('INACTIVE_BLOG');
    error.statusCode = 400;
    error.description = 'Please reactivate your blog on Growblog.io';
    throw error;
  }
  if (
    !isAllowedReferer(
      blog.domain,
      blog.newDomain,
      requestReferer,
      requestOrigin
    )
  ) {
    logRejectedOrigin(blog.id, blog.domain, requestReferer || requestOrigin);
    const error: any = new Error('INVALID_REFERER');
    error.statusCode = 400;
    error.description = `Not allowed to track from ${requestReferer || requestOrigin || 'unknown origin'}`;
    throw error;
  }
  const isPrivateIP = isPrivateIp(userIp);
  const blockIP = !isPrivateIP && ipFilters.includes(userIp);
  if (blockIP) {
    const error: any = new Error('BLOCKED_IP');
    error.statusCode = 202;
    throw error;
  }

  const viewId = uuidv4();
  const country = turboGeoip.getCountry(userIp);
  const url = path || requestReferer;
  const visitorHash = await generateVisitorHash(blogId, userIp, useragent || '');
  const queueParams = {
    blogId,
    viewId,
    referer: viewReferer,
    url,
    country,
    useragent,
    lang,
    body,
    visitorHash,
  };
  await pushToQueue(queueParams);
  return {
    id: viewId,
    tc: blogHasClickTracking ? 1 : 0,
  };
}
