# Silbato · despliegue en el EC2 compartido

Este proyecto está preparado para convivir con otros dos proyectos en el mismo
EC2 sin colisiones de nombres ni de puertos.

## Convenciones

| Recurso | Valor |
|---|---|
| Compose project | `silbato` |
| Red Docker | `silbato-net` |
| Contenedores | `silbato-db`, `silbato-api`, `silbato-web` |
| Volumen MySQL | `silbato-db-data` |
| Base de datos | `silbato` |
| Usuario MySQL | `silbato` |
| Dominio | `silbato.duckdns.org` |
| Puerto público | solo 80/443 del Nginx compartido |

Los contenedores **no publican puertos** (`expose` únicamente). El Nginx edge
compartido es el único que escucha 80/443 y hace proxy hacia `silbato-web:80` y
`silbato-api:3000`.

## 1. Variables

En el servidor (o como credencial `silbato-env` en Jenkins):

```bash
cp .env.example .env
# Editar secretos reales
```

El pipeline escribe el `.env` desde la credencial de Jenkins; nunca se sube al repo.

## 2. Levantar test

```bash
docker compose -p silbato up -d --build
docker compose -p silbato ps
docker compose -p silbato exec service npx prisma migrate deploy
```

Para cargar la demo la primera vez:

```bash
docker compose -p silbato exec -e RUN_SEED=true service npx ts-node prisma/seed.ts
```

## 3. Nginx compartido

El edge Nginx debe estar en la red `silbato-net`:

```bash
docker network connect silbato-net <edge-nginx-container>
docker cp deploy/nginx/silbato.conf <edge-nginx-container>:/etc/nginx/conf.d/silbato.conf
docker exec <edge-nginx-container> nginx -t
docker exec <edge-nginx-container> nginx -s reload
```

Certificado:

```bash
sudo certbot --nginx -d silbato.duckdns.org
```

## 4. Promover a producción

El flujo del equipo es `develop → test → main → prod`:

1. Merge a `develop`, Jenkins despliega el ambiente de test.
2. Validación manual / smoke test.
3. Merge a `main`, Jenkins despliega producción manteniendo la misma base.
4. Verificar `https://silbato.duckdns.org/api/health`.

## 5. Rollback

```bash
docker compose -p silbato down
git checkout <commit-anterior>
docker compose -p silbato up -d --build
```

El volumen `silbato-db-data` no se elimina con `down`, por lo que los datos
persisten entre despliegues. Usar `down -v` solo en un entorno de prueba.
