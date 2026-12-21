# Rinsytek System

Plataforma profesional de generación de cotizaciones y facturas con integración a Google Drive.

## Estructura del Proyecto

```
generador_cotizaciones_google_drive/
├── apps/
│   ├── web/                          # Frontend React + Vite + TypeScript + Tailwind
│   └── api/                          # Backend Node.js + Express + TypeScript + Prisma
├── packages/
│   └── shared/                       # Tipos y validaciones compartidas
└── ...
```

## Tecnologías

### Frontend (`apps/web`)
- React 18 + Vite 5
- TypeScript (strict)
- Tailwind CSS 3
- React Router 6
- React Query (server state)
- Zustand (UI state)
- Material Symbols (iconos)

### Backend (`apps/api`)
- Node.js + Express 4
- TypeScript (strict)
- Prisma ORM (PostgreSQL)
- Google OAuth 2.0 + JWT
- Google Drive API (subida de archivos)
- PDF generation (PDFKit)

## Requisitos

- Node.js >= 20
- PostgreSQL >= 14
- Cuenta de Google Cloud con Drive API habilitada

## Configuración Inicial

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   - Copiar `apps/api/.env.example` a `apps/api/.env` y llenar los valores
   - Copiar `apps/web/.env.example` a `apps/web/.env` y llenar los valores

3. **Configurar base de datos:**
   ```bash
   npm run generate
   npm run migrate
   npm run seed
   ```

4. **Crear proyecto en Google Cloud Console:**
   - Habilitar Google Drive API
   - Crear credenciales OAuth 2.0
   - Configurar URIs de redirección
   - Configurar scopes: `https://www.googleapis.com/auth/drive.file`

5. **Iniciar la aplicación:**
   ```bash
   npm run dev
   ```

   - Frontend: http://localhost:5173
   - Backend: http://localhost:4000

## Scripts

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Inicia frontend y backend juntos |
| `npm run dev:web` | Solo frontend |
| `npm run dev:api` | Solo backend |
| `npm run build` | Construye todos los paquetes |
| `npm run typecheck` | Verifica tipos TypeScript |
| `npm run generate` | Genera cliente Prisma |
| `npm run migrate` | Aplica migraciones de BD |
| `npm run seed` | Puebla la base con datos demo |

## Módulos

| Módulo | Ruta | Descripción |
|--------|------|-------------|
| Dashboard | `/dashboard` | Centro de control con KPIs y métricas |
| Cotizaciones | `/quote/:id?` | Editor de cotizaciones y facturas |
| Clientes | `/clients` | Gestión de clientes y carpetas Drive |
| PDF Preview | `/preview/:id` | Vista previa del PDF generado |
| Integración | `/drive` | Configuración y estado de Google Drive |

## Google Drive

La integración permite:
- Subida automática de PDFs a carpetas por cliente
- Estructura de carpetas: `Rinsytek System/Clientes/[Cliente]/`
- Permisos configurados por cliente
- Verificación de subida y enlaces compartibles

## Despliegue

### Recomendado: Vercel + Supabase
1. **Supabase:** Crear proyecto, obtener la URL y la API key de PostgreSQL
2. **Vercel:** 
   - Conectar el repositorio
   - Configurar variables de entorno
   - Deploy automático en cada push

Ver `apps/api/DEPLOYMENT.md` para instrucciones detalladas.

## Documentación

- [Design System](precision_ledger/DESIGN.md) - Sistema de diseño "Precision Ledger"
- [API Endpoints](apps/api/README.md) - Documentación de endpoints
- [Despliegue](apps/api/DEPLOYMENT.md) - Guía de despliegue
