# Silbato

**La liga sigue, aunque no haya señal.**

PWA full-stack para gestionar ligas amateur: torneos, equipos, jugadores,
fixture round-robin, planilla arbitral, tabla de posiciones y estadísticas.
El árbitro registra goles y tarjetas desde la cancha **sin internet**; al
recuperar la conexión, Silbato sincroniza los eventos y actualiza la tabla.

> Proyecto integrador 2026 · React 19 + NestJS + MySQL 8 · Docker + Jenkins + Nginx + HTTPS.

---

## Demo

| Rol | Correo | Contraseña | Qué puede hacer |
|---|---|---|---|
| Superadmin | `admin@silbato.mx` | `Admin123!` | Catálogos, usuarios y roles, todo |
| Organizador | `organizador@silbato.mx` | `Organiza123!` | Torneos, equipos, fixture, árbitros |
| Árbitro | `arbitro@silbato.mx` | `Arbitro123!` | Sus partidos, eventos, cierre offline |
| Manager | `manager@silbato.mx` | `Manager123!` | Consulta de torneos y tabla |

**Flujo de demo (3 min):** entra como organizador → crea un torneo → agrega
equipos → genera el calendario → entra como árbitro → abre un partido →
desconecta la red → registra gol y tarjeta → finaliza → reconecta → sincroniza
→ vuelve a la tabla y ve los puntos actualizados.

Guion completo en [`docs/03-demo.md`](docs/03-demo.md).

---

## Capturas

<p align="center">
  <img src="docs/screenshots/dashboard.png" width="49%" alt="Panel con próximo partido, tabla y goleadores" />
  <img src="docs/screenshots/match-offline.png" width="49%" alt="Planilla de partido funcionando sin conexión" />
</p>
<p align="center">
  <img src="docs/screenshots/tournaments.png" width="49%" alt="Torneos y calendario" />
  <img src="docs/screenshots/sync.png" width="49%" alt="Centro de sincronización offline" />
</p>
<p align="center">
  <img src="docs/screenshots/admin.png" width="49%" alt="Catálogos administrados por el Superadmin" />
  <img src="docs/screenshots/mobile-match.png" width="28%" alt="Planilla de partido en móvil" />
</p>

---

## Stack

| Capa | Tecnologías |
|---|---|
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS 4, componentes propios estilo shadcn/ui, TanStack Query, React Router, Dexie (IndexedDB), Workbox, sonner |
| Backend | NestJS 11, Prisma 6, MySQL 8, JWT + refresh token httpOnly, RBAC, class-validator, Swagger, Helmet, Throttler |
| Pruebas | Jest + Testing Library de Nest, pruebas de standings, permisos y autenticación |
| Infra | Docker multi-stage, Docker Compose, Nginx compartido, Jenkins (test/prod), DuckDNS + Let's Encrypt |

---

## Arquitectura

```
Navegador / PWA
   │  HTTPS
   ▼
Nginx edge (EC2 compartido, 80/443)
   ├── /        → silbato-web:80   (build estático de React)
   └── /api/*   → silbato-api:3000 (NestJS)
                        │
                        ▼
                 silbato-db:3306 (MySQL 8, red interna)
```

- El frontend usa rutas relativas `/api`, por lo que el mismo build funciona en
  local, test y producción sin recompilar.
- Los contenedores de aplicación no publican puertos: solo el Nginx edge
  escucha 80/443. La base de datos nunca se expone a internet.
- Nombres únicos (`silbato-*`, red `silbato-net`, volumen `silbato-db-data`)
  para convivir con los proyectos de los otros integrantes del EC2.

### Estructura

