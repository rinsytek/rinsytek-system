-- Migración plana para Amplify Gen 3 (2026-12-22).
-- No destructiva: solo crea tablas/índices nuevos y añade una columna.
-- Las columnas antiguas google_token_* de "usuarios" quedan sin uso y NULL:
-- el código A2 nunca escribe ni lee tokens de Google desde esa tabla.
-- Orden: se aplica después de 20260910143000_schema_espanol.sql.

CREATE TABLE IF NOT EXISTS "tokens_drive" (
    "usuario_id" TEXT NOT NULL,
    "token_acceso_cifrado" TEXT NOT NULL,
    "token_refresco_cifrado" TEXT,
    "expira_en" TIMESTAMP(3),
    "actualizado_en" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tokens_drive_pkey" PRIMARY KEY ("usuario_id"),
    CONSTRAINT "tokens_drive_usuario_id_fkey" FOREIGN KEY ("usuario_id")
        REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "archivos_drive" ADD COLUMN IF NOT EXISTS "propietario_id" TEXT;

CREATE INDEX IF NOT EXISTS "archivos_drive_propietario_id_idx" ON "archivos_drive"("propietario_id");

CREATE TABLE IF NOT EXISTS "tareas_asincronas" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'PENDING',
    "usuario_id" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "resultado" JSONB,
    "error" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,
    "expira_en" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tareas_asincronas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tareas_asincronas_usuario_id_fkey" FOREIGN KEY ("usuario_id")
        REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "tareas_asincronas_usuario_estado_idx" ON "tareas_asincronas"("usuario_id", "estado");

CREATE INDEX IF NOT EXISTS "clientes_usuario_id_idx" ON "clientes"("usuario_id");
CREATE INDEX IF NOT EXISTS "cotizaciones_creado_por_id_idx" ON "cotizaciones"("creado_por_id");
