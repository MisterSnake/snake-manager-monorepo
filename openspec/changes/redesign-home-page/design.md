# Design

## Context

Ver proposal.md (Why). Estado actual y restricciones que dan forma al enfoque:

- `HomeComponent` y `PublishedListComponent` usan tarjetas Bootstrap sin estilos propios. `NavBarComponent` es una `navbar` oscura de Bootstrap con la marca "Snake Manager" y se pinta en todas las rutas, encima de un `container-fluid` (`app.component.html`, con un `<br/>` de separación).
- La app es zoneless, con componentes `OnPush` y signals (ver CLAUDE.md). `AuthService.user$` ya expone el perfil de Auth0 (`name`, `picture`).
- `GET /adventures` (listado de publicadas) no trae `configuration`, así que el listado no puede dibujar el mapa real. `crearPreview` del contrato del motor existe pero lanza una excepción.
- CSP de `staticwebapp.config.json`: `font-src 'self' data:`, `img-src 'self' data: https:`, `style-src 'self' 'unsafe-inline' ...`. Las fuentes deben servirse desde el mismo origen.
- `globals`: Bootstrap 5 y Font Awesome 7 como estilos globales en `angular.json`. Font Awesome ya trae los iconos del mockup (`shuffle`, `pen-to-square`, `play`, `wrench`, `house`, `right-from-bracket`, `user`).
- `home.component.spec.ts` y `published-list.component.spec.ts` comprueban textos en español ("Iniciar sesión con Google", "Jugar").
- Reglas móviles globales en `styles.css`: `.rotate-notice` y `.play-button` en vertical con puntero grueso.

Mockup de referencia (no se copia al repo; describe la intención):

```
+--------------------------------------------------------------------+
| [Snake vs. Blight]  Home  Adventures           (o Player) [Log out]|  nav (global)
+--------------------------------------------------------------------+
|  degradado verde -> lila, manzanas / destellos / blobs             |
|                 SNAKE vs. BLIGHT  (logotipo)                       |
|        Play Snake adventures, or design your own maps...           |
|  +---------------------------+  +---------------------------+      |
|  | [escena]  Play Random     |  | [plano]   Go to Editor    |      |
|  |           [ PLAY ]        |  |           [OPEN EDITOR]   |      |
|  +---------------------------+  +---------------------------+      |
|                  * PUBLISHED ADVENTURES *                          |
|  [miniatura][miniatura][miniatura][miniatura]                      |
|   nombre / descripcion / [PLAY]                                    |
+--------------------------------------------------------------------+
```

## Goals / Non-Goals

**Goals:**
- Que cada sustituto (logotipo, ilustraciones, decoraciones, miniatura) se pueda cambiar por arte definitivo tocando un solo sitio.
- Mantener intacto el flujo de juego: `player.play()` llamado directamente desde el clic, y `.play-button`/`.rotate-notice` con las reglas móviles actuales.
- Que el tema no se filtre a las páginas del editor más allá de la barra de navegación.

**Non-Goals:**
- Miniaturas reales de mapas (dependen de `crearPreview` o de un cambio en la API).
- Arte definitivo, animaciones y modo oscuro.
- i18n y traducción de las páginas del editor (siguen como están). Excepción: el reproductor (`game-player`) pasa a inglés y a los botones `.sb-btn`, porque se abre desde la página de inicio: "Loading adventure…", "Back to full screen" y "Exit to list".

## Decisions

### 1. Tokens del tema como variables CSS, con ámbito
Colores, radios, sombras y la fuente de titulares se definen como propiedades personalizadas (`--sb-green`, `--sb-purple`, `--sb-gold`, `--sb-ink`, ...) en `styles.css`, bajo `:root`. Las reglas que pintan (fondo, tarjetas, botones) viven en los CSS de cada componente con encapsulación por defecto.
- *Por qué:* un solo sitio para retocar la paleta, y el editor no hereda nada salvo las variables (que no pintan por sí solas).
- *Alternativa descartada:* sobrescribir variables de Bootstrap (`--bs-*`) globalmente: cambiaría el aspecto del editor.

