# Tasks

> Orden global de trabajo entre repos: ver `checklist.md` en esta carpeta. La Fase 0 (migración del juego) vive en el repo privado snake-game: `openspec/changes/migrate-esm-vite/`.
> Las tareas `[usuario]` las hace el usuario (cuentas externas); Claude prepara los comandos y espera confirmación.
> Rama de trabajo: `features/monorepo-deployment`.

## 1. API: health, CORS y contenedor

- [x] 1.1 Agregar `GET /health` en `snake-api/app.js` antes del router `/adventures`, sin autenticación, que responda `{ status: 'ok', db: <connected|connecting|disconnected> }` según `mongoose.connection.readyState`; verificar con `curl localhost:3000/health` (200) y que `GET /adventures` sin token sigue en 401
- [x] 1.2 CORS configurable: `cors({ origin: CORS_ORIGINS.split(',').map(s => s.trim()) })` si `CORS_ORIGINS` existe, y `cors()` si no; verificar con `curl -H "Origin: https://otro.example" -I` (sin `Access-Control-Allow-Origin`) y con un origen permitido (con la cabecera)
- [x] 1.3 Crear `snake-api/Dockerfile` (`node:22-alpine`, `npm ci --omit=dev`, `USER node`, `EXPOSE 3000`, `CMD ["node","app.js"]`) y `snake-api/.dockerignore` (`node_modules`, `.env`, `scripts/`, `routes/route.rest`); verificar que `docker build -t snake-api snake-api` termina y que la imagen no contiene `.env`
- [x] 1.4 Crear `docker-compose.yml` en la raíz con `mongo` (volumen `mongo-data`, puerto 27017) y `api` (build `./snake-api`, `env_file: snake-api/.env`, `DATABASE_URL=mongodb://mongo:27017/snakeDb`, puerto 3000, `depends_on: mongo`); verificar que tras `docker compose up -d` `/health` responde `db: connected`
- [x] 1.5 Documentar `CORS_ORIGINS`, `/health` y Docker en `snake-api/README.md`, y eliminar `snake-api/.deployment`; verificar que el README describe los comandos ejecutados en 1.3 y 1.4

## 2. Editor: landing, sesión compartida y proxy

- [x] 2.1 `app.config.ts`: agregar `cacheLocation: 'localstorage'` y `useRefreshTokens: true` a `provideAuth0`; verificar que login y logout siguen funcionando y que `npm test` pasa
- [x] 2.2 Rediseñar `components/home/` como landing: sin sesión, solo el botón "Iniciar sesión con Google" (`AuthService.login`); con sesión, tres tarjetas ("Jugar aventura aleatoria" → `<a href="/play/?mode=random">`, "Elegir aventura" → `<a href="/play/">`, "Ir al editor" → `routerLink="/Adventures"`), con OnPush, signals o `async` pipe y Bootstrap 5. Verificar a mano (spec landing-auth) y que `home.component.spec.ts` pasa; agregar un spec que compruebe que sin sesión no se muestran las tarjetas (stub de `AuthService` en `src/testing/test-setup.ts`)
- [x] 2.3 Agregar `engineUrl` a `environment.ts` (módulo fuente del dev server de Vite vía proxy, p. ej. `/play/src/motor/index.js`) y a `environment.prod.ts` (`/play/engine/snake-engine.js`); verificar que `npm run build` compila
- [x] 2.4 Crear `src/proxy.conf.json` (`/play` → `http://localhost:5173`, `ws: true`, `changeOrigin: true`) y referenciarlo en `angular.json` (`serve.options.proxyConfig`); verificar que con el juego en `npm run dev`, `http://localhost:4200/play/` muestra el selector
- [x] 2.5 Crear `staticwebapp.config.json` (copiado a la raíz del build vía `assets` de `angular.json`):
  - `navigationFallback.rewrite: /index.html` con `exclude: ["/play/*", "/assets/*", "*.{js,css,map,json,png,jpg,svg,ico,wav,mp3,woff2}"]`;
  - rutas `/play/config.json` y `/play/engine/*` con `Cache-Control: no-cache`;
  - `globalHeaders` (`X-Content-Type-Options`, `Referrer-Policy`, CSP que permita `https://*.auth0.com`, la API y `cdn.auth0.com` si el juego aún lo usa).

  Verificar que el archivo aparece en `dist/snake-manager/browser/`.
- [x] 2.6 Eliminar `snake-manager/azure-pipelines.yml`; verificar que no quedan referencias (`grep -r azure-pipelines`)

## 3. Editor: punto de integración del motor

