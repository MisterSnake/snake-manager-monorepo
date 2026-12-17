# Design

## Context

Ver `proposal.md` para la motivación. Estado actual y restricciones:

- `snake-manager` (Angular 22, zoneless) en `:4200`; `snake-api` (Express 5) en `:3000`; el juego, servido con `http-server`, en `:8080`. Cada frontend tiene su propia app Auth0 (tenant `dev-a7qrfvf5`).
- La API ya acepta tokens de varias apps del tenant (`OAUTH_ALLOWED_CLIENTS` opcional) y todas sus rutas exigen autenticación.
- El juego vive en un repo **privado** y se publica solo como bundle minificado u ofuscado. Este monorepo es **público**: no puede contener el código del juego ni detalles de su implementación.
- Restricción de costo: **todo gratuito** (SWA Free, cuota gratuita de Container Apps, capa gratuita de Azure DocumentDB, GHCR público, GitHub Actions).
- El juego se migra a ES modules + Vite en su propio repo (change `migrate-esm-vite` en snake-game). De esa migración este change consume tres cosas: un `dist/` desplegable bajo `/play/`, un `config.json` leído en tiempo de ejecución y la librería `engine/snake-engine.js` con sus tipos.

## Goals / Non-Goals

**Goals:**
- Un solo origen público para el editor y el juego, con una sola sesión.
- Mismo build desplegable en local y en Azure: solo cambia la configuración.
- Despliegues automáticos, reproducibles y con costo cero.
- Dejar listo el punto de integración del motor en el editor (tipos + carga).

**Non-Goals:**
- Implementar los previews de gráficas o "levantar mapa" desde el editor.
- Dominio personalizado (es opcional y se puede agregar después en el SWA y en Container Apps).
- Entornos de preview por PR (las URL de callback de Auth0 cambian en cada PR).
- Migrar datos: la base de producción ya usa la colección `adventures`.

## Decisions

### D1. Topología: Static Web App Free (sitio) + Container Apps de consumo (API) + Azure DocumentDB
- **SWA Free** sirve contenido estático con CDN, HTTPS y fallback de navegación, gratis.
- **Container Apps** en consumo con `minReplicas: 0` queda dentro de la cuota gratuita mensual (180k vCPU-s, 360k GiB-s, 2M requests) con 0.25 vCPU / 0.5 Gi. El costo es un arranque en frío de unos segundos.
- **Azure DocumentDB** (antes Cosmos DB for MongoDB vCore), capa gratuita: compatible con MongoDB, 32 GB, en la misma suscripción y región que la API. Lo crea `infra/main.bicep` (`compute.tier: Free`).
- Alternativas descartadas:
  - **App Service F1**: 60 min de CPU/día, sin "always on" y sin contenedores en Free.
  - **Container App sirviendo también el sitio**: pierde el CDN y suma tiempo de CPU.
  - **MongoDB Atlas M0**: válido, pero con 512 MB y una cuenta aparte.
  - **Cosmos DB for MongoDB (RU)**: ordenar puede exigir índices que el modelo no tiene.

### D2. Mismo origen: el monorepo arma el sitio
SWA Free no admite backends enlazados ni que dos repos desplieguen en el mismo sitio (cada despliegue reemplaza todo el contenido). Por eso el workflow `deploy-web` del monorepo:
1. compila Angular;
2. descarga el último release del juego (asset `snake-game-dist.zip` del repo privado, con un PAT de solo lectura);
3. lo coloca en `site/play/`;
4. quita las páginas propias del juego (`index.html`, `charger.html`, `config.json`): en producción solo se publica el motor;
5. despliega `site/`.

El repo del juego dispara este workflow con `repository_dispatch: game-released` al publicar un release.

Beneficios: una sola app Auth0 y sesión compartida; el editor hace `import()` del motor sin CORS; el código fuente del juego nunca entra al repo público.

Alternativas descartadas: dos SWAs (dos orígenes y dos logins, con preview solo por iframe cruzado) o un gateway en un contenedor (pierde el CDN gratuito y suma CPU).

