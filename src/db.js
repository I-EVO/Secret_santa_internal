const SCHEMA = `
CREATE TABLE IF NOT EXISTS santa_people (
  id          SERIAL PRIMARY KEY,
  token       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  dept        TEXT NOT NULL,
  pin_hash    TEXT NOT NULL,
  pin_is_code BOOLEAN NOT NULL DEFAULT FALSE,
  wishes      JSONB NOT NULL DEFAULT '[]',
  idea        TEXT NOT NULL DEFAULT '',
  gives_to    INTEGER UNIQUE REFERENCES santa_people(id),
  rematched   BOOLEAN NOT NULL DEFAULT FALSE,
  opened_at   TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS santa_people_name ON santa_people (lower(name));
CREATE TABLE IF NOT EXISTS santa_state (
  id       INTEGER PRIMARY KEY CHECK (id = 1),
  drawn_at TIMESTAMPTZ
);
INSERT INTO santa_state (id) VALUES (1) ON CONFLICT DO NOTHING;
`;

// Both drivers expose: query(text, params) => rows, and tx(fn) where fn gets a query function.
export async function openDb(url = process.env.DATABASE_URL) {
  if (url) {
    const { default: pg } = await import('pg');
    const external = /\.render\.com(:|\/)/.test(url);
    const pool = new pg.Pool({
      connectionString: url,
      max: 5,
      ssl: external ? { rejectUnauthorized: false } : undefined,
    });
    pool.on('error', (err) => console.error('Database connection dropped:', err.message));
    await pool.query(SCHEMA);
    return {
      query: async (text, params) => (await pool.query(text, params)).rows,
      tx: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const out = await fn(async (t, p) => (await client.query(t, p)).rows);
          await client.query('COMMIT');
          return out;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL is not set. Connect a Render Postgres database to this service.');
  }
  // Local development: an embedded Postgres saved in ./local-data, so nothing needs installing.
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = new PGlite(process.env.LOCAL_DB || './local-data');
  await lite.exec(SCHEMA);
  return {
    query: async (text, params) => (await lite.query(text, params)).rows,
    tx: (fn) => lite.transaction((t) => fn(async (text, p) => (await t.query(text, p)).rows)),
    close: () => lite.close(),
  };
}
