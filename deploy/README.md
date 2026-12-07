# Silbato · despliegue en el EC2 compartido

Este proyecto convive con TaskPilot y Cronos detrás del Nginx edge del EC2.
Producción se publica en `/front3/` y `/front3/api/` del dominio compartido.
El stack `silbato-test` es aislado, usa una base MySQL propia y Jenkins lo elimina
al terminar la validación; no publica puertos del host.

## Convenciones

| Recurso | Producción | Test |
|---|---|---|
| Compose project | `silbato` | `silbato-test` |
| Red Docker | `edge` + `shared-db` | `silbato-test-net` interna |
| Base de datos | MySQL compartido `silbato` | MySQL aislado `silbato_test` |
| Ruta | `https://proyectos-ec2.duckdns.org/front3/` | solo red interna de Docker |
| Puertos de contenedores en host | ninguno | ninguno |

Solo Nginx publica 80/443. Los servicios de aplicación usan `expose` y redes
Docker internas; MySQL nunca publica 3306 en el host.

## 1. Variables

En Jenkins se guardan dos archivos Secret file, nunca en Git:

```bash
silbato-env       # configuración de producción contra shared-mysql
silbato-test-env  # secretos y base propios del stack de pruebas
```

El pipeline inyecta la credencial como `--env-file`; el archivo real no se copia
al repositorio ni se muestra en los logs.

Producción usa `docker-compose.prod.yml` y el MySQL compartido en la red
`shared-db`. Pruebas usan `docker-compose.yml`, que crea su propia base en un
volumen separado y no toca los datos de producción.

## 2. Levantar el stack

Pruebas (normalmente lo ejecuta Jenkins):

```bash
docker compose --env-file silbato-test.env -p silbato-test up -d --build
```

Producción (Jenkins usa la credencial `silbato-env`):

```bash
docker compose --env-file silbato.env -p silbato -f docker-compose.prod.yml up -d --build
```

En test, `RUN_SEED=true` carga los usuarios de demostración con contraseñas
proporcionadas por `SEED_*` en la credencial `silbato-test-env`. Producción usa
`RUN_SEED=false` y no ejecuta el seed.

El entrypoint del servicio aplica `prisma migrate deploy` al arrancar.

## 3. Nginx / HTTPS

El Nginx edge compartido ya publica la ruta `/front3/` y enruta `/front3/api/`
al servicio Silbato. El pipeline recarga Nginx tras el despliegue y verifica
HTML, JS, CSS y `/front3/api/health` mediante HTTPS.

## 4. Flujo de ramas y Jenkins

El flujo requerido es `main` (inicial) → `develop` → PR → `test` → PR → `prod`:

1. Push a `develop`: Jenkins ejecuta instalación, pruebas y build sin despliegue.
2. PR `develop` → `test`: Jenkins prueba y despliega el stack aislado `silbato-test`.
3. PR `test` → `prod`: Jenkins construye y actualiza producción, y verifica HTTPS.
4. `main` conserva la entrega inicial; no se usa como ambiente de despliegue.

Credenciales requeridas en Jenkins:

| ID | Tipo | Contenido |
|---|---|---|
| `silbato-env` | Secret file | Variables y secretos de producción |
| `silbato-test-env` | Secret file | Secretos y DB aislados de pruebas |
| `gio-token` | Username/password | Checkout y webhook GitHub de Silbato |

El pipeline ejecuta `docker compose` desde el workspace del job, por lo que los
Dockerfiles y contextos `client/` y `service/` siempre están disponibles.

## 5. Rollback

```bash
git checkout <commit-anterior>
docker compose --env-file silbato.env -p silbato -f docker-compose.prod.yml up -d --build
```

El volumen de producción de MySQL es compartido con los otros proyectos; no
ejecutes `down -v` ni limpies ese volumen.

## 6. Checklist para el compañero de infraestructura

- [x] EC2, Docker, Jenkins, Nginx edge, DuckDNS y Certbot.
- [x] Producción de Silbato tras Nginx en `/front3/` con HTTPS.
- [x] Variables de producción/test y credencial Git configuradas en Jenkins.
- [ ] Confirmar por separado las reglas del Security Group de AWS.
