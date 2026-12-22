/**
 * Inicialización segura y NO destructiva para Amplify Gen 3.
 * Solo crea el registro único de configuración de empresa si no existe.
 * NO crea usuarios de prueba, NO borra datos, NO ejecuta en el deploy automáticamente.
 * Ejecutar manualmente en preview/production tras aplicar las migraciones:
 *   npx tsx apps/api/prisma/seed.ts
 */
import { getPrisma, closeDatabase } from '../src/lib/prisma';

async function main(): Promise<void> {
  const prisma = await getPrisma();
  await prisma.company.upsert({
    where: { id: 'main' },
    create: { id: 'main' },
    update: {},
  });
  console.log('Configuración de empresa inicializada (sin datos de prueba).');
}

main()
  .catch((error) => {
    console.error('No se pudo inicializar la configuración:', error instanceof Error ? error.message : 'error');
    process.exitCode = 1;
  })
  .finally(() => closeDatabase());
