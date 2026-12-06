# Silbato · despliegue en el EC2 compartido

Este proyecto está preparado para convivir con otros dos proyectos en el mismo
EC2 sin colisiones de nombres ni de puertos. El stack se puede levantar dos
veces con prefijos distintos (`silbato` para producción y `silbato-test` para
pruebas).

## Convenciones

| Recurso | Producción | Test |
|---|---|---|
| Compose project | `silbato` | `silbato-test` |
| Red Docker | `silbato-net` | `silbato-test-net` |
| Contenedores | `silbato-db`, `silbato-api`, `silbato-web` | `silbato-test-db`, `silbato-test-api`, `silbato-test-web` |
| Volumen MySQL | `silbato-db-data` | `silbato-test-db-data` |
| Base de datos | `silbato` | `silbato` (contenedor separado) |
| Dominio | `silbato.duckdns.org` | `test-silbato.duckdns.org` |
| Puerto público | solo 80/443 del Nginx compartido | solo 80/443 del Nginx compartido |

Los contenedores **no publican puertos** (`expose` únicamente). El Nginx edge
compartido es el único que escucha 80/443 y hace proxy hacia `silbato-web:80`,
`silbato-api:3000` y sus equivalentes de test.

## 1. Variables

En el servidor (o como credencial `silbato-env` en Jenkins):

```bash
cp .env.example .env
# Editar secretos reales:
#   JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
#   CORS_ORIGIN=https://silbato.duckdns.org
#   DATABASE_URL=mysql://silbato:<password>@db:3306/silbato
```

El pipeline escribe el `.env` desde la credencial de Jenkins; nunca se sube al repo.

### MySQL: contenedor propio o compartido

Por defecto el compose levanta su propio MySQL (`silbato-db`) en una red
interna, sin publicar el 3306. Es la opción más simple y aísla los datos de los
otros proyectos.

Si el equipo acuerda **un solo MySQL compartido** en el EC2:

1. Cambia `DATABASE_URL` en la credencial para apuntar al host compartido.
2. Elimina el servicio `db` y el `depends_on` del servicio `service` en
   `docker-compose.yml` (o usa un archivo override acordado con el equipo).
3. Crea la base `silbato` y el usuario con `deploy/db/init/01-database.sql`.

## 2. Levantar el stack

Producción:

```bash
docker compose -p silbato up -d --build
docker compose -p silbato exec -T service npx prisma migrate deploy
```

Test (mismo compose, nombres y redes separados):

```bash
STACK_NAME=silbato-test docker compose -p silbato-test up -d --build
docker compose -p silbato-test exec -T service npx prisma migrate deploy
```

Para cargar la demo la primera vez (solo test o la primera puesta en marcha):

```bash
docker compose -p silbato exec -e RUN_SEED=true service npx ts-node prisma/seed.ts
```

> El entrypoint del servicio aplica `prisma migrate deploy` al arrancar. El
> comando explícito de arriba sirve para verificar el resultado en el pipeline.

## 3. Nginx compartido

El edge Nginx debe estar conectado a la red de cada stack:

```bash
docker network connect silbato-net <edge-nginx-container>
docker network connect silbato-test-net <edge-nginx-container>
docker cp deploy/nginx/silbato.conf <edge-nginx-container>:/etc/nginx/conf.d/silbato.conf
docker cp deploy/nginx/silbato-test.conf <edge-nginx-container>:/etc/nginx/conf.d/silbato-test.conf
docker exec <edge-nginx-container> nginx -t
docker exec <edge-nginx-container> nginx -s reload
```

Certificados (DuckDNS apuntando a la IP elástica del EC2):

```bash
sudo certbot --nginx -d silbato.duckdns.org
sudo certbot --nginx -d test-silbato.duckdns.org
```

## 4. Flujo de ramas y Jenkins

El flujo del equipo es `develop → test → main → prod`:

1. Merge a `develop`: Jenkins corre install, tests y build (integración).
2. Merge de `develop` a `test`: Jenkins levanta `silbato-test` y hace smoke
   test en `https://test-silbato.duckdns.org/api/health`.
3. Validación manual del ambiente de test.
4. Merge de `test` a `main`: Jenkins valida instalación, tests y build.
5. Merge de `main` a `prod`: Jenkins levanta `silbato` y hace smoke test en
   `https://silbato.duckdns.org/api/health`.

Credencial requerida en Jenkins:

| ID | Tipo | Contenido |
|---|---|---|
| `silbato-env` | Secret file | El `.env` de producción/test con secretos reales |

El pipeline ejecuta `docker compose` desde el workspace del job, por lo que los
Dockerfiles y contextos `client/` y `service/` siempre están disponibles.

## 5. Rollback

```bash
git checkout <commit-anterior>
docker compose -p silbato up -d --build
```

El volumen de MySQL no se elimina con `down`, por lo que los datos persisten
entre despliegues. Usar `down -v` solo en el ambiente de test.

## 6. Checklist para el compañero de infraestructura

- [ ] Crear los registros DuckDNS `silbato` y `test-silbato` apuntando al EC2.
- [ ] Abrir solo 80/443 en el Security Group (8080/3306 solo si el equipo los usa).
- [ ] Instalar Docker, Docker Compose y Jenkins en el EC2.
- [ ] Instalar/ejecutar el Nginx edge y conectarlo a `silbato-net` y `silbato-test-net`.
- [ ] Crear la credencial `silbato-env` con secretos reales y `CORS_ORIGIN` correcto.
- [ ] Ejecutar el seed una sola vez en test y verificar los 4 usuarios demo.
- [ ] Emitir certificados con certbot y comprobar HTTPS + `/api/health`.
