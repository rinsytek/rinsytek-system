-- CreateEnum
CREATE TYPE "tipo_documento" AS ENUM ('COTIZACION', 'FACTURA');

-- CreateEnum
CREATE TYPE "estado_documento" AS ENUM ('BORRADOR', 'PENDIENTE', 'ENVIADA', 'APROBADA', 'FACTURADA', 'PAGADA', 'CANCELADA', 'VENCIDA');

-- CreateEnum
CREATE TYPE "estado_cliente" AS ENUM ('ACTIVO', 'PROSPECTO', 'NEGOCIACION', 'INACTIVO');

-- CreateEnum
CREATE TYPE "moneda" AS ENUM ('CLP', 'USD', 'EUR', 'UF');

-- CreateEnum
CREATE TYPE "rol" AS ENUM ('ADMIN', 'USER');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "foto" TEXT,
    "google_id" TEXT,
    "google_token_acceso" TEXT,
    "google_token_refresco" TEXT,
    "google_token_expiracion" TIMESTAMP(3),
    "rol" "rol" NOT NULL DEFAULT 'USER',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" TEXT NOT NULL,
    "razon_social" TEXT NOT NULL,
    "rut" TEXT NOT NULL,
    "giro" TEXT,
    "direccion_fiscal" TEXT,
    "contacto_principal" TEXT,
    "telefono" TEXT,
    "correo_facturacion" TEXT,
    "estado" "estado_cliente" NOT NULL DEFAULT 'ACTIVO',
    "carpeta_drive_id" TEXT,
    "creado_por" TEXT,
    "usuario_id" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cotizaciones" (
    "id" TEXT NOT NULL,
    "tipo" "tipo_documento" NOT NULL DEFAULT 'COTIZACION',
    "folio" TEXT NOT NULL,
    "estado" "estado_documento" NOT NULL DEFAULT 'BORRADOR',
    "fecha_emision" TIMESTAMP(3) NOT NULL,
    "valido_hasta" TIMESTAMP(3),
    "moneda" "moneda" NOT NULL DEFAULT 'CLP',
    "condiciones_pago" TEXT,
    "cliente_id" TEXT NOT NULL,
    "creado_por_id" TEXT,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "descuento_global" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "base_imponible" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "impuesto_total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notas" TEXT,
    "archivo_drive_id" TEXT,
    "drive_url" TEXT,
    "sincronizado_drive" BOOLEAN NOT NULL DEFAULT false,
    "carpeta_drive_id" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cotizaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detalles_cotizacion" (
    "id" TEXT NOT NULL,
    "cotizacion_id" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "detalle" TEXT,
    "cantidad" DECIMAL(12,4) NOT NULL DEFAULT 1,
    "unidad" TEXT NOT NULL DEFAULT 'hrs',
    "precio_unitario" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "porcentaje_descuento" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "porcentaje_impuesto" DECIMAL(6,2) NOT NULL DEFAULT 19,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "detalles_cotizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivos_drive" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "drive_id" TEXT NOT NULL,
    "url" TEXT,
    "tamano" INTEGER,
    "tipo_mime" TEXT,
    "carpeta_padre" TEXT,
    "cotizacion_id" TEXT,
    "cliente_id" TEXT,
    "sincronizado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archivos_drive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros_auditoria" (
    "id" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" TEXT,
    "usuario_id" TEXT,
    "metadatos" JSONB,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracion_empresa" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "razon_social" TEXT NOT NULL DEFAULT '',
    "nombre_comercial" TEXT NOT NULL DEFAULT '',
    "rut" TEXT NOT NULL DEFAULT '',
    "giro" TEXT NOT NULL DEFAULT '',
    "direccion" TEXT NOT NULL DEFAULT '',
    "comuna" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "correo" TEXT NOT NULL DEFAULT '',
    "actividad_economica" INTEGER NOT NULL DEFAULT 0,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dte_registros" (
    "id" TEXT NOT NULL,
    "cotizacion_id" TEXT NOT NULL,
    "tipo_dte" INTEGER NOT NULL DEFAULT 33,
    "folio" INTEGER,
    "track_id" INTEGER,
    "emisor_rut" TEXT NOT NULL,
    "receptor_rut" TEXT NOT NULL,
    "receptor_razon" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'EMITIDO',
    "estado_sii" TEXT,
    "codigo" TEXT,
    "xml_datos" JSONB,
    "monto_total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "emitido_por_id" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dte_registros_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_google_id_key" ON "usuarios"("google_id");

-- CreateIndex
CREATE UNIQUE INDEX "clientes_rut_key" ON "clientes"("rut");

-- CreateIndex
CREATE INDEX "clientes_rut_idx" ON "clientes"("rut");

-- CreateIndex
CREATE INDEX "clientes_estado_idx" ON "clientes"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "cotizaciones_folio_key" ON "cotizaciones"("folio");

-- CreateIndex
CREATE INDEX "cotizaciones_folio_idx" ON "cotizaciones"("folio");

-- CreateIndex
CREATE INDEX "cotizaciones_cliente_id_idx" ON "cotizaciones"("cliente_id");

-- CreateIndex
CREATE INDEX "cotizaciones_estado_idx" ON "cotizaciones"("estado");

-- CreateIndex
CREATE INDEX "detalles_cotizacion_cotizacion_id_idx" ON "detalles_cotizacion"("cotizacion_id");

-- CreateIndex
CREATE INDEX "archivos_drive_drive_id_idx" ON "archivos_drive"("drive_id");

-- CreateIndex
CREATE INDEX "registros_auditoria_entidad_entidad_id_idx" ON "registros_auditoria"("entidad", "entidad_id");

-- CreateIndex
CREATE UNIQUE INDEX "dte_registros_cotizacion_id_key" ON "dte_registros"("cotizacion_id");

-- CreateIndex
CREATE INDEX "dte_registros_emisor_rut_tipo_dte_folio_idx" ON "dte_registros"("emisor_rut", "tipo_dte", "folio");

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalles_cotizacion" ADD CONSTRAINT "detalles_cotizacion_cotizacion_id_fkey" FOREIGN KEY ("cotizacion_id") REFERENCES "cotizaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dte_registros" ADD CONSTRAINT "dte_registros_cotizacion_id_fkey" FOREIGN KEY ("cotizacion_id") REFERENCES "cotizaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;