# Despliegue — Vercel + Supabase

Esta guía cubre el despliegue recomendado para Rinsytek System.

## 1. Supabase (Base de datos + Auth)

1. Crea un proyecto en [supabase.com](https://supabase.com)
2. En **Settings → Database**, copia la `Connection string` (PostgreSQL)
3. Aplica las migraciones:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma migrate deploy
   ```
4. (Opcional) Puebla datos demo:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db seed
   ```

## 2. Google Cloud (OAuth + Drive API)

1. Ve a [Google Cloud Console](https://console.cloud.google.com)
2. Crea/elige un proyecto
3. **APIs & Services → Enable APIs**: activa **Google Drive API**
4. **OAuth consent screen**: configura la pantalla (External, app name "Rinsytek System")
5. **Credentials → Create OAuth client ID** (tipo "Web application"):
   - Authorized redirect URIs:
     - Desarrollo: `http://localhost:4000/api/auth/google/callback`
     - Producción: `https://TU-API.URL/api/auth/google/callback`
6. Copia el Client ID y Client Secret

## 3. Backend

### Opción A: Railway
1. Empuja el repo a GitHub
2. En Railway crea un servicio `api` con Dockerfile/start command: `npm run build:api && node apps/api/dist/server.js`
3. Añade las variables de entorno (ver abajo)

### Opción B: Render
1. Crea un Web Service apuntando al repo
2. Build command: `npm install && npm run build:api`
3. Start command: `node apps/api/dist/server.js`
4. Añade variables de entorno

## 4. Frontend (Vercel)

1. Conecta el repositorio en Vercel
2. Root directory: `apps/web`
3. Build command: `npm install && npm run build`
4. Output: `dist`
5. Variables: `VITE_API_URL=https://TU-API.URL/api`

> ⚠️ Asegúrate de que `VITE_API_URL` apunte al backend desplegado. En Vercel, si el API y el frontend están en el mismo dominio, puedes usar rutas relativas y un proxy.

## 5. Variables de entorno necesarias

### Backend (`apps/api/.env`)
```env
NODE_ENV=production
DATABASE_URL=postgresql://...#connectionstring-de-supabase
JWT_SECRET=un-secret-largo-y-aleatorio
JWT_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://TU-API.URL/api/auth/google/callback
GOOGLE_DRIVE_SCOPES=https://www.googleapis.com/auth/drive.file
DRIVE_ROOT_FOLDER=Rinsytek System
CORS_ORIGIN=https://TU-FRONTEND.URL
```

### Frontend (`apps/web/.env`)
```env
VITE_API_URL=https://TU-API.URL/api
```

## 6. Estructura de carpetas en Drive

Al sincronizar, Rinsytek System crea automáticamente:

```
Rinsytek System/
├── Clientes/
│   └── [Razón Social]/
│       ├── Cotizaciones/
│       └── Facturas/
├── Cotizaciones/
└── Facturas/
```

## Seguridad
- El scope `drive.file` solo permite acceso a archivos creados por la app (nunca a todo el Drive)
- Los JWT expiran (por defecto 7 días)
- Rate limiting activo (500 req / 15 min por IP)
- Helmet para headers de seguridad
