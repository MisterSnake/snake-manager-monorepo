# Spec Delta

## Purpose

Punto de entrada único y autenticado del sistema Snake: desde la página de inicio del Snake Manager el usuario juega (aventura aleatoria o una publicada) sin salir de la aplicación, o va al editor.

## ADDED Requirements

### Requirement: Inicio exige autenticación
La página de inicio (`/` y `/Home`) SHALL ofrecer solo la acción de iniciar sesión con Google cuando el usuario no está autenticado, y MUST NOT mostrar las opciones de juego ni del editor.

#### Scenario: Usuario sin sesión
- **WHEN** un usuario sin sesión abre `/`
- **THEN** ve un botón "Iniciar sesión con Google" y ni opciones ni listado

#### Scenario: Inicio de sesión
- **WHEN** el usuario pulsa "Iniciar sesión con Google" y completa el login
- **THEN** vuelve a la página de inicio autenticado

### Requirement: Opciones y listado con sesión iniciada
Con sesión iniciada, la página de inicio SHALL mostrar "Jugar aventura aleatoria", "Ir al editor" y el listado paginado de aventuras publicadas, cada una con la acción de jugarla.

#### Scenario: Jugar aleatoria
- **WHEN** un usuario autenticado elige "Jugar aventura aleatoria"
- **THEN** con ese único clic el juego se abre sobre el Snake Manager en pantalla completa con una aventura aleatoria

#### Scenario: Jugar una del listado
- **WHEN** un usuario autenticado elige "Jugar" en una aventura del listado
- **THEN** con ese único clic el juego se abre en pantalla completa con esa aventura

#### Scenario: Ir al editor
- **WHEN** un usuario autenticado elige "Ir al editor"
- **THEN** se muestra la lista de aventuras propias del editor

### Requirement: Salida de la partida
Al salir de pantalla completa durante una partida, el editor SHALL pausar el juego y ofrecer "Volver a pantalla completa" y "Salir al listado". Al salir o cambiar de ruta MUST destruir la partida.

#### Scenario: Escape accidental
- **WHEN** el usuario pulsa Esc durante una partida
- **THEN** el juego queda en pausa y puede volver a pantalla completa sin perder la partida

#### Scenario: Atrás en el navegador
- **WHEN** el usuario retrocede durante una partida
- **THEN** la partida se destruye y el teclado vuelve a funcionar con normalidad

### Requirement: Sesión expirada o cerrada
El editor MUST NOT seguir mostrándose autenticado con una sesión que ya no tiene tokens: SHALL cerrar la sesión local, volver a Inicio y avisar.

#### Scenario: Retroceder tras cerrar sesión
- **WHEN** la sesión se cerró en otra página del mismo origen y el usuario retrocede al editor
- **THEN** ve la página de inicio sin sesión, no un error
