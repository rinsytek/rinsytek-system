// Valida las migraciones SQL planas de Amplify Gen 3 en migrations/.
// NO conecta a AWS, NO lee .env, NO modifica archivos.
// Formato exigido: migrations/<14-digitos>_<nombre>.sql, en orden lexicográfico.
// Uso: node scripts/amplify-export-migrations.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const migrationsDir = path.join(root, 'migrations');

if (!existsSync(migrationsDir)) {
  throw new Error(`No existe ${migrationsDir}. Ejecuta este script desde la raíz del monorepo.`);
}

const files = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort();

if (files.length === 0) {
  throw new Error('No se encontraron migraciones SQL en migrations/.');
}

const forbidden = /\b(DROP\s+(TABLE|SCHEMA|COLUMN|INDEX)|TRUNCATE|DELETE\s+FROM)\b/i;

for (const name of files) {
  if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(name)) {
    throw new Error(`Nombre inválido: ${name}. Debe ser <14-digitos>_<nombre>.sql`);
  }
  const sql = readFileSync(path.join(migrationsDir, name), 'utf8');
  if (forbidden.test(sql)) {
    throw new Error(`Migración ${name} contiene sentencias destructivas; revisa antes de subir.`);
  }
  console.log(`ok: ${name} (${sql.split('\n').length} líneas)`);
}

console.log(`Total: ${files.length} migraciones válidas en orden.`);
