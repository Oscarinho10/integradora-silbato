# Modelo de datos — Silbato

## Convenciones

- MySQL 8, InnoDB, `utf8mb4`.
- IDs `CHAR(36)` (UUID) generados en la app, para poder crear registros offline.
- `created_at`, `updated_at` en todas las tablas.
- `deleted_at` (soft delete) en catálogos, equipos y jugadores.
- `version` (entero) en entidades que se editan desde varios dispositivos.
- `client_uuid` único en eventos offline para idempotencia.

## Entidades

### Seguridad

**users**
`id`, `name`, `email` (unique), `password_hash`, `role_id`, `active`, `last_login_at`, `created_at`, `updated_at`.

**roles**
`id`, `code` (`superadmin`, `organizer`, `referee`, `manager`, `public`), `name`, `description`.

**permissions** / **role_permissions**
`id`, `code` (`tournament:create`, `match:finalize`, ...), `description`; tabla puente.

**refresh_tokens**
`id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `created_at`.

**audit_logs**
`id`, `user_id`, `action`, `entity`, `entity_id`, `payload` (JSON), `ip`, `created_at`.

### Catálogos

**categories** `id`, `name`, `description`, `active`.
**venues** `id`, `name`, `address`, `city`, `active`.
**event_types** `id`, `code`, `name`, `active`.
**match_statuses** `id`, `code`, `name`, `active`.
**sanction_types** `id`, `code`, `name`, `active`.

### Liga

**tournaments**
`id`, `name`, `season`, `category_id`, `format` (`round_robin`), `start_date`, `end_date`, `status`, `created_by`, `created_at`, `updated_at`.

**teams**
`id`, `tournament_id`, `name`, `short_name`, `color`, `coach_name`, `contact`, `logo_url`, `active`, `deleted_at`.

**players**
`id`, `team_id`, `first_name`, `last_name`, `birthdate`, `jersey_number`, `position`, `active`, `deleted_at`.

**matches**
`id`, `tournament_id`, `round`, `home_team_id`, `away_team_id`, `venue_id`, `scheduled_at`, `status_id`, `home_score`, `away_score`, `referee_id`, `finalized_at`, `version`, `created_at`, `updated_at`.

**match_events**
`id`, `match_id`, `team_id`, `player_id` (nullable), `event_type_id`, `minute`, `notes`, `client_uuid` (unique), `created_by`, `created_at`.

**match_lineups** (opcional v1)
`id`, `match_id`, `team_id`, `player_id`, `is_starter`, `position`.

**sanctions**
`id`, `player_id`, `sanction_type_id`, `matches_suspended`, `reason`, `created_by`, `created_at`.

## Relaciones principales

```
roles 1─N users
users 1─N tournaments (created_by)
tournaments 1─N teams
teams 1─N players
tournaments 1─N matches
teams 1─N matches (home / away)
venues 1─N matches
users 1─N matches (referee)
matches 1─N match_events
players 1─N match_events
players 1─N sanctions
```

## Cálculo de la tabla

Solo cuentan partidos con estado `finalizado`.

Por equipo:

- `PJ` = partidos jugados.
- `PG` / `PE` / `PP` = ganados / empatados / perdidos.
- `GF` / `GC` = goles a favor / en contra.
- `DIF` = `GF - GC`.
- `PTS` = `PG * 3 + PE * 1`.

Orden: `PTS DESC`, `DIF DESC`, `GF DESC`, `nombre ASC`.

Los goles se derivan de `match_events` de tipo `gol` o `penal`; el autogol suma al rival. El marcador del partido se recalcula al finalizar.

## Goleadores y tarjetas

- **Goleadores:** contar `match_events` con tipo `gol`/`penal` agrupados por `player_id` y torneo.
- **Tarjetas:** contar `amarilla` y `roja` por jugador.
- **Fair play:** amarilla = 1 punto, roja = 3; menor puntaje, mejor.

## Fixture round-robin

Para `n` equipos:

1. Si `n` es impar, agregar un equipo “bye”.
2. Fijar el primer equipo y rotar los demás (método del círculo).
3. Generar `n - 1` rondas; en cada ronda, `n / 2` partidos.
4. Alternar local/visitante por ronda para equilibrar.
5. Guardar `round`, `home_team_id`, `away_team_id`, `scheduled_at` (fecha base + 7 días por ronda).

La generación se puede repetir solo si el torneo no tiene partidos finalizados.

## Sincronización

- `matches.version` se incrementa al registrar eventos o finalizar.
- `match_events.client_uuid` evita duplicados cuando el cliente reintenta.
- El endpoint de sync recibe un lote ordenado por `created_at` del cliente.
- Si el partido ya está finalizado y llegan eventos nuevos, se responde `409 MATCH_FINALIZED` y se conservan en el Sync Center para revisión del organizador.
- El servidor es la fuente de verdad: recalcula marcador, tabla y estadísticas al finalizar.
