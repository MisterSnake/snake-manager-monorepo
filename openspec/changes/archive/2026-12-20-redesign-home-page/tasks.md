# Tasks

> Diseño en `design.md`; requisitos en `specs/landing-auth/` y `specs/site-navigation/`. Comandos desde `snake-manager/`.
> Verificación visual: `npm start` con la API local y comprobar en escritorio (1440 px), tableta (768 px) y teléfono (375 px, vertical y horizontal) con las herramientas del navegador.

## 1. Base del tema

- [x] 1.1 Instalar `@fontsource/lilita-one` y añadir su CSS a `styles` en `angular.json`; verificar que `npm run build` termina y que el `.woff2` aparece en `dist/` (servido desde el mismo origen, sin cambios en la CSP)
- [x] 1.2 Definir en `src/styles.css` las variables del tema (`--sb-green`, `--sb-purple`, `--sb-gold`, `--sb-ink`, radios, sombras, `--sb-font-display`) y la clase global `.sb-btn` con `.sb-btn--green` y `.sb-btn--purple` (decisión 2); verificar que `npm run lint` pasa y que las páginas del editor no cambian de aspecto
- [x] 1.3 Cambiar el `<title>` de `src/index.html` a "Snake vs. Blight"; verificar en la pestaña con `npm start`

## 2. Logotipo y sprites

- [x] 2.1 Crear `components/brand-logo/` (`app-brand-logo`, OnPush, input `size: 'nav' | 'hero'`) con "SNAKE", "vs." y "BLIGHT" en sus colores, contorno y sombra (decisión 4), con su spec de creación; verificar que `npm test` pasa
- [x] 2.2 Crear `components/sb-sprites/` (`app-sb-sprites`) con un `<svg>` oculto que define los `<symbol>` `sb-apple`, `sb-sparkle`, `sb-blob`, `sb-block` y `sb-snake-seg`, todos `aria-hidden` (decisión 5), con su spec de creación; verificar que `npm test` pasa
- [x] 2.3 Crear `components/map-thumbnail/` (`app-map-thumbnail`, input `variant: 'green' | 'purple'` y `pattern: number`) con un tablero y unos pocos bloques, manzanas y una serpiente desde una tabla fija de patrones (decisión 6), con un spec que compruebe que cada `variant` pone su clase; verificar que `npm test` pasa

## 3. Barra de navegación (spec site-navigation)

- [x] 3.1 Reescribir `nav-bar.component.html/.css`: degradado pizarra→morado, `<app-brand-logo size="nav">` enlazado a `/Home`, enlaces "Home" y "Editor" (a `/Adventures`) con `routerLinkActive` (Home exacto y también activo en `/`), y colapso Bootstrap conservado (decisión 7); verificar a mano que la pestaña activa cambia al navegar y que a 375 px el menú se pliega y se despliega
- [x] 3.2 Chip de usuario con `user$`: avatar `picture` con `referrerpolicy="no-referrer"` o icono `fa-user`, y el nombre; "Log out" con contorno; "Sign in with Google" sin sesión. Añadir specs en `nav-bar.component.spec.ts` (sobrescribiendo el stub de `AuthService`) para: con sesión y foto, con sesión sin foto y sin sesión; verificar que `npm test` pasa

## 4. Página de inicio (spec landing-auth)

- [x] 4.1 Reescribir `home.component.html/.css`: fondo en degradado a sangre en `:host` (decisión 8), capa de decoraciones `aria-hidden` oculta por debajo de `md`, `<app-sb-sprites>`, `h1` con `<app-brand-logo size="hero">` y el lema en inglés; ajustar el `<br/>` de `app.component.html` si deja una franja blanca sobre el fondo; verificar a mano en escritorio y teléfono que el editor conserva su fondo blanco
- [x] 4.2 Estado sin sesión: solo el encabezado y el botón `.sb-btn` "Sign in with Google"; actualizar `home.component.spec.ts` al texto nuevo y comprobar que no hay tarjetas; verificar que `npm test` pasa
- [x] 4.3 Estado con sesión: tarjetas "Play Random Adventure" (escena SVG, icono `fa-shuffle`, botón "PLAY" con `.sb-btn--green .play-button` que llama a `player.play()` directamente) y "Go to Editor" (plano, icono `fa-pen-to-square`, botón "OPEN EDITOR" como enlace `routerLink="/Adventures"`), lado a lado desde `md` y apiladas debajo; aviso "Rotate your device to landscape to play."; añadir un spec que compruebe que con sesión aparecen ambas tarjetas y que "PLAY" llama a `GamePlayerService.play`; verificar que `npm test` pasa y, a mano, que un solo clic abre el juego en pantalla completa

## 5. Listado de publicadas (spec landing-auth)

- [x] 5.1 Reescribir `published-list.component.html` (y crear su `.css`): título "Published Adventures" con decoraciones, rejilla `row-cols-1 row-cols-sm-2 row-cols-xl-4`, tarjeta con `<app-map-thumbnail>` alternando `variant` por `$even`, nombre, descripción o "No description" y botón "PLAY" (`.sb-btn--green .play-button`); verificar a mano 1, 2 y 4 columnas en los tres anchos
- [x] 5.2 Pasar a inglés los estados del listado ("Loading…", "Couldn't load the list." + "Retry", "No published adventures yet.", "Load more") y actualizar `published-list.component.spec.ts` (`click('PLAY')`), añadiendo un caso para "No description"; verificar que `npm test` pasa

## 6. Comprobación conjunta

- [x] 6.1 `npm run lint`, `npm test` y `npm run build` pasan sin errores
- [x] 6.2 Con `npm start` y el juego en `:5173`: revisar Inicio sin y con sesión, el listado, y el editor bajo la barra nueva en Chrome y Firefox (y Safari iOS si está a mano); en teléfono vertical se ve el aviso de girar y no hay botones "PLAY"; en la pestaña Red solo se descargan el logotipo, las ilustraciones de las tarjetas, la manzana, la criatura "blight" y las miniaturas genéricas (WebP, mismo origen) y los avatares
- [x] 6.3 Contraste AA del lema, las descripciones y los enlaces de la barra (comprobador de contraste de las DevTools); corregir variables del tema si alguno falla
- [x] 6.4 Actualizar CLAUDE.md (la sección de la página de inicio: nombre "Snake vs. Blight", componentes `brand-logo`, `sb-sprites` y `map-thumbnail` como sustitutos del arte, y que la miniatura pasará a `crearPreview`); verificar que no menciona detalles internos del juego

## Workflow follow-up

- Archivar antes `integrate-deployment-cicd` (completo) para que `landing-auth` exista en `openspec/specs/` y este delta valide.
- Arte definitivo y miniaturas reales: changes posteriores (reemplazan `brand-logo`, `sb-sprites` y `map-thumbnail`).
