# Spec Delta

## Purpose

Comportamiento operativo de snake-api para ejecutarse en contenedor detrás de una plataforma gestionada: health check, CORS configurable y configuración por variables de entorno.

## ADDED Requirements

### Requirement: Health check sin autenticación
La API SHALL exponer `GET /health` sin autenticación, que responde `200` con un JSON que incluye el estado de la conexión a la base de datos, y MUST NOT exponer datos de aventuras ni secretos.

#### Scenario: API en marcha
- **WHEN** se llama `GET /health` sin cabecera `Authorization`
- **THEN** la respuesta es `200` con un JSON como `{ "status": "ok", "db": "connected" }`

#### Scenario: Rutas de aventuras siguen protegidas
- **WHEN** se llama `GET /adventures` sin token
- **THEN** la respuesta sigue siendo `401` en JSON

### Requirement: CORS configurable
La API SHALL aceptar orígenes cruzados solo de la lista `CORS_ORIGINS` (separada por comas) cuando esa variable está definida, y SHALL aceptar cualquier origen cuando no lo está.

#### Scenario: Origen permitido
- **WHEN** `CORS_ORIGINS=https://sitio.example` y llega un request con `Origin: https://sitio.example`
- **THEN** la respuesta incluye `Access-Control-Allow-Origin: https://sitio.example`

#### Scenario: Origen no permitido
- **WHEN** `CORS_ORIGINS=https://sitio.example` y llega un request con `Origin: https://otro.example`
- **THEN** la respuesta no incluye `Access-Control-Allow-Origin`

#### Scenario: Sin configurar
- **WHEN** `CORS_ORIGINS` no está definida
- **THEN** la API acepta cualquier origen, como antes

### Requirement: Imagen de contenedor
La API SHALL distribuirse como imagen de contenedor que escucha en `$PORT` (3000 por defecto), corre sin privilegios de root y se configura solo con variables de entorno (`DATABASE_URL`, `OAUTH_DOMAIN`, `OAUTH_AUDIENCE`, `OAUTH_ALLOWED_CLIENTS`, `CORS_ORIGINS`).

#### Scenario: Arranque del contenedor
- **WHEN** se ejecuta la imagen con `DATABASE_URL` apuntando a un Mongo accesible y las variables de Auth0
- **THEN** el log muestra `Connected to database` y `Server Started on port 3000`, y `GET /health` responde `200`

#### Scenario: Sin secretos en la imagen
- **WHEN** se inspeccionan las capas de la imagen
- **THEN** no contienen archivos `.env` ni `node_modules` de desarrollo
