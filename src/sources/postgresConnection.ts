import type { Knex } from 'knex';
import rdsCa from './rdsCa';

const SSL_PARAMS = ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert'];
const SSL_OFF = ['false', '0', 'disable'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/**
 * knex connection for a postgres URL. When the URL asks for SSL, the server
 * certificate is verified against the RDS CAs. The ssl params have to leave the
 * URL: pg lets them override the `ssl` object. Local URLs are untouched: no RDS
 * certificate names localhost.
 */
export default function getPostgresConnection(
  connectionString: string | undefined
): string | Knex.PgConnectionConfig | undefined {
  if (!connectionString) {
    return connectionString;
  }
  const url = new URL(connectionString);
  if (LOCAL_HOSTS.includes(url.hostname) || !asksForSsl(url.searchParams)) {
    return connectionString;
  }
  SSL_PARAMS.forEach((param) => url.searchParams.delete(param));
  return {
    connectionString: url.toString(),
    ssl: { ca: rdsCa, rejectUnauthorized: true },
  };
}

function asksForSsl(params: URLSearchParams): boolean {
  const value = params.get('sslmode') ?? params.get('ssl');
  return value !== null && !SSL_OFF.includes(value);
}
