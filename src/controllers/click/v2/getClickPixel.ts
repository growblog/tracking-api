import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import trackClick from '../../../core/clicks/trackClick';

export default function (fastify: FastifyInstance) {
  fastify.route({
    method: 'GET',
    url: '/v2/clicks/:blogId',
    handler: async function (
      req: FastifyRequest,
      res: FastifyReply
    ): Promise<number> {
      const urlParams = req.params as any;
      const queryParams = req.query as any;
      const { blogId } = urlParams;
      const { l: target, t: title, a: text, i: image } = queryParams;
      const origin = headerValue(req.headers['referer']);
      const requestOrigin = headerValue(req.headers['origin']);
      const useragent = headerValue(req.headers['user-agent']);
      const ip = req.ip;
      const isValid =
        blogId &&
        (origin || requestOrigin) &&
        // An image outside a link has no target.
        (target || image) &&
        (title || text || image) &&
        useragent &&
        ip;
      if (isValid) {
        try {
          await trackClick(
            blogId,
            origin,
            target,
            title,
            text,
            image,
            useragent,
            ip,
            requestOrigin
          );
        } catch (error: any) {
          if (error?.statusCode === 503) {
            return res.code(503).send();
          }
          throw error;
        }
      }
      return res.code(200).send();
    },
  });
}

function headerValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] || '';
  }
  return value || '';
}