### 2. Botón grueso como clase global `.sb-btn`
Los botones "PLAY", "OPEN EDITOR" y "Sign in with Google" comparten una clase global `.sb-btn` con modificadores (`.sb-btn--green`, `.sb-btn--purple`): fondo en degradado, borde inferior más oscuro para dar volumen, texto en la fuente de titulares y mayúsculas. Va en `styles.css` porque la usan tres componentes (inicio, listado y, si hiciera falta, la barra).
- Los botones de jugar conservan además la clase `.play-button`, que es la que ocultan las reglas móviles.

### 3. Fuente de titulares autoalojada con `@fontsource`
Una fuente redondeada y gruesa (propuesta: **Lilita One**, licencia OFL, un solo peso) instalada como `@fontsource/lilita-one` y añadida a `styles` en `angular.json`. El cuerpo de texto sigue con la fuente de Bootstrap.
- *Por qué:* cumple `font-src 'self'` sin tocar la CSP, y el build la empaqueta con hash.
- *Alternativas:* Google Fonts (bloqueado por la CSP y añade un tercero); Fredoka (variable, más pesada; buena opción si Lilita no convence).

### 4. Logotipo como componente `app-brand-logo`
> Actualización: el logotipo ya es arte definitivo, `src/assets/title.webp` (Inicio) y `title-small.webp` (barra), recortado y en WebP, con `alt="Snake vs. Blight"`. Lo que sigue describe la primera versión tipográfica.

Componente standalone pequeño que pinta "SNAKE" (verde), "vs." (dorado) y "BLIGHT" (lila) con la fuente de titulares, contorno grueso (`-webkit-text-stroke` + `paint-order: stroke fill`) y sombra. Input `size: 'nav' | 'hero'`. Lo usan la barra y la página de inicio. El texto accesible es "Snake vs. Blight" (el `h1` en Inicio).
- *Por qué componente y no SVG `<text>`:* el texto HTML se adapta al ancho y sigue siendo texto real para lectores y buscadores; cambiarlo luego por un `<img>`/SVG del logotipo definitivo solo toca este componente.

### 5. Ilustraciones y decoraciones como sprite SVG en línea
> Actualización: `sb-apple` y `sb-blob` muestran ya arte definitivo (`src/assets/apple.webp` y `blight.webp`, 192 px con transparencia) mediante un `<image>` dentro del `<symbol>`, así que todos los `<use>` existentes lo heredan. `sb-block` se redibujó como cubo de gelatina (caras degradadas, bisel claro, brillo y contorno redondeado) y sigue pintando con `currentColor`. `sb-snake-seg` se quitó al pasar las miniaturas a imágenes.
Un componente `app-sb-sprites` sin lógica, colocado una vez en `HomeComponent`, define en un `<svg>` oculto los `<symbol>` reutilizables: `sb-apple`, `sb-sparkle`, `sb-blob` (criatura blight), `sb-block` (cubo en perspectiva) y `sb-snake-seg`. Las escenas se montan con `<svg><use href="#sb-..."/></svg>`:
- **Tarjetas destacadas:** usan ya el arte definitivo, `src/assets/serpent-random-adventure.webp` (con transparencia) y `src/assets/editor-grid.webp`, en WebP de 1152 px de ancho, como `<img alt="">` que se funde con su panel mediante `mask-image`. Las dos comparten estructura (`.feature-panel`) y cada una fija sus colores (marco, panel, icono, zoom) con variables `--fc-*`: verde azulado con marco menta y morado con marco dorado.
- **Tarjeta editor:** cuadrícula de plano (`repeating-linear-gradient` sobre azul), algunos `sb-block` y los iconos de Font Awesome lápiz y regla.
- **Fondo:** una capa absoluta `aria-hidden="true"` con manzanas, destellos y blobs en posiciones fijas; oculta por debajo de `md`.

Todos los SVG decorativos llevan `aria-hidden="true"` y `focusable="false"`.
- *Por qué sprite:* cada forma se dibuja una vez; el arte definitivo se cambia reemplazando el `<symbol>` (o el componente entero por `<img>`).
- *Por qué solo en Inicio:* evita cargar el sprite en el editor. Si `site-navigation` necesitara un icono del sprite, se movería a `AppComponent`.