```
.
├── client/                  # React + Vite + PWA
│   ├── src/components/      # UI, layout y marca
│   ├── src/lib/             # API, auth, Dexie, sync
│   ├── src/pages/           # Login, panel, torneos, partido, sync, admin
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vite.config.ts       # proxy /api + manifest + Workbox
├── service/                 # API NestJS
│   ├── prisma/              # schema, migraciones y seed
│   ├── src/auth/            # login, refresh, JWT, RBAC
│   ├── src/tournaments/     # torneos, equipos, jugadores, fixture, tabla
│   ├── src/matches/         # planilla, eventos, cierre, marcador
│   ├── src/sync/            # bootstrap y push idempotente
│   ├── src/catalogs/        # CRUD de catálogos (Superadmin)
│   ├── src/users/           # usuarios y roles (Superadmin)
│   ├── Dockerfile
│   └── docker-entrypoint.sh
├── db/                      # provisión MySQL + documentación del modelo
├── deploy/                  # Nginx del EC2 y guía de despliegue
├── docs/                    # alcance, modelo, offline, demo y API
├── docker-compose.yml
├── Jenkinsfile
└── .env.example
```

---

## Modo offline (diferenciador)

1. **Bootstrap**: al iniciar sesión, el cliente descarga torneos, equipos,
   jugadores, partidos y catálogos a IndexedDB (`Dexie`). Todo partido abierto
   queda cacheado.
2. **Outbox**: cada evento se guarda primero en la cola local con un
   `clientUuid` (UUID v4). El marcador se actualiza de inmediato en pantalla.
3. **Push**: al volver la señal, `POST /api/sync/push` envía el lote. El backend
   valida, ignora duplicados por `clientUuid` dentro de una transacción y
   recalcula el marcador.
4. **Idempotencia**: reintentar el envío nunca duplica goles ni tarjetas.
5. **Cierre offline**: finalizar un partido también se encola; el estado se
   muestra como “cierre pendiente de subir”.
6. **Indicador**: banner y pill de conexión, contador de cambios pendientes y
   un Centro de Sincronización con diagnóstico y acción manual.
7. **Service Worker**: precache del shell con Workbox y `NetworkFirst` para
   lecturas de API. La app es instalable (manifest + iconos + tema).

Detalle técnico en [`docs/02-offline.md`](docs/02-offline.md).

---

## Roles y permisos

| Acción | Superadmin | Organizador | Árbitro | Manager |
|---|:---:|:---:|:---:|:---:|
| Catálogos | ✅ | — | — | — |
| Usuarios y roles | ✅ | — | — | — |
| Crear torneos / equipos / jugadores | ✅ | ✅ | — | — |
| Generar fixture | ✅ | ✅ | — | — |
| Asignar árbitro / sede | ✅ | ✅ | — | — |
| Registrar eventos | ✅ | ✅ | solo sus partidos | — |
| Finalizar partido | ✅ | ✅ | solo sus partidos | — |
| Consultar tabla y estadísticas | ✅ | ✅ | ✅ | ✅ |

La autorización se aplica en dos capas: `RolesGuard` (rol) y validaciones de
propiedad del partido en `MatchesService` (un árbitro no puede tocar partidos
ajenos). Los permisos también viajan en la sesión para ocultar acciones en la UI.

---

## API

Base: `/api` · Swagger: `/api/docs` · Health: `/api/health`

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Login; access token + refresh cookie httpOnly |
| POST | `/auth/refresh` | Rota el refresh token |
| POST | `/auth/logout` | Revoca la sesión |
| GET | `/auth/me` | Usuario y permisos |
| GET/POST | `/tournaments` | Listar / crear torneos |
| GET/PATCH | `/tournaments/:id` | Detalle / editar |
| GET/POST | `/tournaments/:id/teams` | Equipos del torneo |
| POST | `/tournaments/:id/fixture` | Generar round-robin |
| GET | `/tournaments/:id/matches` | Calendario |
| GET | `/tournaments/:id/standings` | Tabla calculada |
| GET | `/tournaments/:id/stats` | Goleo y disciplina |
| GET | `/teams/:id` | Equipo + plantilla |
| POST | `/teams/:id/players` | Agregar jugador |
| GET | `/matches` | Partidos (filtra por árbitro) |
| GET | `/matches/:id` | Planilla completa |
| PATCH | `/matches/:id` | Sede, árbitro, horario |
| POST | `/matches/:id/events` | Registrar evento |
| DELETE | `/matches/:id/events/:eventId` | Eliminar evento |
| POST | `/matches/:id/finalize` | Cerrar partido |
| GET | `/sync/bootstrap` | Descarga offline |
| POST | `/sync/push` | Sincronización idempotente por lote |
| CRUD | `/catalogs/:type` | Catálogos (Superadmin) |
| GET/POST/PATCH | `/users`, `/roles` | Administración (Superadmin) |

