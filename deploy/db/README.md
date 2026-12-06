# Base de datos · Silbato

El esquema vive en [`../../service/prisma/schema.prisma`](../../service/prisma/schema.prisma)
y las migraciones versionadas en [`../../service/prisma/migrations`](../../service/prisma/migrations).
Prisma es la única fuente de verdad para no mantener dos definiciones del modelo.

## Crear la base local

```sql
CREATE DATABASE silbato CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'silbato'@'localhost' IDENTIFIED BY 'silbato';
GRANT ALL PRIVILEGES ON silbato.* TO 'silbato'@'localhost';

-- Prisma necesita crear una base shadow para `migrate dev`
GRANT CREATE, DROP, ALTER, REFERENCES, INDEX ON *.* TO 'silbato'@'localhost';
FLUSH PRIVILEGES;
```

## Migrar y sembrar

```bash
cd service
npx prisma migrate dev       # desarrollo
npx prisma migrate deploy    # test / producción
npx prisma db seed
```

## Modelo

| Dominio | Tablas |
|---|---|
| Seguridad | `Role`, `User`, `RefreshToken`, `AuditLog` |
| Catálogos | `Category`, `Venue`, `EventType`, `MatchStatus`, `SanctionType` |
| Liga | `Tournament`, `Team`, `Player` |
| Partido | `Match`, `MatchEvent`, `Sanction` |

Puntos clave:

- `MatchEvent.clientUuid` es único: garantiza idempotencia en la sincronización offline.
- `Team` y `Player` usan borrado lógico (`deletedAt`) para no romper estadísticas históricas.
- `Match.version` se incrementa con cada cambio para detectar desfases.
- La tabla de posiciones se calcula en el servidor a partir de partidos finalizados, no se almacena duplicada.

## Credenciales del seed

| Rol | Correo | Contraseña |
|---|---|---|
| Superadmin | `admin@silbato.mx` | `Admin123!` |
| Organizador | `organizador@silbato.mx` | `Organiza123!` |
| Árbitro | `arbitro@silbato.mx` | `Arbitro123!` |
| Manager | `manager@silbato.mx` | `Manager123!` |

> Cambiar estas contraseñas antes de cualquier entrega pública.
