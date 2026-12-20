# Checklist global (dos repos)

Orden de ejecución de punta a punta. Cada línea apunta a la tarea detallada.
- **M** = este repo (`snake-manager-monorepo`), `openspec/changes/integrate-deployment-cicd/tasks.md`, rama `features/monorepo-deployment`.
- **G** = repo privado `snake-game` (carpeta local `../snake-game/Hipersnake 19`), `openspec/changes/migrate-esm-vite/tasks.md`, rama `features/snake-game-deployment`.

`[usuario]` = lo hace el usuario en un servicio externo; Claude le da los comandos y espera su confirmación.

**Cómo retomar en una sesión nueva:** leer este archivo, buscar la primera casilla sin marcar, abrir el `tasks.md` del repo indicado y continuar con `/opsx apply <change>` en ese repo. Marcar aquí y en `tasks.md` al terminar cada paso.

## Etapa A: el juego pasa a ES modules sin perder rendimiento (G)
- [x] A1. Línea base de rendimiento sobre el código actual: hook `?perf=1`, piloto determinista, medición A/B intercalada validada y `perf/baseline.json`, en el commit con tag `perf-baseline` (G, grupo 1). `vitest bench` queda para G 4.4
- [x] A2. Codemod ESM + correcciones manuales; el juego carga sin errores (G, grupo 2). Las páginas cargan un solo `<script type="module">`; medición A/B informativa en `perf/README.md` del juego
- [x] A3. Vite multi-page + librería del motor; build de producción (G, grupo 3). La entrada del motor por ahora solo exporta `VERSION_API`; la API llega en A7
- [x] A4. Tests migrados a Vitest en verde; ESLint limpio (G, grupo 4)
- [x] A5. Comparación de rendimiento contra la línea base: criterios cumplidos (G, grupo 5)
- [x] A6. `config.json` en tiempo de ejecución, clientId compartido, `?mode=random`, juego protegido sin sesión (G, grupo 6)
- [x] A7. API del motor (`montarJuego`, `crearPreview` mínimo o stub) + `snake-engine.d.ts` (G, grupo 7)
- [x] A8. Documentación del juego actualizada (CLAUDE.md, README, CAMBIOS.txt) (G, grupo 8)

## Etapa B: API lista para contenedor (M)
- [x] B1. `/health`, CORS configurable (M 1.1–1.2)
- [x] B2. Dockerfile + docker-compose; backend local con un comando (M 1.3–1.4)
- [x] B3. README de la API; `.deployment` eliminado (M 1.5)

## Etapa C: editor con landing y motor integrable (M)
- [x] C1. Auth0 con localStorage y refresh tokens (M 2.1)
- [x] C2. Landing con tres opciones (M 2.2)
- [x] C3. `engineUrl`, proxy `/play`, `staticwebapp.config.json`; `azure-pipelines.yml` eliminado (M 2.3–2.6)
- [x] C4. Tipos del motor + `EngineLoaderService` (M 3.1–3.3); requiere A7

## Etapa D: todo integrado en local (M + G)
- [x] D1. [usuario] URLs de desarrollo en Auth0 + Refresh Token Rotation + Allow Offline Access (M 4.3)
- [x] D2. `assemble-site.sh` + emulador del SWA (M 4.1–4.2)
- [x] D3. Recorrido completo en local con sesión compartida (M 4.4)
- [x] D4. README y CLAUDE.md del monorepo para ejecución local (M 4.5)

## Etapa D-bis: jugar dentro del editor (M + G)
- [x] D5. `pausar()` en el motor (M 7.1)
- [x] D6. Reproductor, listado en Inicio y sesión expirada (M 7.2–7.4)
- [x] D7. Sitio sin las páginas del juego (M 7.5)
- [x] D8. [usuario] Recorrido completo (M 7.6; reemplaza D3)

## Etapa E: Azure (M)
- [x] E1. `infra/main.bicep` + `infra/README.md` (M 5.1–5.2)
- [x] E2. [usuario] Contraseña de la base y cluster gratuito verificado (M 5.3)
- [x] E3. [usuario] Desplegar la infraestructura (M 5.4)
- [x] E4. [usuario] Auth0 de producción (M 5.5)
- [x] E5. [usuario] OIDC + secretos y variables en GitHub (M 5.6)
- [x] E6. [usuario] Alerta de presupuesto de 1 USD (M 5.7)
- [x] E7. `environment.prod.ts` y `CORS_ORIGINS` con las URL reales (M 5.8)

## Etapa F: CI/CD (M + G)
- [x] F1. CI del juego (G, grupo 9: `ci.yml`)
- [x] F2. Release del juego + `repository_dispatch` (G, grupo 9: `release.yml`); [usuario] secreto `MONOREPO_DISPATCH_TOKEN` (M 6.5)
- [x] F3. CI del monorepo (M 6.1)
- [x] F4. Despliegue de la API + imagen pública en GHCR (M 6.2–6.3)
- [x] F5. Despliegue del sitio (M 6.4)
- [x] F6. Verificación end-to-end en Azure (M 6.6)
- [x] F7. Documentación final de despliegue (M 6.7)

## Cierre
- [ ] Z1. Retirar la app Auth0 vieja del juego y la URL antigua de la API (tras unos días estables)
- [ ] Z2. Costo en 0 confirmado en Cost Management tras una semana
- [x] Z3. Archivar ambos changes de OpenSpec y quitar las secciones "Trabajo en curso" de los CLAUDE.md