### D3. Auth0 unificado
En producción se juega dentro del editor (D10), con su sesión. En local, la página propia del juego usa el **clientId del editor**. Ambos configuran `cacheLocation: 'localstorage'` y `useRefreshTokens: true` con el mismo clientId, audience y scope, así que comparten la caché de tokens de auth0-spa-js en el origen. Iniciar sesión en la landing evita un segundo login en `/play/`.
- Las rutas `/` y `/play/` se registran como callback, logout y web origin en la app del editor (dev y prod).
- Se activa **Refresh Token Rotation** en Auth0.
- Riesgo de XSS con localStorage: mitigado porque la app no inserta HTML sin sanitizar (el juego escapa los nombres de aventura) y por cabeceras de seguridad en el SWA.

### D4. La API fuera del SWA, con URL absoluta y CORS restringido
El frontend llama a `environment.baseUrl`: en producción, la URL del Container App o un dominio de API. La API lee `CORS_ORIGINS` (lista separada por comas). Si no está definida, CORS queda abierto, como hoy, para no romper el entorno local.
`GET /health` responde sin autenticación (incluye el estado de la conexión a Mongo) y lo usan las probes y los smoke tests de CI.

### D5. Contrato del motor: librería ESM cargada en tiempo de ejecución
- El juego publica `/play/engine/snake-engine.js` (nombre estable, `no-cache`) y `snake-engine.d.ts`.
- El editor versiona una copia de los tipos en `snake-manager/src/app/engine/snake-engine.d.ts` y usa un `EngineLoaderService` que hace `import(/* @vite-ignore */ environment.engineUrl)` una sola vez y verifica `VERSION_API` (versión mayor).
- API pública prevista:
  - `VERSION_API: string`;
  - `montarJuego(elemento, configuracion, opciones?) → { destruir() }`: una instancia a la vez;
  - `crearPreview(canvas, definicionGrafica, opciones?) → { reproducir(), pausar(), actualizar(def), destruir() }`: muchas a la vez, con un loop de animación compartido.
- **Alternativa descartada: un iframe por preview.** Una lista de N items cargaría N copias del motor con N loops. El iframe queda como respaldo para un juego completo aislado.
- **Rendimiento en el editor:** el Angular es zoneless, así que el loop del motor no dispara detección de cambios. Los previews se pausan fuera de pantalla (`IntersectionObserver`). Nada del motor se envuelve en signals.

### D6. Configuración por entorno
- El Angular sigue con `environment*.ts` en tiempo de build (`baseUrl`, Auth0 y el nuevo `engineUrl`). Son valores públicos.
- El motor no tiene configuración propia de entorno: recibe la aventura del editor. `config.json` solo lo usa la página del juego en local.

### D7. CI/CD en GitHub Actions con OIDC
- Workflows: `ci.yml` (PR y push), `deploy-api.yml` y `deploy-web.yml` (solo `main`), con `concurrency` y `permissions` mínimos.
- Login a Azure por **federated credentials (OIDC)**: no hay secretos de larga duración de Azure.
- Imagen de la API en **GHCR público** (gratis; no hace falta ACR).
- El SWA se despliega con `Azure/static-web-apps-deploy@v1` usando su deployment token (`skip_app_build: true`).
- Se reemplaza Azure Pipelines porque ambos repos están en GitHub y así se evita mantener una conexión de servicio.

### D8. Infraestructura como código
`infra/main.bicep` crea:
- el cluster de Azure DocumentDB gratuito y su regla de firewall para servicios de Azure; la cadena de conexión se arma en la plantilla a partir de la contraseña;
- el entorno de Container Apps en consumo, sin destino de logs (Log Analytics podría tener costo);
- el Container App de la API, con secreto `database-url`, variables `OAUTH_*` y `CORS_ORIGINS`, probes en `/health` y réplicas 0–1;
- el SWA Free.

