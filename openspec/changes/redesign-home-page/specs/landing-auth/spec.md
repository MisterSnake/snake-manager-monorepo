# Spec Delta

## MODIFIED Requirements

### Requirement: Inicio exige autenticación
La página de inicio (`/` y `/Home`) SHALL ofrecer solo la acción de iniciar sesión con Google cuando el usuario no está autenticado, y MUST NOT mostrar las opciones de juego ni del editor. Sin sesión, la página SHALL mostrar el encabezado del tema (logotipo "Snake vs. Blight" y lema) y un único botón destacado "Sign in with Google".

#### Scenario: Usuario sin sesión
- **WHEN** un usuario sin sesión abre `/`
- **THEN** ve el logotipo, el lema y un botón "Sign in with Google", y ni tarjetas de opciones ni listado

#### Scenario: Inicio de sesión
- **WHEN** el usuario pulsa "Sign in with Google" y completa el login
- **THEN** vuelve a la página de inicio autenticado

### Requirement: Opciones y listado con sesión iniciada
Con sesión iniciada, la página de inicio SHALL mostrar dos tarjetas destacadas, "Play Random Adventure" (con el botón "PLAY") y "Go to Editor" (con el botón "OPEN EDITOR"), y debajo el listado paginado "Published Adventures", cada aventura con su botón "PLAY". Los textos de la página de inicio y del listado SHALL estar en inglés.

#### Scenario: Jugar aleatoria
- **WHEN** un usuario autenticado pulsa "PLAY" en la tarjeta "Play Random Adventure"
- **THEN** con ese único clic el juego se abre sobre el Snake Manager en pantalla completa con una aventura aleatoria

#### Scenario: Jugar una del listado
- **WHEN** un usuario autenticado pulsa "PLAY" en una aventura del listado
- **THEN** con ese único clic el juego se abre en pantalla completa con esa aventura

#### Scenario: Ir al editor
- **WHEN** un usuario autenticado pulsa "OPEN EDITOR"
- **THEN** se muestra la lista de aventuras propias del editor

#### Scenario: Estados del listado
- **WHEN** el listado está cargando, falla o no tiene aventuras
- **THEN** muestra respectivamente "Loading…", "Couldn't load the list." con "Retry", o "No published adventures yet."

## ADDED Requirements

### Requirement: Aspecto del tema en la página de inicio
La página de inicio SHALL presentarse con el tema "Snake vs. Blight": fondo claro en degradado de verde a lila con decoraciones (manzanas, destellos y criaturas "blight"), logotipo tipográfico "Snake vs. Blight" con el lema "Play Snake adventures, or design your own maps in the editor." y botones gruesos de estilo juego. El fondo MUST hacerse sin archivos de imagen. El logotipo, las ilustraciones de las tarjetas destacadas y las decoraciones de manzana y criatura "blight" MAY ser imágenes servidas desde el mismo origen (`src/assets/`, en WebP y a un tamaño acorde con el que se muestran); el logotipo MUST tener "Snake vs. Blight" como texto alternativo. Las ilustraciones y decoraciones puramente decorativas MUST ocultarse a los lectores de pantalla.

#### Scenario: Decoraciones accesibles
- **WHEN** un lector de pantalla recorre la página de inicio
- **THEN** anuncia el título, el lema, las tarjetas y los botones, pero no las decoraciones ni las ilustraciones

#### Scenario: Imágenes solo en el arte definitivo
- **WHEN** se carga la página de inicio
- **THEN** las únicas imágenes que se descargan son el logotipo, las ilustraciones de las tarjetas, la manzana y la criatura "blight", y las miniaturas genéricas del listado, desde el mismo origen, y los avatares; ninguna para el fondo, los destellos ni los cubos

### Requirement: Tarjetas del listado de publicadas
Cada aventura publicada SHALL mostrarse en una tarjeta con una miniatura de mapa, el nombre, la descripción (o "No description" si no tiene) y el botón "PLAY". Mientras el sistema no pueda dibujar el mapa real, la miniatura SHALL ser una de varias imágenes genéricas de tablero (del mismo origen), que se van turnando, y el marco de la tarjeta SHALL alternar entre verde y lila de una tarjeta a la siguiente.

#### Scenario: Aventura sin descripción
- **WHEN** una aventura publicada no tiene descripción
- **THEN** su tarjeta muestra "No description"

#### Scenario: Miniatura genérica
- **WHEN** se muestra el listado
- **THEN** cada tarjeta tiene una miniatura de tablero genérica y su marco alterna entre verde y lila

### Requirement: Disposición adaptable de la página de inicio
Las dos tarjetas destacadas SHALL ir lado a lado en pantallas medianas o mayores y apiladas en pantallas estrechas. El listado SHALL usar 1, 2 o 4 columnas según el ancho. En pantallas estrechas las decoraciones del fondo MUST ocultarse. En vertical con pantalla táctil SHALL seguir mostrándose el aviso de girar el dispositivo ("Rotate your device to landscape to play.") y MUST ocultarse los botones de jugar.

#### Scenario: Escritorio
- **WHEN** la página de inicio se abre en una pantalla de 1200 px o más con sesión iniciada
- **THEN** las dos tarjetas destacadas van lado a lado y el listado tiene 4 columnas

#### Scenario: Teléfono en vertical
- **WHEN** la página se abre en un teléfono en vertical con sesión iniciada
- **THEN** las tarjetas van apiladas en una columna, se ve el aviso de girar el dispositivo y no hay botones "PLAY"