- [x] 3.1 Copiar `snake-engine.d.ts` del release del juego (Fase 0 de snake-game) a `snake-manager/src/app/engine/snake-engine.d.ts`. Si aún no existe, escribirlo según la spec engine-integration (`VERSION_API`, `montarJuego`, `crearPreview` y sus handles); verificar que `npm run lint` y `tsc` pasan sin `any`
- [x] 3.2 Crear `src/app/engine/engine-loader.service.ts`:
  - `load(): Promise<SnakeEngine>` con `import(/* @vite-ignore */ environment.engineUrl)` memorizado;
  - verificación de la versión mayor de `VERSION_API` contra la constante `ENGINE_API_MAJOR`;
  - error tipado si falla.

  Verificar con un spec Vitest que simula el import (éxito, versión incompatible, fallo de red) y que dos llamadas devuelven la misma promesa.
- [x] 3.3 Documentar el contrato del motor y su actualización (cuando cambia la versión mayor) en `CLAUDE.md` del monorepo; verificar que la sección existe

## 4. Armado del sitio y prueba local como producción

- [x] 4.1 Crear `scripts/assemble-site.sh <angular-dist> <game-dist> <out>`: copia Angular a `<out>/`, el juego a `<out>/play/` y, si se pasan las variables `API_URL`, `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID` y `AUTH0_AUDIENCE`, escribe `<out>/play/config.json`. Falla si falta `index.html` en alguno de los dos dists. Verificar ejecutándolo sobre los builds locales
- [x] 4.2 Probar con `npx @azure/static-web-apps-cli start site`: la recarga en `/Adventures/Edit/<id>` funciona, `/play/` sirve el juego, `/play/no-existe.js` da 404 y `/play/config.json` llega con `no-cache`
- [x] 4.3 [usuario] En la app Auth0 de **desarrollo** del editor, agregar a Allowed Callback/Logout URLs y Web Origins: `http://localhost:4200`, `http://localhost:4200/play/`, `http://localhost:4280`, `http://localhost:4280/play/`; activar Refresh Token Rotation; en la API (`snake-development-api-endpoint`) activar **Allow Offline Access** (sin eso no se emite refresh token)
- [x] 4.4 Verificación integrada local: login en `:4200`, "Elegir aventura" abre `/play/` **sin volver a pedir login**, "Jugar aleatoria" arranca, "Ir al editor" lista y guarda aventuras, y el logout cierra ambas
- [x] 4.5 Actualizar `README.md` del monorepo ("Run everything locally": docker compose + `npm run dev` del juego + `npm start`; modo como producción) y `CLAUDE.md` (topología de origen único, proxy, landing); verificar siguiendo el README desde cero

## 7. Jugar dentro del editor

- [x] 7.1 [juego] `ManejadorJuego.pausar()` y `VERSION_API` 1.1.0, con prueba; copiar el `.d.ts` nuevo al editor
- [x] 7.2 `GamePlayerService` + `components/game-player/`: pantalla completa en el clic, montaje con `EngineLoaderService`, pausa al salir de pantalla completa, destrucción al salir o cambiar de ruta; specs con motor simulado
- [x] 7.3 Inicio con dos tarjetas y `components/published-list/` (`GET /adventures` paginado, "Cargar más", "Jugar", aviso en vertical); specs
- [x] 7.4 Sesión sin tokens: recarga al volver del historial e interceptor que cierra la sesión local y avisa; specs
- [x] 7.5 `assemble-site.sh` sin páginas del juego ni `config.json`, redirecciones de `/play/` en `staticwebapp.config.json`; verificar con el emulador
- [x] 7.6 [usuario] Recorrido en `:4200`: aleatoria y una del listado en pantalla completa, Esc → pausa → volver, salir al listado, "atrás" durante el juego, cerrar sesión y retroceder (reemplaza el recorrido de 2.2 y 4.4)

## 5. Infraestructura en Azure

- [x] 5.1 Crear `infra/main.bicep` con parámetros `location`, `apiImage`, `oauthDomain`, `oauthAudience`, `oauthAllowedClients`, `corsOrigins` y `databasePassword` (`@secure`). Recursos:
  - cluster Azure DocumentDB de capa gratuita y firewall para servicios de Azure;
  - Container Apps managed environment (consumo, sin `appLogsConfiguration`);
  - Container App `snake-api` (ingress externo 3000, 0.25 vCPU / 0.5 Gi, `minReplicas 0` / `maxReplicas 1`, secreto `database-url`, probes liveness y readiness en `/health`);
  - Static Web App `sku Free`.

  Outputs: FQDN de la API, hostname del SWA. Verificar con `az bicep build --file infra/main.bicep` sin errores.
