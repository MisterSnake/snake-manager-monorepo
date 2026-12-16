# Spec Delta

## Purpose

Contrato público entre el editor y el motor del juego: cómo el editor carga el motor desde el mismo origen, verifica su versión y lo usa con tipos, para futuras funciones como previews de gráficas y "levantar mapa".

## ADDED Requirements

### Requirement: Carga del motor bajo demanda
El editor SHALL cargar el motor desde la URL configurada por entorno solo la primera vez que se necesita, y MUST reutilizar el mismo módulo en usos posteriores.

#### Scenario: Primer uso
- **WHEN** un componente pide el motor por primera vez
- **THEN** se descarga el módulo una sola vez, y los pedidos siguientes reutilizan el mismo módulo

#### Scenario: Motor no disponible
- **WHEN** la URL del motor responde con error
- **THEN** el editor muestra un aviso y sigue funcionando sin el motor

### Requirement: Compatibilidad de versión
El editor SHALL verificar que la versión mayor de `VERSION_API` del motor coincide con la de los tipos que conoce, y MUST rechazar un motor de versión mayor distinta.

#### Scenario: Versión incompatible
- **WHEN** el motor expone `VERSION_API` `2.x` y el editor espera `1.x`
- **THEN** el editor no usa el motor y muestra un aviso de versión incompatible

### Requirement: API pública del motor
El motor SHALL exponer `VERSION_API`, `montarJuego(elemento, configuracion, opciones?)` (devuelve un objeto con `destruir()`) y `crearPreview(canvas, definicionGrafica, opciones?)` (devuelve un objeto con `reproducir()`, `pausar()`, `actualizar()` y `destruir()`), descritos en `snake-engine.d.ts`.

#### Scenario: Tipos disponibles
- **WHEN** el editor compila con los tipos de `src/app/engine/snake-engine.d.ts`
- **THEN** las llamadas a `montarJuego` y `crearPreview` tienen tipado estricto sin `any`

#### Scenario: Destruir libera recursos
- **WHEN** el editor llama `destruir()` sobre un juego o preview
- **THEN** se detienen sus timers y su animación y el elemento queda vacío
