# Guion de demo — Silbato (3 minutos)

## Preparación

- Torneo “Liga UTEZ 2026” con 4 equipos y fixture generado.
- Árbitro asignado al partido `Águilas vs Tigres`.
- Celular con la PWA instalada y sesión iniciada como árbitro.
- Laptop con sesión de organizador y la tabla abierta.
- Jenkins con los pipelines de test y prod visibles.

## Guion

### 0:00 — Contexto (20 s)

> “Las ligas amateur manejan el fixture en Excel y las hojas de partido en papel. Cuando no hay señal en la cancha, el resultado se captura hasta el otro día y la tabla queda desactualizada. Silbato resuelve justo eso.”

### 0:20 — Organizador (40 s)

1. Iniciar sesión como organizador.
2. Abrir el torneo y mostrar equipos, fixture y tabla.
3. Mostrar que el partido está asignado al árbitro.
4. Mencionar los catálogos administrables (categorías, sedes, tipos de evento).

### 1:00 — Árbitro, sin conexión (70 s)

1. Abrir la PWA en el celular (icono instalado, no navegador).
2. Entrar al partido asignado.
3. Activar **modo avión**.
4. Mostrar el indicador “Sin conexión”.
5. Registrar:
   - Gol de Águilas (minuto 12).
   - Tarjeta amarilla a Tigres (minuto 20).
   - Gol de Tigres (minuto 33).
6. Mostrar el marcador 1–1 y el badge “3 cambios pendientes”.
7. Finalizar el partido sin conexión.

### 2:10 — Sincronización (30 s)

1. Desactivar modo avión.
2. Mostrar “Sincronizando…” y luego “3 cambios sincronizados”.
3. En la laptop, refrescar la tabla: Águilas y Tigres con 1 punto, goles a favor/en contra actualizados.
4. Mostrar goleadores y tarjetas.

### 2:40 — Cierre técnico (20 s)

1. Mostrar Jenkins: pipeline de test y pipeline de prod en verde.
2. Mostrar la URL `https://...` con candado.
3. Cerrar:

> “Todo corre en Docker sobre el EC2 del equipo, con Nginx, HTTPS y pipelines separados. Y el flujo crítico funciona sin internet.”

## Puntos que conviene mencionar

- **Seguridad:** JWT, refresh token httpOnly, RBAC, validación de DTOs y auditoría.
- **Idempotencia:** si el árbitro reintenta, no se duplican goles.
- **Conflicto:** si el partido ya se finalizó, el evento queda en el Sync Center; no se pierde.
- **PWA:** instalable, con manifest, service worker y estado offline visible.
- **Roles:** SuperAdmin, Organizador, Árbitro y Manager.

## Plan B si falla la red o el celular

- Usar dos pestañas del navegador: una como árbitro, otra como organizador.
- DevTools → Network → Offline en la pestaña del árbitro.
- Si falla la sincronización, mostrar el Sync Center y el botón “Reintentar”.
- Si falla el proyector, mostrar el video grabado de la demo.
