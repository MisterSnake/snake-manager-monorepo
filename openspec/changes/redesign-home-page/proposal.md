# Proposal

## Why

La página de inicio es hoy un Bootstrap genérico ("Snake Manager", tarjetas planas, textos en español) que no transmite que es la puerta de entrada a un juego. Hay un mockup de referencia con la identidad "Snake vs. Blight" (estilo caricaturesco, degradado verde→lila, tarjetas grandes con ilustración, botones gruesos) y queremos acercar la página a ese aspecto ahora que el despliegue ya está terminado.

## What Changes

- Nueva identidad visible: el nombre "Snake vs. Blight" sustituye a "Snake Manager" en la página de inicio, en la marca de la barra de navegación y en el `<title>` del documento.
- Rediseño de la página de inicio (`components/home/`): fondo en degradado con decoraciones, logotipo tipográfico, dos tarjetas grandes ("Play Random Adventure" e "Go to Editor") con ilustración y botón grueso, y título "Published Adventures".
- Rediseño del listado de publicadas (`components/published-list/`): tarjetas con miniatura de mapa, nombre, descripción y botón "PLAY"; rejilla de 1, 2 o 4 columnas según el ancho.
- Primera versión **sin imágenes**: logotipo, ilustraciones, decoraciones y miniaturas se hacen con CSS y SVG en línea (sustitutos). Las miniaturas son un patrón genérico, no el mapa real: el listado no trae `configuration` y `crearPreview` del motor aún no existe.
- Estado sin sesión: el mismo encabezado (logotipo y lema) con un único botón grueso "Sign in with Google".
- Textos de la página de inicio y del listado en **inglés** (sin i18n; se escriben directamente en las plantillas). **BREAKING** para quien dependa de los textos en español (los requisitos de `landing-auth` los citan).
- Barra de navegación reestilizada **en todas las páginas**: degradado oscuro pizarra→morado, marca con el logotipo, pestaña activa resaltada, chip con avatar y nombre del usuario, y botón "Log out" con contorno. El cuerpo de las páginas del editor no cambia.
- Tipografía de titulares autoalojada (paquete npm), porque la CSP solo permite `font-src 'self' data:`.
- Se mantiene el comportamiento móvil actual: aviso de girar el dispositivo y botones de jugar ocultos en vertical con pantalla táctil.

## Capabilities

### New Capabilities
- `site-navigation`: la barra de navegación común a todas las páginas: marca, enlaces con pestaña activa, usuario con sesión y acciones de sesión.

### Modified Capabilities
- `landing-auth`: los textos de las acciones pasan a inglés ("Sign in with Google", "Play Random Adventure", "Go to Editor", "PLAY") y se añaden requisitos de presentación de la página de inicio y del listado de publicadas (identidad, tarjetas, miniatura, disposición adaptable). La capacidad la introduce el change `integrate-deployment-cicd`, que está completo pero sin archivar: hay que archivarlo antes de validar o archivar este.

## Impact

- `snake-manager/src/app/components/home/` (plantilla, estilos, posiblemente componentes nuevos para las ilustraciones SVG).
- `snake-manager/src/app/components/published-list/` (plantilla y estilos nuevos).
- `snake-manager/src/app/components/nav-bar/` (plantilla y estilos; lee `auth.user$` para el chip).
- `snake-manager/src/index.html` (`<title>`), `src/styles.css` (variables de tema y tipografía), `angular.json` si la fuente se añade como estilo global.
- Dependencia nueva: un paquete `@fontsource/*` para la fuente de titulares.
- Sin cambios en `snake-api`, en el contrato del motor ni en `staticwebapp.config.json` (la fuente se sirve desde el mismo origen).
- Fuera de alcance: ilustraciones definitivas, miniaturas reales de mapas, i18n y el estilo de las páginas del editor.
