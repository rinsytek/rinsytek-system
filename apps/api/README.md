# Rinsytek System API — Endpoints

## Base URL
- Desarrollo: `http://localhost:4000/api`
- Producción: configurable vía `VITE_API_URL`

## Autenticación
La mayoría de los endpoints requieren el header `Authorization: Bearer <JWT>`.

| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| GET | `/health` | Health check del servidor | No |
| GET | `/auth/google` | Genera la URL de consentimiento Google OAuth | No |
| GET | `/auth/google/callback` | Callback OAuth (redirige al frontend con token) | No |
| POST | `/auth/token` | Exchange de access_token de Google por JWT | No |
| GET | `/auth/me` | Devuelve el usuario autenticado | Sí |
| POST | `/auth/logout` | Cierra sesión (stateless) | Sí |

## Dashboard
| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| GET | `/dashboard` | KPIs, pipeline, recordatorios y documentos recientes | Sí |

## Cotizaciones
| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| GET | `/quotes` | Lista paginada + filtros (search, status, type, clientId) | Sí |
| GET | `/quotes/:id` | Detalle con cliente e ítems | Sí |
| POST | `/quotes` | Crea cotización/factura (auto-folio + cálculos) | Sí |
| PUT | `/quotes/:id` | Actualiza completa (recálcula totales) | Sí |
| PATCH | `/quotes/:id/status` | Cambia el estado del documento | Sí |
| PATCH | `/quotes/:id/sync` | Marca sincronizado en Drive | Sí |
| DELETE | `/quotes/:id` | Elimina el documento | Sí |

### Ejemplo de creación
```json
{
  "type": "COTIZACION",
  "clientId": "ck...",
  "currency": "CLP",
  "paymentTerms": "Transferencia 30d",
  "discountGlobal": 150000,
  "notes": "Condiciones comerciales...",
  "items": [
    {
      "description": "Consultoría Cloud",
      "detail": "Auditoría de infraestructura",
      "quantity": 10,
      "unit": "hrs",
      "unitPrice": 95000,
      "discountPercent": 0,
      "taxPercent": 19
    }
  ]
}
```

## Clientes
| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| GET | `/clients` | Lista paginada + filtros (search, status) | Sí |
| GET | `/clients/:id` | Detalle con documentos | Sí |
| POST | `/clients` | Crea cliente | Sí |
| PUT | `/clients/:id` | Actualiza cliente | Sí |
| PATCH | `/clients/:id/status` | Cambia estado | Sí |
| PATCH | `/clients/:id/drive` | Asocia carpeta de Drive | Sí |
| DELETE | `/clients/:id` | Elimina cliente | Sí |

## Google Drive
| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| GET | `/drive/status` | Estado de conexión, almacenamiento y carpetas | Sí |
| POST | `/drive/setup/:clientId` | Crea carpeta del cliente en Drive | Sí |
| POST | `/drive/upload` | Genera PDF y lo sube a la carpeta del cliente | Sí |
| GET | `/drive/link` | Obtiene enlace de carpeta/archivo | Sí |

## Formato de respuesta
```json
{ "success": true, "data": { ... } }
```
o en errores:
```json
{ "success": false, "error": "Mensaje del error" }
```
