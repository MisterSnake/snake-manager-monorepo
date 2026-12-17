# Proposal

## Why

El editor (snake-manager), la API (snake-api) y el juego (snake-game, repo privado) se ejecutan por separado: tres orígenes, dos aplicaciones Auth0 y ningún despliegue automatizado (el `azure-pipelines.yml` solo compila). Se necesita un único punto de entrada autenticado, una forma reproducible de ejecutar todo en local y un despliegue en Azure sin costo con CI/CD, preparado para que el editor use el motor del juego (levantar mapas y previsualizar gráficas de componentes).

## What Changes

- Página de inicio en el Angular que exige iniciar sesión con Google y ofrece: **Jugar aventura aleatoria**, **Elegir aventura de la lista** e **Ir al editor**.
- Sesión Auth0 única compartida entre el editor y el juego, servidos desde **el mismo origen** (`/` editor, `/play/` juego).
- Despliegue en Azure sin costo: Static Web App (plan Free) para el sitio armado (Angular + bundle del juego) y Azure Container Apps (consumo, escala a cero) para la API; Azure DocumentDB (capa gratuita) como base de datos.
- API: endpoint `GET /health` sin autenticación, CORS restringido por configuración, imagen de contenedor.
- CI/CD con GitHub Actions: validación en PR, despliegue de la API y del sitio desde `main`, y redespliegue del sitio cuando el repo del juego publica un release.
- Ejecución local: docker compose (Mongo + API), dev server de Angular con proxy de `/play` al dev server del juego, y emulador del SWA para el modo "como producción".
- Punto de integración con el motor: tipos TypeScript del contrato público (`snake-engine.d.ts`) y un servicio que carga el motor bajo demanda. Las funciones de preview y "levantar mapa" no se implementan en este change.
- **BREAKING**: se retiran `snake-manager/azure-pipelines.yml` y `snake-api/.deployment` (App Service). La app Auth0 separada del juego queda obsoleta: el juego usa el clientId del editor.
- Infraestructura como código (`infra/main.bicep`) con instrucciones de configuración inicial.

## Capabilities

### New Capabilities
- `landing-auth`: página de inicio autenticada con las tres opciones y sesión compartida entre editor y juego.
- `api-deployment`: comportamiento operativo de la API (health check, CORS configurable, configuración por variables de entorno, ejecución en contenedor).
- `web-deployment`: armado y entrega del sitio único (rutas, fallback de navegación, configuración en tiempo de ejecución del juego, caché).
- `ci-cd`: workflows de validación y despliegue, disparadores entre repos y manejo de secretos.
- `local-dev`: ejecución del sistema completo en local.
- `engine-integration`: contrato público del motor tal como lo consume el editor (carga, versión, tipos).

### Modified Capabilities
<!-- No hay specs existentes en openspec/specs/. -->

## Impact

- `snake-manager/`: componente `home`, `app.config.ts` (Auth0 con localStorage y refresh tokens), `environment*.ts`, `angular.json` (proxy), nuevo `staticwebapp.config.json`, nueva carpeta `src/app/engine/`.
- `snake-api/`: `app.js` (health, CORS), `Dockerfile`, `.dockerignore`, `README.md`.
- Raíz: `docker-compose.yml`, `scripts/assemble-site.sh`, `infra/`, `.github/workflows/`, `README.md`, `CLAUDE.md`.
- Externo: Auth0 (URLs de callback y refresh token rotation en la app del editor), Azure (resource group, SWA, Container Apps, identidad OIDC, cluster de DocumentDB), GitHub (secretos, variables, GHCR).
- Depende del change `migrate-esm-vite` del repo privado snake-game (bundle en Vite, `config.json` y API del motor).
