# Spec Delta

## Purpose

Entrega del sitio público único que contiene el editor Angular en `/` y el juego en `/play/`, con navegación de SPA, configuración del juego por entorno y caché correcta.

## ADDED Requirements

### Requirement: Sitio único con editor y juego
El sitio desplegado SHALL servir el editor en `/` y el bundle del juego en `/play/` desde el mismo origen.

#### Scenario: Rutas principales
- **WHEN** se abre `/` y luego `/play/`
- **THEN** `/` muestra la página de inicio del editor y `/play/` muestra el selector del juego, en el mismo dominio

### Requirement: Fallback de navegación del editor
Las rutas profundas del editor SHALL resolverse a la aplicación Angular al recargar. Las rutas bajo `/play/` y los archivos estáticos MUST NOT caer en ese fallback.

#### Scenario: Recarga en ruta profunda
- **WHEN** se recarga `/Adventures/Edit/<id>`
- **THEN** se carga el editor en esa ruta (no un 404)

#### Scenario: Archivo inexistente del juego
- **WHEN** se pide `/play/no-existe.js`
- **THEN** la respuesta es `404` y no el `index.html` del editor

### Requirement: Configuración del juego por entorno
El sitio SHALL incluir `/play/config.json` con la URL de la API y la configuración de Auth0 del entorno desplegado. Este archivo MUST servirse sin caché.

#### Scenario: Configuración de producción
- **WHEN** se despliega a producción
- **THEN** `/play/config.json` contiene la URL de la API y el clientId y audience de producción, y la respuesta trae `Cache-Control: no-cache`

### Requirement: Caché de assets
Los assets con hash en el nombre SHALL servirse con caché de larga duración. La librería del motor (`/play/engine/snake-engine.js`), de nombre estable, MUST servirse con revalidación (`no-cache`).

#### Scenario: Nueva versión del motor
- **WHEN** se despliega un release nuevo del juego
- **THEN** el editor obtiene la versión nueva del motor en la siguiente carga, sin limpiar la caché a mano

### Requirement: Cabeceras de seguridad
El sitio SHALL enviar cabeceras de seguridad básicas (`X-Content-Type-Options: nosniff`, `Referrer-Policy` y una `Content-Security-Policy` que permita Auth0 y la API).

#### Scenario: Cabeceras presentes
- **WHEN** se pide `/`
- **THEN** la respuesta incluye `X-Content-Type-Options: nosniff` y `Content-Security-Policy`
