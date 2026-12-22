import knex from 'knex';
import getPostgresConnection from './postgresConnection';

const connection = getPostgresConnection(process.env.SQLDB_URL);
const config = {
  client: 'postgres',
  connection,
};

const client = knex(config);
export default client;
