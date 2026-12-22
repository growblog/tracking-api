import { X509Certificate } from 'node:crypto';
import knex from 'knex';
import { Client } from 'pg';
import getPostgresConnection from './postgresConnection';
import rdsCa from './rdsCa';

const base = 'postgres://user:p%40ss%2Fword@db.example:5432/blog';

/** What pg ends up using, after knex has gone through the connection. */
function resolve(url: string): any {
  const db = knex({
    client: 'postgres',
    connection: getPostgresConnection(url),
  });
  const client: any = new Client(db.client.connectionSettings);
  return client.connectionParameters;
}

describe('getPostgresConnection', () => {
  test.each([
    'ssl=true',
    'ssl=1',
    'sslmode=require',
    'sslmode=no-verify',
    'ssl=true&sslmode=no-verify',
  ])('verifies the certificate with ?%s', (params) => {
    expect(resolve(`${base}?${params}`).ssl).toEqual({
      ca: rdsCa,
      rejectUnauthorized: true,
    });
  });

  test('keeps the credentials, the host and the other params', () => {
    expect(resolve(`${base}?ssl=true&application_name=api`)).toMatchObject({
      user: 'user',
      password: 'p@ss/word',
      host: 'db.example',
      port: 5432,
      database: 'blog',
      application_name: 'api',
    });
  });

  test.each([
    base,
    `${base}?ssl=false`,
    `${base}?sslmode=disable`,
    'postgres://user:pass@localhost:5432/blog?ssl=true',
    'postgres://user:pass@127.0.0.1:5432/blog?ssl=true',
  ])('leaves %s as it is', (url) => {
    expect(getPostgresConnection(url)).toBe(url);
  });

  test('accepts a missing URL', () => {
    expect(getPostgresConnection(undefined)).toBeUndefined();
  });
});

test('the bundle has the RDS root CA', () => {
  const certs = rdsCa
    .match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g)!
    .map((pem) => new X509Certificate(pem));

  expect(certs.every((cert) => cert.ca)).toBe(true);
  expect(certs.map((cert) => cert.subject).join('\n')).toContain(
    'Amazon RDS eu-west-1 Root CA RSA2048 G1'
  );
});
