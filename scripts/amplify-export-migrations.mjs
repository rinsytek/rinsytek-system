// Copia las migraciones de Prisma (apps/api/prisma/migrations/<carpeta>/migration.sql)
// al formato que exige el Amplify nuevo: migrations/<14-digitos>_<nombre>.sql.
// No conecta a AWS, no lee .env y NUNCA sobrescribe un archivo existente distinto.
// Uso: node scripts/amplify-export-migrations.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const prismaMigrationsDir = path.join(root, 'apps', 'api', 'prisma', 'migrations');
const amplifyMigrationsDir = path.join(root, 'migrations');

if (!existsSync(prismaMigrationsDir)) {
  throw new Error(`No existe ${prismaMigrationsDir}. Ejecuta este script desde la raíz del monorepo.`);
}

mkdirSync(amplifyMigrationsDir, { recursive: true });

const folders = readdirSync(prismaMigrationsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^\d{14}_/.test(entry.name))
  .map((entry) => entry.name)
  .sort();

if (folders.length === 0) {
  throw new Error('No se encontraron carpetas de migración con formato <14 dígitos>_<nombre>.');
}

for (const folder of folders) {
  const source = path.join(prismaMigrationsDir, folder, 'migration.sql');
  const target = path.join(amplifyMigrationsDir, `${folder}.sql`);

  if (!existsSync(source)) {
    throw new Error(`Falta migration.sql en ${folder}.`);
  }

  if (existsSync(target)) {
    const iguales = readFileSync(target, 'utf8') === readFileSync(source, 'utf8');
    if (!iguales) {
      throw new Error(`No se sobrescribe ${path.relative(root, target)}: el contenido difiere. Revisa antes de continuar.`);
    }
    console.log(`sin cambios: ${path.relative(root, target)}`);
    continue;
  }

  copyFileSync(source, target);
  console.log(`creado: ${path.relative(root, target)}`);
}
