import pg from 'pg';

// DATE dikembalikan sebagai string 'YYYY-MM-DD' (bukan objek Date) agar tidak bergeser zona waktu
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

export const query = (text, params) => pool.query(text, params);
