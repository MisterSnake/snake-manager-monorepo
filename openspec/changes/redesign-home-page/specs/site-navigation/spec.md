# Spec Delta

## Purpose

Barra de navegación común a todas las páginas del Snake Manager: identifica el sitio como "Snake vs. Blight", lleva a Inicio y al editor, y muestra el estado de la sesión.

## ADDED Requirements

### Requirement: Barra común con la identidad del sitio
Todas las páginas SHALL mostrar la misma barra de navegación, con el aspecto del tema "Snake vs. Blight" (fondo oscuro en degradado y la marca "Snake vs. Blight" como logotipo, una imagen del mismo origen con ese texto alternativo). La marca MUST llevar a la página de inicio. El título del documento SHALL ser "Snake vs. Blight".

#### Scenario: Marca en el editor
- **WHEN** un usuario abre una página del editor (`/Adventures`)
- **THEN** ve la misma barra que en Inicio, con la marca "Snake vs. Blight"

#### Scenario: Volver a Inicio desde la marca
- **WHEN** el usuario pulsa la marca
- **THEN** navega a la página de inicio

#### Scenario: Título de la pestaña
- **WHEN** el sitio está abierto en el navegador
- **THEN** la pestaña muestra "Snake vs. Blight"

### Requirement: Enlaces con pestaña activa
La barra SHALL ofrecer los enlaces "Home" y "Editor" (este lleva a `/Adventures`), y MUST resaltar el enlace de la sección en la que está el usuario.

#### Scenario: Sección activa
- **WHEN** el usuario está en `/Adventures` o en una página dentro del editor
- **THEN** "Editor" aparece resaltado y "Home" no

### Requirement: Usuario y acciones de sesión
Con sesión iniciada, la barra SHALL mostrar un chip con el avatar y el nombre del usuario, y un botón "Log out". Sin sesión SHALL mostrar "Sign in with Google" y MUST NOT mostrar el chip. Si el usuario no tiene avatar, el chip MUST mostrar un icono genérico en su lugar.

#### Scenario: Con sesión
- **WHEN** un usuario con sesión abre cualquier página
- **THEN** ve su avatar y su nombre y el botón "Log out"

#### Scenario: Sin avatar
- **WHEN** el perfil del usuario no trae imagen
- **THEN** el chip muestra un icono de usuario y el nombre

#### Scenario: Sin sesión
- **WHEN** un usuario sin sesión abre la página de inicio
- **THEN** la barra muestra "Sign in with Google" y ningún chip de usuario

### Requirement: Barra adaptable
En pantallas estrechas la barra SHALL plegar los enlaces y las acciones de sesión tras un botón de menú, manteniendo visible la marca.

#### Scenario: Teléfono
- **WHEN** la página se abre en una pantalla de menos de 768 px de ancho
- **THEN** se ven la marca y el botón de menú, y al pulsarlo aparecen los enlaces y las acciones de sesión
