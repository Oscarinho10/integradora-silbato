# Silbato (nombre tentativo)

**La liga sigue, aunque no haya señal.**

PWA para gestionar ligas amateur: torneos, equipos, jugadores, fixture, arbitraje y tablas de posiciones. El árbitro registra el partido desde el celular, incluso sin internet, y al reconectar se actualizan las tablas.

## Problemática

Las ligas amateur suelen manejar el fixture en Excel, las plantillas por WhatsApp y las hojas de partido en papel. Eso provoca:

- Resultados capturados tarde o con errores.
- Tablas de posiciones desactualizadas.
- Árbitros que no pueden registrar el partido si no hay señal en la cancha.
- Duplicados y pérdida de evidencia de goles, tarjetas y alineaciones.

## Solución

Una sola app, con dos experiencias:

- **Organizador:** crea el torneo, equipos, jugadores, genera el fixture, asigna árbitros y consulta tablas/estadísticas.
- **Árbitro:** abre su partido, registra goles, tarjetas y sustituciones, y lo finaliza aunque esté sin conexión. Al volver la señal, todo se sincroniza.

## Stack propuesto (a confirmar)

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Vite + TypeScript + Tailwind + shadcn/ui + TanStack Query + Dexie + Workbox |
| Backend | NestJS + Prisma + MySQL 8 + JWT + RBAC + Swagger + Jest |
| Infra | Docker Compose + Nginx + Jenkins (test/prod) |

> Alternativa: si el profesor exige Java, el backend se cambia a Spring Boot 3 / Java 21 sin tocar el frontend ni la arquitectura.

## Estructura del repo

```
.
├── client/                 # React PWA
├── service/                # API NestJS
├── db/                     # Migraciones y seeds
├── deploy/
│   ├── nginx/silbato.conf  # Bloque de Nginx para el EC2 compartido
│   └── .env.example
├── docs/
│   ├── 00-scope.md
│   ├── 01-data-model.md
│   ├── 02-offline.md
│   ├── 03-demo.md
│   └── 04-api.md
├── docker-compose.yml
├── Jenkinsfile
└── README.md
```

## Flujo estrella

1. El organizador crea el torneo y genera el fixture.
2. Asigna un árbitro a cada partido.
3. El árbitro instala la PWA y descarga su partido.
4. En la cancha, sin señal, registra los eventos y finaliza.
5. Al reconectar, la app sincroniza y la tabla de posiciones se actualiza.

## Estado

- [x] Alcance, modelo de datos y flujo offline documentados.
- [ ] Scaffold de frontend y backend.
- [ ] Autenticación y roles.
- [ ] Torneos, equipos, jugadores y fixture.
- [ ] Hoja de partido y tabla de posiciones.
- [ ] PWA offline con outbox y sincronización.
- [ ] Docker, Jenkins y despliegue test/prod.

## Demo

Ver [`docs/03-demo.md`](docs/03-demo.md).
