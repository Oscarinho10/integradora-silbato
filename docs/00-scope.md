# Alcance — Silbato

## 1. Objetivo

Digitalizar la operación de una liga amateur en una sola PWA:

- El organizador administra torneos, equipos, jugadores, fixture y árbitros.
- El árbitro registra el partido desde su celular, con o sin internet.
- La tabla de posiciones y las estadísticas se calculan automáticamente.

**Innovación:** el arbitraje offline-first. El flujo crítico no depende de la señal de la cancha.

## 2. Usuarios y roles

| Rol | Puede |
|---|---|
| **SuperAdmin** | Todo. CRUD de usuarios, roles, catálogos, auditoría y reapertura de partidos. |
| **Organizador** | Torneos, categorías, equipos, jugadores, fixture, asignación de árbitros y consulta de tablas. |
| **Árbitro** | Ver sus partidos asignados, registrar eventos, finalizar y sincronizar. |
| **Manager de equipo** (opcional) | Ver su equipo, plantilla y calendario. Sin editar resultados. |
| **Público** (opcional) | Consultar tabla y resultados sin iniciar sesión. |

Mínimo de la rúbrica: 2 roles. Nosotros implementamos 4–5.

## 3. Catálogos administrables (SuperAdmin)

- Categorías (`Sub-12`, `Sub-15`, `Libre`, `Femenil`).
- Sedes / canchas.
- Tipos de evento (`gol`, `autogol`, `penal`, `amarilla`, `roja`, `sustitución`).
- Estados de partido (`programado`, `en_juego`, `finalizado`, `postergado`, `cancelado`).
- Tipos de sanción (`acumulación`, `roja directa`, `expulsión`).

Todos con CRUD, activación/desactivación y auditoría.

## 4. MVP (lo que sí se construye)

1. **Auth:** login, refresh, logout, `me`, JWT y RBAC.
2. **Torneos:** crear/editar torneo, categoría, fechas y estado.
3. **Equipos y jugadores:** plantilla por equipo, dorsal, posición.
4. **Fixture:** generación automática round-robin y edición manual de fecha/sede/árbitro.
5. **Hoja de partido:** marcador, eventos por minuto, alineación básica, finalizar.
6. **Tabla de posiciones:** puntos, PJ, PG, PE, PP, GF, GC, DIF; orden por puntos → DIF → GF.
7. **Estadísticas:** goleadores, tarjetas, partidos jugados.
8. **Admin:** usuarios, roles, catálogos y auditoría.
9. **PWA:** instalable, cache offline, outbox, sincronización y Sync Center.
10. **DevOps:** Dockerfiles, compose, Jenkinsfile test/prod, Nginx y HTTPS.

## 5. Fuera de alcance (v1)

- Pagos, venta de boletos o inscripciones en línea.
- Chat, notificaciones push y streaming.
- Fase de playoffs con llaves eliminatorias (solo round-robin en v1).
- Fotos de jugadores, datos médicos o documentos.
- Multi-liga / multi-tenant.
- Integración con federaciones o APIs externas.

## 6. Pantallas

| Ruta | Pantalla |
|---|---|
| `/login` | Inicio de sesión |
| `/` | Dashboard según rol |
| `/tournaments` | Lista de torneos |
| `/tournaments/:id` | Detalle: equipos, fixture, tabla, estadísticas |
| `/teams/:id` | Plantilla y calendario del equipo |
| `/matches/:id` | Hoja de partido (árbitro/organizador) |
| `/admin/users` | Usuarios y roles |
| `/admin/catalogs` | Catálogos |
| `/sincronizacion` | Sync Center |
| `/profile` | Perfil, tema, instalación |

## 7. Criterios de aceptación

- [ ] Un organizador puede crear un torneo con 4 equipos y generar el fixture.
- [ ] Un árbitro ve solo sus partidos asignados.
- [ ] El árbitro puede registrar goles/tarjetas y finalizar sin conexión.
- [ ] Al reconectar, los eventos se sincronizan sin duplicados.
- [ ] La tabla se actualiza con el resultado finalizado.
- [ ] El SuperAdmin puede crear/editar/desactivar catálogos y usuarios.
- [ ] La app se instala como PWA y muestra el estado offline.
- [ ] Existen pipelines de test y prod, con HTTPS y credenciales en Jenkins.

## 8. Mapa contra la rúbrica

| Requisito | Cómo se cumple |
|---|---|
| Frontend + backend + BD | React PWA + NestJS + MySQL 8 |
| EC2 + Docker | Un compose con `client` y `service`; despliegue test/prod |
| Seguridad | JWT access/refresh, Argon2, RBAC, DTOs validados, rate limit, auditoría |
| Modular | Módulos NestJS por dominio; design system en el front |
| SuperAdmin + catálogos | Usuarios, roles y 5 catálogos con CRUD |
| 2+ roles | SuperAdmin, Organizador, Árbitro, Manager, Público |
| UI/UX | Design system, responsive, dark mode, accesibilidad AA |
| 3 proyectos del equipo | Cada quien su repo con front+back; uno solo de ellos es Silbato |
| Pipelines test/prod | Jenkins multibranch: `test` despliega test y `prod` despliega producción; `develop` y `main` validan |
| HTTPS | Nginx + certbot + HSTS |
| No reciclar | Producto, código e historial nuevos |
| Historial creíble | Commits convencionales, ramas por feature, PRs y tags |
| Credenciales | Jenkins credentials + `.env.example` |
| Puertos | Solo Nginx publica 80/443; apps con `expose` |
| PWA | Manifest, Workbox, Dexie, outbox e indicador offline |
| DuckDNS + SSL | Dominio del equipo + certificado SAN |

## 9. Integración con el EC2 compartido

Convención sugerida (se ajusta a la del equipo):

- URL prod: `https://<dominio>/<slug>/`
- URL test: `https://test.<dominio>/<slug>/`
- Contenedores: `silbato-<slug>-<env>-front` y `...-back`
- Compose project: `silbato-<slug>-<env>`
- Base de datos: `silbato_<slug>_test` y `silbato_<slug>_prod`
- Sin `ports:` en front/back; solo `expose`.
- Nginx recibe un bloque `deploy/nginx/silbato.conf`.
- El pipeline solo toca su compose project; nunca hace `docker system prune`.
