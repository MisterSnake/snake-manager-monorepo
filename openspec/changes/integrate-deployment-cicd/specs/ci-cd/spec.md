# Spec Delta

## Purpose

Validación automática de cambios y despliegue continuo de la API y del sitio a Azure, coordinado con los releases del repo privado del juego, sin secretos de larga duración de Azure.

## ADDED Requirements

### Requirement: Validación en pull requests
Cada pull request que toque `snake-manager/` SHALL ejecutar lint, tests y build del editor. Cada pull request que toque `snake-api/` SHALL construir la imagen de la API y verificar que `/health` responde `200` con un Mongo de prueba.

#### Scenario: PR con test roto
- **WHEN** un PR introduce un test del editor que falla
- **THEN** el check de CI queda en rojo

#### Scenario: PR solo de la API
- **WHEN** un PR modifica solo `snake-api/`
- **THEN** corre el job de la API y no el del editor

### Requirement: Despliegue de la API
Un push a `main` que toque `snake-api/` SHALL publicar una imagen etiquetada con el SHA del commit y actualizar el Container App a esa imagen. El workflow MUST fallar si `/health` no responde `200` tras el despliegue.

#### Scenario: Merge de un cambio de la API
- **WHEN** se hace merge a `main` de un cambio en `snake-api/`
- **THEN** el Container App queda ejecutando `ghcr.io/<owner>/snake-api:<sha>` y el smoke test pasa

### Requirement: Despliegue del sitio
El sitio SHALL redesplegarse ante un push a `main` que toque `snake-manager/`, ante el evento `game-released` del repo del juego, y bajo demanda (opcionalmente con una versión del juego). Si el bundle del juego no está disponible, el despliegue MUST fallar sin modificar el sitio publicado.

#### Scenario: Release del juego
- **WHEN** el repo del juego publica un release y envía `game-released`
- **THEN** el sitio se redespliega con ese release en `/play/`

#### Scenario: Rollback manual
- **WHEN** se ejecuta el workflow a mano con `game_tag` de un release anterior
- **THEN** el sitio queda con esa versión del juego

#### Scenario: Release inexistente
- **WHEN** `game_tag` no existe
- **THEN** el workflow falla y el sitio publicado no cambia

### Requirement: Credenciales
El acceso a Azure SHALL usar federación OIDC, sin secretos de cliente. Los workflows que usan secretos MUST ejecutarse solo en `main` o a mano, nunca en PRs de forks.

#### Scenario: PR desde un fork
- **WHEN** alguien abre un PR desde un fork
- **THEN** solo corre la validación, sin acceso a secretos ni despliegue
