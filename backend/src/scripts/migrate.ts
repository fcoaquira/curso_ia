import fs from 'node:fs';
import path from 'node:path';
import { pool } from '../config/db';

async function runMigration() {
  const sqlPath = path.resolve(__dirname, '../../../db/005_pagos_y_expiracion.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  await pool.query(sql);
  console.log('Migración 005_pagos_y_expiracion.sql aplicada correctamente.');
}

runMigration()
  .catch((err) => {
    console.error('Error aplicando migración 005:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
