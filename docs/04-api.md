# API — Silbato

Base: `/api` (en el EC2 compartido, el edge Nginx lo expone como `/<slug>/api`).

Autenticación: `Authorization: Bearer <access_token>`.

## Auth

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Email + password → access token + refresh cookie |
| POST | `/auth/refresh` | Renueva el access token |
| POST | `/auth/logout` | Revoca el refresh token |
| GET | `/auth/me` | Usuario, rol y permisos |

## Catálogos (SuperAdmin)

`GET/POST/PATCH/DELETE` para:

- `/categories`
- `/venues`
- `/event-types`
- `/match-statuses`
- `/sanction-types`

Todos con paginación, búsqueda y `active`.

## Liga

| Método | Ruta | Rol |
|---|---|---|
| GET/POST | `/tournaments` | Organizador / SuperAdmin |
| GET/PATCH | `/tournaments/:id` | Organizador / SuperAdmin |
| GET/POST | `/tournaments/:id/teams` | Organizador |
| GET/POST | `/teams/:id/players` | Organizador |
| POST | `/tournaments/:id/fixture` | Organizador (genera round-robin) |
| GET | `/tournaments/:id/fixture` | Organizador / Árbitro |
| GET | `/tournaments/:id/standings` | Todos los autenticados |
| GET | `/tournaments/:id/stats` | Todos los autenticados |

## Partidos

| Método | Ruta | Rol |
|---|---|---|
| GET | `/matches?referee=me&date=...` | Árbitro |
| GET | `/matches/:id` | Árbitro asignado / Organizador |
| PATCH | `/matches/:id` | Organizador (fecha, sede, árbitro) |
| POST | `/matches/:id/events` | Árbitro / Organizador |
| DELETE | `/matches/:id/events/:eventId` | Organizador (corrección) |
| POST | `/matches/:id/finalize` | Árbitro / Organizador |
| POST | `/matches/:id/reopen` | SuperAdmin |

## Sync

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/sync/bootstrap` | Torneos, equipos, jugadores y partidos del usuario |
| POST | `/sync/push` | Lote de eventos + finalize, idempotente por `client_uuid` |
| GET | `/sync/status` | Versión y último cambio del servidor |

## Administración

| Método | Ruta | Rol |
|---|---|---|
| GET/POST/PATCH | `/admin/users` | SuperAdmin |
| GET/POST/PATCH | `/admin/roles` | SuperAdmin |
| GET | `/admin/audit` | SuperAdmin |

## Salud

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Estado de API y BD (para smoke tests de Jenkins) |

## Formato de error

```json
{
  "statusCode": 409,
  "code": "MATCH_FINALIZED",
  "message": "El partido ya fue finalizado",
  "details": { "matchId": "..." }
}
```

## Reglas

- Todos los DTOs se validan con `class-validator`.
- Paginación: `?page=1&limit=20&search=...`.
- Fechas en ISO 8601 UTC.
- Los endpoints de escritura registran auditoría.
- Rate limit en `/auth/login` y `/sync/push`.
