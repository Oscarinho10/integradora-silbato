# Estrategia offline — Silbato

## Principios

1. **Local-first en el flujo del árbitro:** el partido se puede abrir, editar y finalizar sin red.
2. **El servidor es la fuente de verdad:** al sincronizar, recalcula marcador, tabla y estadísticas.
3. **Idempotencia:** cada evento lleva un `client_uuid`; reintentar no duplica.
4. **Nada se pierde:** si hay conflicto, el evento queda en el Sync Center para revisión.
5. **El offline no es un adorno:** se muestra el estado, lo pendiente y el último sync.

## 1. Bootstrap

Al iniciar sesión con rol árbitro, el front llama a:

```
GET /api/sync/bootstrap
```

Devuelve:

- Torneo(s) activos.
- Equipos y jugadores de esos torneos.
- Partidos asignados al árbitro.
- Catálogos (tipos de evento, estados).

Se guarda en IndexedDB con Dexie:

| Tabla local | Contenido |
|---|---|
| `tournaments` | Torneos |
| `teams` | Equipos |
| `players` | Jugadores |
| `matches` | Partidos |
| `eventTypes` | Catálogos |
| `outbox` | Eventos pendientes |
| `syncMeta` | Último sync, cursor, usuario |

Para el organizador se cachea además el fixture completo y las tablas.

## 2. Outbox

Cada acción offline se guarda como un registro:

```ts
type OutboxItem = {
  id: string;               // uuid local
  clientUuid: string;       // idempotencia en el servidor
  matchId: string;
  kind: 'event' | 'finalize' | 'lineup';
  payload: unknown;
  createdAt: string;        // ISO
  status: 'pending' | 'syncing' | 'error';
  error?: string;
  retries: number;
};
```

- Los eventos se muestran de inmediato en la hoja de partido (UI optimista).
- El marcador local se calcula con los eventos locales + los del servidor.
- El badge del header muestra `N cambios pendientes`.
- El Sync Center lista los pendientes, permite reintentar y descartar (con confirmación).

## 3. Push

Cuando vuelve la conexión (evento `online`, intervalo o botón manual):

```
POST /api/sync/push
{
  "matchId": "...",
  "baseVersion": 7,
  "events": [ ... ],
  "finalize": true
}
```

El servidor:

1. Valida que el partido exista y que el árbitro tenga permiso.
2. Verifica `client_uuid` para no duplicar.
3. Valida jugador/equipo/tipo/minuto.
4. Aplica los eventos en orden.
5. Si `finalize`, recalcula marcador, cambia estado y actualiza la tabla.
6. Responde con el partido canónico y el resultado por evento.

Respuesta:

```json
{
  "match": { "...": "..." },
  "results": [
    { "clientUuid": "abc", "status": "applied" },
    { "clientUuid": "def", "status": "duplicate" }
  ],
  "conflicts": []
}
```

## 4. Conflictos

| Código | Cuándo | Acción |
|---|---|---|
| `MATCH_FINALIZED` | Llegan eventos a un partido ya finalizado | Guardar en Sync Center; el organizador decide reabrir |
| `DUPLICATE` | `client_uuid` ya existe | Marcar como sincronizado |
| `INVALID_PLAYER` | Jugador no pertenece al equipo | Mostrar error; permitir corregir |
| `VERSION_MISMATCH` | El partido cambió en el servidor | Refrescar y reintentar |
| `FORBIDDEN` | El árbitro no tiene el partido | Descartar y avisar |

El Sync Center muestra el conflicto con contexto y acciones: **Reintentar**, **Descartar**, **Pedir revisión**.

## 5. Estados visuales

Un chip global en el header:

- **En línea · Sincronizado hace 2 min**
- **Sincronizando…**
- **Sin conexión · 3 cambios pendientes**
- **Error de sync · Reintentar**

Además:

- Banner en la hoja de partido: “Estás trabajando offline; los eventos se guardarán en el dispositivo.”
- Toast al recuperar conexión: “3 cambios sincronizados.”
- Página `/sincronizacion` con historial y pendientes.

## 6. Autenticación offline

- El access token se guarda en memoria y se renueva con refresh token httpOnly.
- Para permitir el arbitraje sin red, el access token tiene una vigencia de 8 h (suficiente para una jornada).
- Si el token expira sin conexión, la app pasa a **modo lectura**: se puede consultar el partido, pero no registrar.
- Al reconectar, se refresca la sesión y se habilitan las escrituras.
- El refresh token nunca se guarda en `localStorage`.

> Esta es una decisión consciente para el alcance del proyecto; se documenta en el README de seguridad.

## 7. PWA

- **Manifest:** nombre, iconos 192/512, maskable, `display: standalone`, `start_url`, `scope`, shortcuts (“Mis partidos”, “Tabla”).
- **Service Worker (Workbox):**
  - Precache del app shell.
  - `NetworkFirst` para `/api` con timeout de 3 s y fallback a cache.
  - `CacheFirst` para assets e imágenes.
  - `navigateFallback` a `index.html`.
- **Instalación:** botón con `beforeinstallprompt`; instrucciones para iOS; detectar `appinstalled`.
- **Actualización:** si hay un SW nuevo, mostrar “Nueva versión disponible — Actualizar”.
- **Scope:** si el equipo usa `/<slug>/`, el manifest, el SW y el router se configuran con ese prefijo.

## 8. Pruebas

- Unitarias: cálculo de marcador, tabla, validación de eventos, idempotencia.
- E2E (Playwright):
  1. Login.
  2. Abrir partido.
  3. `context.setOffline(true)`.
  4. Registrar gol y tarjeta.
  5. Verificar badge de pendientes.
  6. `context.setOffline(false)`.
  7. Verificar sync y tabla actualizada.
- Manual: DevTools → Network → Offline; y modo avión en el celular.
