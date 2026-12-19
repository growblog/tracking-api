import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import trackNoscript from '../../../core/views/trackNoscript';

// 1x1 transparent GIF: an empty body shows as a broken image with its alt text.
const TRANSPARENT_GIF = Buffer.from(
  'R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==',
  'base64'
);

export default function (fastify: FastifyInstance) {
  fastify.route({
    method: 'GET',
    url: '/noscript/:id/pixel.gif',
    handler: async function (
      req: FastifyRequest,
      res: FastifyReply
    ): Promise<FastifyReply> {
      const params: { [index: string]: any } = req.params as object;
      const blogId = params?.id;
      const path = req.headers['referer'];
      const useragent = req.headers['user-agent'];
      const lang = req.headers['accept-language'];
      const userIp = req.ip;
      await trackNoscript(blogId, path, useragent, lang, userIp);
      // no-store: every page view has to reach the API to be counted.
      return res
        .code(200)
        .header('Cache-Control', 'no-store')
        .type('image/gif')
        .send(TRANSPARENT_GIF);
    },
  });
}
