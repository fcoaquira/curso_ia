import { Pool, PoolClient, QueryResult, QueryResultRow, types } from 'pg';
import { env } from './env';

// Convertir tipos numeric/decimal (OID 1700) y los dominios basados en numeric a number JS
types.setTypeParser(1700, (value: string) => parseFloat(value));

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

/**
 * Ejecuta una función dentro de una transacción PostgreSQL garantizando COMMIT o ROLLBACK.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