Contrato detallado en [`docs/04-api.md`](docs/04-api.md).

---

## Desarrollo local

Requisitos: Node 22+, MySQL 8 en `localhost:3306`.

```bash
# 1. Base de datos
mysql -u root -p < deploy/db/init/01-database.sql

# 2. Backend
cd service
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev          # http://localhost:3100/api

# 3. Frontend (otra terminal)
cd client
npm install
npm run dev                # http://localhost:5173
```

Credenciales del seed: ver tabla de demo arriba.

### Pruebas

```bash
cd service
npm test                   # Jest: auth, standings, permisos
npm run test:cov
npm run build

cd ../client
npm run build              # tsc + Vite + PWA
```

---

## Docker y despliegue

```bash
cp .env.example .env       # ajustar secretos
docker compose -p silbato up -d --build
docker compose -p silbato exec service npx prisma migrate deploy
docker compose -p silbato exec -e RUN_SEED=true service npx ts-node prisma/seed.ts
```

Para el ambiente de test se usa el mismo compose con otro prefijo:

```bash
STACK_NAME=silbato-test docker compose -p silbato-test up -d --build
```

- No se publican puertos de aplicación; ver [`deploy/README.md`](deploy/README.md)
  para conectar el Nginx edge del EC2, crear las redes y emitir los certificados.
- `Jenkinsfile` incluye etapas de instalación, pruebas, build de imágenes y
  despliegue por rama: `develop` y `main` validan; `test` despliega el ambiente
  de pruebas y `prod` despliega producción, con smoke tests contra `/api/health`.
- Los secretos se inyectan con la credencial `silbato-env` de Jenkins. Para
  aceptar ambos dominios, `CORS_ORIGIN` puede llevar una lista separada por comas.

### Ramas

| Rama | Propósito | Jenkins |
|---|---|---|
| `main` | Versión estable / entrega | valida install, tests y build |
| `develop` | Integración de features | valida install, tests y build |
| `test` | Ambiente de pruebas en el EC2 | despliega `silbato-test` + smoke test |
| `prod` | Ambiente productivo | despliega `silbato` + smoke test |

Flujo: `develop → test → main → prod`.

---

## Estado del proyecto

- [x] Alcance, modelo de datos y estrategia offline documentados.
- [x] Scaffold React 19 + Vite + Tailwind 4 + PWA.
- [x] Scaffold NestJS 11 + Prisma + MySQL 8.
- [x] Login, refresh token, RBAC y 4 roles.
- [x] Catálogos y usuarios administrables por Superadmin.
- [x] Torneos, equipos, jugadores y fixture round-robin.
- [x] Planilla de partido, eventos, marcador y cierre.
- [x] Tabla de posiciones y estadísticas automáticas.
- [x] PWA offline con outbox, idempotencia y centro de sincronización.
- [x] Dockerfiles, Compose, Nginx y Jenkinsfile.
- [ ] Despliegue en el EC2 compartido + HTTPS (a cargo del compañero de infraestructura).
- [x] Capturas finales en el README.
- [ ] Video de demo.

## Documentación

- [`docs/00-scope.md`](docs/00-scope.md) · alcance y criterios de aceptación
- [`docs/01-data-model.md`](docs/01-data-model.md) · entidades y algoritmos
- [`docs/02-offline.md`](docs/02-offline.md) · bootstrap, outbox y conflictos
- [`docs/03-demo.md`](docs/03-demo.md) · guion de demostración
- [`docs/04-api.md`](docs/04-api.md) · endpoints y convenciones
- [`deploy/README.md`](deploy/README.md) · despliegue en el EC2 compartido
