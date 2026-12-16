# Spec Delta

## Purpose

Permite ejecutar el sistema completo (base de datos, API, editor y juego) en una máquina de desarrollo con la misma topología de origen único que producción.

## ADDED Requirements

### Requirement: Backend local con un comando
El repositorio SHALL permitir levantar MongoDB y la API en local con un solo comando (`docker compose up -d`), con la API accesible en `http://localhost:3000`.

#### Scenario: Levantar backend
- **WHEN** se ejecuta `docker compose up -d` con `snake-api/.env` presente
- **THEN** `curl http://localhost:3000/health` responde `200` con `db: connected`

### Requirement: Origen único en desarrollo
El dev server del editor (`npm start`, `http://localhost:4200`) SHALL servir el juego en `/play/` reenviando al dev server del juego, con recarga en caliente.

#### Scenario: Juego vía editor
- **WHEN** el juego corre con `npm run dev` y el editor con `npm start`
- **THEN** `http://localhost:4200/play/` muestra el selector del juego con la sesión del editor

### Requirement: Modo como producción en local
El repositorio SHALL ofrecer un script que arme el sitio a partir de los builds del editor y del juego, igual que en CI, servible con el emulador de Static Web Apps.

#### Scenario: Sitio armado
- **WHEN** se ejecuta `scripts/assemble-site.sh <dist-editor> <dist-juego> site` y luego `swa start site`
- **THEN** `http://localhost:4280/` y `http://localhost:4280/play/` se comportan como en producción (fallback y rutas)
