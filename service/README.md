# Silbato — Servicio

API REST en NestJS 11 + Prisma 6 + MySQL 8 para ligas amateur: autenticación con roles, torneos, equipos, jugadores, calendario, planilla de partido y sincronización offline.

## Requisitos

- Node.js 22+
- MySQL 8 (o el contenedor definido en `docker-compose.yml`)

## Configuración

```bash
cp .env.example .env
npm install
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

La API queda en `http://localhost:3100/api` y la documentación Swagger en `http://localhost:3100/api/docs`.

Variables principales:

| Variable         | Descripción                                    |
| ---------------- | ---------------------------------------------- |
| `DATABASE_URL`   | Cadena de conexión de MySQL                    |
| `PORT`           | Puerto HTTP (3100 por defecto)                 |
| `JWT_SECRET`     | Secreto del access token                       |
| `JWT_EXPIRES_IN` | Vigencia del access token (8h para offline)    |
| `CORS_ORIGIN`    | Origen permitido del cliente                   |

## Scripts

| Script              | Descripción                          |
| ------------------- | ------------------------------------ |
| `npm run start:dev` | Desarrollo con watch                 |
| `npm run build`     | Compila a `dist/`                    |
| `npm run start:prod`| Ejecuta la build                     |
| `npm test`          | Tests unitarios (Jest)               |
| `npm run lint`      | ESLint                               |

## Roles

- `superadmin`: catálogos, usuarios y acceso total.
- `organizer`: torneos, equipos, jugadores y calendario.
- `referee`: planilla, eventos y finalización de sus partidos.
- `manager`: consulta de información y tabla.

## Sincronización offline

- `GET /api/sync/bootstrap` entrega catálogos, torneos, equipos, jugadores y partidos para cachear en el cliente.
- `POST /api/sync/push` recibe un lote de eventos con `client_uuid`; la operación es idempotente y resuelve conflictos de partidos ya finalizados.
- `GET /api/sync/status` resume el estado de sincronización del usuario.

## Despliegue

El `Dockerfile` del servicio usa un entrypoint que aplica migraciones pendientes antes de arrancar. En la EC2 compartida, el contenedor se publica solo por red interna (`expose`) y Nginx hace el reverse proxy al puerto `8080`.
