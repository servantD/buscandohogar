import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SCHEMA_PATH = path.join(ROOT_DIR, 'supabase', 'migrations', '001_schema.sql');
const SEED_PATH = path.join(ROOT_DIR, 'supabase', 'seed.sql');
async function resolvePgDataDir() {
  if (process.env.PGLITE_DATA_DIR?.trim()) {
    const custom = process.env.PGLITE_DATA_DIR.trim();
    await fs.mkdir(custom, { recursive: true });
    return custom;
  }
  const preferred = path.join(os.homedir(), '.buscandohogar', 'pgdata');
  try {
    await fs.mkdir(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(ROOT_DIR, 'database', 'pgdata');
    await fs.mkdir(fallback, { recursive: true });
    return fallback;
  }
}

let adapter = null;
let initPromise = null;

async function ensureSeeded(execFn, queryFn) {
  const schemaSql = await fs.readFile(SCHEMA_PATH, 'utf8');
  await execFn(schemaSql);

  const { rows } = await queryFn('SELECT COUNT(*)::int AS total FROM campuses');
  if (rows[0]?.total === 0) {
    const seedSql = await fs.readFile(SEED_PATH, 'utf8');
    await execFn(seedSql);
  } else {
    const pmCount = await queryFn('SELECT COUNT(*)::int AS total FROM payment_methods');
    if (pmCount.rows[0]?.total === 0) {
      await queryFn(`
        INSERT INTO payment_methods (user_id, method_type, label, brand, last4, holder_name, exp_month, exp_year, bank_name, is_default)
        SELECT id, 'card', 'Visa Estudiante', 'Visa', '4242', full_name, 11, 2028, 'BBVA', TRUE
        FROM users WHERE email = 'ga.ortizt233@prueba.com'
      `);
      await queryFn(`
        INSERT INTO payment_methods (user_id, method_type, label, brand, last4, holder_name, exp_month, exp_year, bank_name, is_default)
        SELECT id, 'SPEI', 'Cuenta BBVA Débito', 'BBVA', '8910', full_name, NULL, NULL, 'BBVA', FALSE
        FROM users WHERE email = 'ga.ortizt233@prueba.com'
      `);
    }
  }
}

async function createAdapter() {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
    });

    await ensureSeeded(
      (sql) => pool.query(sql),
      (sql, params) => pool.query(sql, params)
    );

    return {
      engine: 'postgres',
      target: databaseUrl.replace(/:[^:@/]+@/, ':***@'),
      query: (sql, params = []) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      withTransaction: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn((sql, params = []) => client.query(sql, params));
          await client.query('COMMIT');
          return result;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      },
    };
  }

  const dataDir = await resolvePgDataDir();
  const pglite = new PGlite(dataDir);
  await pglite.waitReady;

  const closeGracefully = async () => {
    try {
      await pglite.close();
    } catch {
      // ignore close errors on exit
    }
    process.exit(0);
  };
  process.once('SIGINT', closeGracefully);
  process.once('SIGTERM', closeGracefully);

  await ensureSeeded(
    (sql) => pglite.exec(sql),
    (sql, params) => pglite.query(sql, params)
  );

  return {
    engine: 'pglite',
    target: dataDir,
    query: (sql, params = []) => pglite.query(sql, params),
    exec: (sql) => pglite.exec(sql),
    withTransaction: (fn) =>
      pglite.transaction((tx) => fn((sql, params = []) => tx.query(sql, params))),
  };
}

export async function initDatabase() {
  if (adapter) return adapter;
  if (!initPromise) {
    initPromise = createAdapter().then((created) => {
      adapter = created;
      return adapter;
    });
  }
  return initPromise;
}

export async function query(sql, params = []) {
  const db = await initDatabase();
  return db.query(sql, params);
}

export async function withTransaction(fn) {
  const db = await initDatabase();
  return db.withTransaction(fn);
}

export async function getDbInfo() {
  const db = await initDatabase();
  return { engine: db.engine, target: db.target };
}