La identidad OIDC, los secretos de GitHub y Auth0 se configuran a mano con los pasos de `infra/README.md`.

### D9. Ejecución local
- `docker-compose.yml` en la raíz: `mongo` + `api`.
- El juego corre con `npm run dev` (Vite en :5173, `base: '/play/'`).
- El editor corre con `npm start` en :4200, con un proxy `/play` → :5173 (`ws: true` para el HMR), así que editor y juego comparten origen también en local.
- Modo "como producción": `scripts/assemble-site.sh` sobre ambos builds + `swa start` (:4280), que emula las reglas de `staticwebapp.config.json`.

### D10. Jugar dentro del editor
Las páginas del juego eran una segunda aplicación (otro listado, otro login). El editor pasa a mostrar el listado publicado y a montar el motor (`montarJuego`) en un contenedor a pantalla completa propio.
- La pantalla completa se pide sobre ese contenedor **en el mismo clic**, antes de descargar nada, porque el navegador exige un gesto reciente.
- Al salir de pantalla completa se llama `pausar()` (contrato 1.1.0) y se ofrece volver o salir.
- El motor captura el teclado y usa ids globales: hay una sola partida y se destruye al salir o cambiar de ruta.
- Alternativa descartada: redirigir a `/play/` (dos pantallas y un clic extra para la pantalla completa).

## Risks / Trade-offs

- [Arranque en frío de la API (escala a cero)] → El primer request tras inactividad tarda unos segundos. El editor ya muestra estados de carga. Si molesta, `minReplicas: 1` tiene costo, así que no se activa.
- [Container Apps de consumo no tiene IP de salida fija: el cluster admite conexiones desde cualquier servicio de Azure y la API usa el usuario administrador] → Contraseña larga, TLS obligatorio y cadena de conexión solo como secreto del Container App.
- [La capa gratuita no tiene respaldos y pausa el cluster tras 60 días sin conexiones] → Respaldo manual con `mongodump` si los datos importan; reanudar desde el portal.
- [El sitio depende de un release del juego para desplegar] → Si el release falla o no existe, `deploy-web` falla antes de desplegar (el sitio anterior sigue en línea). `workflow_dispatch` con `game_tag` permite fijar una versión o hacer rollback.
- [Tokens en localStorage] → Ver D3 (refresh token rotation, sin HTML sin sanitizar, CSP básica).
- [Cuotas gratuitas excedidas] → Alerta de presupuesto de 1 USD; `maxReplicas: 1`.
- [El PAT para leer el repo privado vive en un repo público] → Los secretos no se exponen a PRs de forks y los workflows que los usan solo corren en `main`. El PAT es fine-grained, de solo lectura y limitado a snake-game, con expiración.
- [Desfase entre el contrato del motor y los tipos copiados en el editor] → `VERSION_API` se verifica al cargar. Al cambiar la versión mayor, se actualiza la copia de `snake-engine.d.ts`.

## Migration Plan

1. El juego publica su primer release con el nuevo build (depende de `migrate-esm-vite`).
2. Crear la infraestructura (`az deployment group create`), configurar Auth0, OIDC y los secretos de GitHub.
3. Merge a `main`: `deploy-api` publica la API y `deploy-web` publica el sitio.
4. Verificar `/health` y el recorrido completo en la URL del SWA.
5. Actualizar `environment.prod.ts` si cambia la URL de la API. La URL anterior (`test-api.snake-and-poisonous.xyz`) se puede retirar cuando el nuevo despliegue esté verificado.
6. Rollback del sitio: `workflow_dispatch` de `deploy-web` sobre un commit o `game_tag` anterior. Rollback de la API: `az containerapp update --image ghcr.io/...:<sha anterior>`.

## Open Questions

- Dominio personalizado (por ejemplo `snake-and-poisonous.xyz`) para el SWA y para la API: se puede agregar después sin cambiar specs.
- Si `charger.html` (cargar un JSON pegado) se publica en producción o queda solo para dev: lo decide el change del juego y no afecta este.