- [x] 5.2 Escribir `infra/README.md` con los pasos únicos y sus comandos exactos: `az login`, `az group create`, `az deployment group create`, app registration + federated credential (`repo:MisterSnake@36684081/snake-manager-monorepo@1492868726:ref:refs/heads/main`) + rol Contributor sobre el RG, deployment token del SWA, secretos y variables de GitHub, Auth0 de producción, base de datos y alerta de presupuesto. Verificar que cada paso tiene su comando o una ruta en un portal
- [x] 5.3 [usuario] Elegir la contraseña del administrador de la base y guardarla; tras 5.4, verificar en el portal que el cluster es **Free tier** y que `/health` responde `db: connected`
- [x] 5.4 [usuario] Ejecutar el despliegue de `infra/` (`az deployment group create`), con una imagen inicial `ghcr.io/mistersnake/snake-api:latest` publicada a mano o la primera de CI. Anotar la URL de la API y la del SWA
- [x] 5.5 [usuario] Auth0 producción: en la app del editor (`1vDkx7VG...`), agregar la URL del SWA a callbacks, logout y web origins; activar Refresh Token Rotation; confirmar que la API `https://snake-test-api-endpoint` tiene acceso y **Allow Offline Access**
- [x] 5.6 [usuario] Configurar la identidad OIDC y los secretos de GitHub del monorepo: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `SWA_DEPLOYMENT_TOKEN` y `GAME_REPO_TOKEN` (fine-grained PAT de solo lectura de Contents en snake-game, con expiración). Variables: `API_URL` (smoke test), `AZURE_RESOURCE_GROUP`, `CONTAINERAPP_NAME`
- [x] 5.7 [usuario] Crear una alerta de presupuesto de 1 USD en la suscripción
- [x] 5.8 Actualizar `environment.prod.ts` (`baseUrl` = URL de la API en Container Apps) y `CORS_ORIGINS` del Container App (URL del SWA), y reemplazar en `connect-src` de `staticwebapp.config.json` la URL antigua de la API por la nueva; verificar que `npm run build` compila

## 6. CI/CD con GitHub Actions

- [x] 6.1 `.github/workflows/ci.yml`: en `pull_request` y `push`, con `dorny/paths-filter` o `paths`.
  - Job `manager` (Node 22, `npm ci`, `npm run lint`, `npm test -- --watch=false`, `npm run build`).
  - Job `api` (`npm ci`, `docker build`, service container `mongo:7`, `docker run` con `DATABASE_URL` hacia el service y variables OAUTH ficticias, `curl --retry` a `/health` = 200).
  - `permissions: contents: read`.

  Verificar con un PR de prueba en verde.
- [x] 6.2 `.github/workflows/deploy-api.yml`: `push` a `main` con `paths: snake-api/**` + `workflow_dispatch`; `permissions: id-token: write, packages: write, contents: read`; `docker/login-action` a GHCR, build y push de `:<sha>` y `:latest`, `azure/login` (OIDC), `az containerapp update --image ...:<sha>` y smoke test de `/health` con reintentos (arranque en frío); `concurrency: deploy-api`. Verificar con un merge que cambie la API y la revisión nueva en Azure
- [x] 6.3 Hacer pública la imagen en GHCR (configuración del paquete) para que el Container App la descargue sin credenciales. [usuario] si la UI lo requiere. Verificar con `docker pull ghcr.io/mistersnake/snake-api:latest` sin login
- [x] 6.4 `.github/workflows/deploy-web.yml`: `push` a `main` con `paths: snake-manager/**, scripts/assemble-site.sh`, `repository_dispatch: types: [game-released]` y `workflow_dispatch` (input `game_tag`). Pasos:
  1. build de Angular;
  2. `gh release download <tag|latest> --repo MisterSnake/snake-game --pattern snake-game-dist.zip` con `GH_TOKEN: ${{ secrets.GAME_REPO_TOKEN }}` (tag = `client_payload.tag`, `inputs.game_tag` o el último);
  3. unzip;
  4. `scripts/assemble-site.sh`;
  5. `Azure/static-web-apps-deploy@v1` (`action: upload`, `app_location: site`, `skip_app_build: true`, `azure_static_web_apps_api_token`).

  `concurrency: deploy-web`. Verificar con un `workflow_dispatch` y el sitio actualizado.
- [x] 6.5 [usuario] En el repo snake-game, crear el secreto `MONOREPO_DISPATCH_TOKEN` (fine-grained PAT con Contents read/write sobre snake-manager-monorepo). Verificar que un release del juego dispara `deploy-web`
- [x] 6.6 Verificación end-to-end en Azure: `/health` = 200 en la URL de la API; en la URL del SWA, el mismo recorrido de 4.4; recarga en rutas profundas; cabeceras de seguridad presentes (`curl -I`)
- [x] 6.7 Actualizar `README.md` (sección "Deploy": arquitectura, workflows, rollback) y `CLAUDE.md` (CI ahora en GitHub Actions; la línea sobre `azure-pipelines.yml` se quita); verificar que no queda documentación del pipeline viejo

## Workflow follow-up

- Retirar la app Auth0 separada del juego (`BXc0kNNh...`) y la URL antigua de la API (`test-api.snake-and-poisonous.xyz`) cuando el nuevo despliegue lleve unos días estable.
- Revisar en Cost Management que el costo sigue en 0 tras una semana.
- Quitar la sección "Trabajo en curso" de `CLAUDE.md` y archivar el change (`/opsx archive integrate-deployment-cicd`) cuando todo `checklist.md` esté marcado.
