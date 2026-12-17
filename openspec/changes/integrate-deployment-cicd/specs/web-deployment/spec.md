# Spec Delta

## Purpose

Entrega del sitio público único que contiene el editor Angular en `/` y los archivos del motor del juego bajo `/play/`, con navegación de SPA y caché correcta.

## ADDED Requirements

### Requirement: Sitio único con editor y motor
El sitio desplegado SHALL servir el editor en `/` y el motor del juego bajo `/play/` desde el mismo origen. MUST NOT publicar las páginas propias del juego (selector y cargador), que son solo para desarrollo local.

#### Scenario: Página del juego en producción
- **WHEN** se abre `/play/`
- **THEN** el sitio redirige a `/`

#### Scenario: Motor disponible
- **WHEN** se pide `/play/engine/snake-engine.js`
- **THEN** la respuesta es `200`

### Requirement: Fallback de navegación del editor
Las rutas profundas del editor SHALL resolverse a la aplicación Angular al recargar. Las rutas bajo `/play/` y los archivos estáticos MUST NOT caer en ese fallback.

#### Scenario: Recarga en ruta profunda
- **WHEN** se recarga `/Adventures/Edit/<id>`
- **THEN** se carga el editor en esa ruta (no un 404)

#### Scenario: Archivo inexistente del juego
- **WHEN** se pide `/play/no-existe.js`
- **THEN** la respuesta es `404` y no el `index.html` del editor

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
