# Silbato — Cliente

PWA en React 19 + Vite + TypeScript + Tailwind CSS 4 para gestionar ligas amateur y registrar partidos sin conexión.

## Requisitos

- Node.js 22+
- Backend de Silbato corriendo (por defecto en `http://localhost:3100`)

## Desarrollo

```bash
npm install
npm run dev       # http://localhost:5173
```

Vite redirige `/api` al backend en el puerto `3100`. Si tu backend usa otro puerto, ajusta `server.proxy` en `vite.config.ts`.

## Scripts

| Script            | Descripción                                      |
| ----------------- | ------------------------------------------------ |
| `npm run dev`     | Servidor de desarrollo con HMR                   |
| `npm run build`   | Type-check y build de producción + Service Worker |
| `npm run preview` | Sirve `dist/` en `http://localhost:4173`         |
| `npm run lint`    | Oxlint                                           |

## PWA y modo cancha

- `vite-plugin-pwa` genera el manifest y precachea la app (Workbox).
- El instalador del navegador queda disponible al abrir la app con HTTPS o en `localhost`.
- Los datos de torneos, partidos y catálogos se guardan en IndexedDB (Dexie) para consultarlos sin señal.
- Los eventos de partido se encolan en una **outbox** con `client_uuid` y se envían al volver la conexión desde el Centro de sincronización.
- El indicador de conexión y el aviso “Modo cancha” son visibles en toda la app.

Para probar el comportamiento offline de producción:

```bash
npm run build
npm run preview
```

Abre `http://localhost:4173`, navega una vez con red y luego usa DevTools → Network → Offline y recarga.

## Estructura

```text
src/
  components/   UI, layout, marca y estados de conexión
  lib/          API, auth, Dexie, sincronización y utilidades
  pages/        Login, panel, torneos, partidos, planilla, sync y admin
  App.tsx       Rutas y guards por rol
```
