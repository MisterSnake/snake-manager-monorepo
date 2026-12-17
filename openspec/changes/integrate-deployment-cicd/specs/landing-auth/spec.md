# Spec Delta

## Purpose

Punto de entrada único y autenticado del sistema Snake: desde la página de inicio el usuario llega al juego aleatorio, al selector de aventuras o al editor, con una sola sesión compartida entre editor y juego.

## ADDED Requirements

### Requirement: Inicio exige autenticación
La página de inicio (`/` y `/Home`) SHALL ofrecer solo la acción de iniciar sesión con Google cuando el usuario no está autenticado, y MUST NOT mostrar las opciones de juego ni del editor.

#### Scenario: Usuario sin sesión
- **WHEN** un usuario sin sesión abre `/`
- **THEN** ve un botón "Iniciar sesión con Google" y ninguna de las tres opciones

#### Scenario: Inicio de sesión
- **WHEN** el usuario pulsa "Iniciar sesión con Google" y completa el login
- **THEN** vuelve a la página de inicio autenticado

### Requirement: Tres opciones con sesión iniciada
Con sesión iniciada, la página de inicio SHALL mostrar tres opciones: "Jugar aventura aleatoria" (navega a `/play/?mode=random`), "Elegir aventura" (navega a `/play/`) e "Ir al editor" (navega a `/Adventures`).

#### Scenario: Jugar aleatoria
- **WHEN** un usuario autenticado elige "Jugar aventura aleatoria"
- **THEN** el navegador abre `/play/?mode=random`, que ofrece un botón "Empezar aventura"; al pulsarlo comienza una aventura aleatoria en pantalla completa

#### Scenario: Elegir aventura
- **WHEN** un usuario autenticado elige "Elegir aventura"
- **THEN** el navegador abre `/play/` y se muestra la lista paginada de aventuras publicadas

#### Scenario: Ir al editor
- **WHEN** un usuario autenticado elige "Ir al editor"
- **THEN** se muestra la lista de aventuras propias del editor

### Requirement: Sesión compartida entre editor y juego
Editor y juego SHALL compartir la sesión: un usuario autenticado en el editor MUST NOT tener que iniciar sesión de nuevo al abrir `/play/` en el mismo navegador.

#### Scenario: Paso del editor al juego
- **WHEN** un usuario inicia sesión en `/` y luego abre `/play/`
- **THEN** el juego lo reconoce como autenticado y lista las aventuras sin pedir login

#### Scenario: Cierre de sesión
- **WHEN** el usuario cierra sesión desde el editor o desde el juego
- **THEN** al abrir el otro ya no está autenticado

### Requirement: Juego protegido sin sesión
Las páginas del juego bajo `/play/` SHALL ofrecer solo iniciar sesión cuando no hay sesión, incluido el modo `?mode=random`.

#### Scenario: Acceso directo sin sesión
- **WHEN** un usuario sin sesión abre `/play/?mode=random`
- **THEN** el juego no arranca y se muestra el botón de iniciar sesión
