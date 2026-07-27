const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'careconnect_db',
  port: process.env.DB_PORT || 5432,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test connection
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ PostgreSQL connection error:', err.stack);
  } else {
    console.log('✅ Connected to PostgreSQL database');
    release();
  }
});

// Helper to execute queries
const query = (text, params) => pool.query(text, params);

// Helper to call stored procedures
const callProc = (procName, params) => {
  const placeholders = params.map((_, i) => `$${i + 1}`).join(', ');
  const queryText = `SELECT * FROM ${procName}(${placeholders})`;
  return pool.query(queryText, params);
};

module.exports = {
  pool,
  query,
  callProc,
};