### 6. Miniatura genérica como componente `app-map-thumbnail`
> Actualización: la miniatura muestra ya una de cuatro imágenes genéricas (`src/assets/placeholder-map1..4.webp`, 800 px), elegida por `pattern % 4` y ampliada un 30 % sobre el tablero; `variant` solo tiñe el borde. La tarjeta del listado alterna un marco menta o lila con colores medidos del mockup. Lo que sigue describe la primera versión en SVG.

Componente con input `variant: 'green' | 'purple'` que pinta un tablero (cuadrícula con `background-image`) y unos pocos bloques, manzanas y una serpiente en posiciones fijas tomadas de una pequeña tabla de patrones elegida por `index % patrones`. El listado alterna `variant` por índice (`$even`).
- Sin la insignia "Map #n" del mockup: no hay un dato que mostrar ahí sin `configuration`. Se añadirá con la miniatura real.
- *Por qué componente:* cuando exista `crearPreview`, este componente pasa a recibir el `_id` o la definición y dibujar en un `<canvas>` vía `EngineLoaderService`, sin tocar el listado.

### 7. Barra de navegación
- Fondo: degradado lineal pizarra→morado con un borde inferior fino. Se deja de usar `bg-dark`, pero se mantiene `navbar-dark` para el icono del botón de menú y el colapso de Bootstrap.
- Marca: `<app-brand-logo size="nav">`.
- Pestaña activa: `routerLinkActive="active"` en los enlaces ("Home" con `[routerLinkActiveOptions]="{ exact: true }"` y aplicado también a `/`); estilo con fondo translúcido y subrayado verde.
- Chip de usuario: `user$` con `async`; avatar `picture` (redondo, 28 px, `referrerpolicy="no-referrer"`, que las fotos de Google necesitan) o el icono `fa-user` si no hay. "Log out" como botón con contorno.
- *Alternativa descartada:* variante solo para Inicio (decidido en la exploración: la cabecera debe ser igual en todas las páginas).

### 8. Fondo de página
El degradado del tema se aplica al contenedor raíz de `HomeComponent` (`:host` con `display: block`, ocupando al menos el alto de la ventana menos la barra), no a `body`, para que el editor conserve su fondo blanco. El `<br/>` de `app.component.html` se sustituye por un margen en el contenido del editor si estorba al fondo a sangre de Inicio.

### 9. Textos en inglés en las plantillas
Los textos se escriben directamente en las plantillas de Inicio, del listado y de la barra. Los tests que comprueban textos se actualizan a los nuevos.

## Risks / Trade-offs

- [Los sustitutos CSS/SVG quedan lejos del mockup] → Se acepta en la primera versión; el aislamiento en `app-brand-logo`, `app-sb-sprites` y `app-map-thumbnail` permite cambiar el arte sin tocar la estructura.
- [`-webkit-text-stroke` en el logotipo se ve distinto entre navegadores] → Con `paint-order` y una `text-shadow` de respaldo; revisar en Chrome, Firefox y Safari iOS.
- [El degradado y la barra nueva reducen el contraste del texto] → Comprobar contraste AA en el lema, las descripciones y los enlaces de la barra.
- [Cambiar `navbar` rompa el colapso en móvil] → Se mantienen las clases `navbar-expand-md`, `navbar-toggler` y `collapse`; comprobarlo a 375 px.
- [Avatares de Google bloqueados] → `img-src` ya permite `https:`; `referrerpolicy="no-referrer"` evita el 403 de `googleusercontent`.
- [Las miniaturas genéricas confundan al usuario como si fueran el mapa] → Patrones claramente decorativos y sin la insignia "Map #n".

## Migration Plan

Solo frontend: se despliega con `deploy-web.yml` como cualquier cambio. Rollback: revertir el commit. Antes de validar o archivar este change hay que archivar `integrate-deployment-cicd`, para que `landing-auth` exista en `openspec/specs/` y este delta pueda modificarlo.

## Open Questions

- Fuente definitiva de titulares (Lilita One frente a Fredoka): se decide viendo la página y se cambia en un solo sitio.
