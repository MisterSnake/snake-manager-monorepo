# engine-integration Specification

## Purpose

The public contract between the editor and the game engine: how the editor loads the engine from the same origin, checks its version and uses it with types, for features such as graphic previews and playing a map.

## Requirements

### Requirement: Engine loaded on demand
The editor SHALL load the engine from the URL configured per environment only the first time it is needed, and MUST reuse the same module afterwards.

#### Scenario: First use
- **WHEN** a component asks for the engine for the first time
- **THEN** the module is downloaded once, and later requests reuse the same module

#### Scenario: Engine not available
- **WHEN** the engine URL answers with an error
- **THEN** the editor shows a warning and keeps working without the engine

### Requirement: Version compatibility
The editor SHALL check that the major version of the engine's `VERSION_API` matches that of the types it knows, and MUST reject an engine with a different major version.

#### Scenario: Incompatible version
- **WHEN** the engine exposes `VERSION_API` `2.x` and the editor expects `1.x`
- **THEN** the editor does not use the engine and shows an incompatible version warning

### Requirement: Public engine API
The engine SHALL expose `VERSION_API`, `montarJuego(element, configuration, options?)` (returns an object with `destruir()`) and `crearPreview(canvas, graphicDefinition, options?)` (returns an object with `reproducir()`, `pausar()`, `actualizar()` and `destruir()`), described in `snake-engine.d.ts`.

#### Scenario: Types available
- **WHEN** the editor compiles with the types in `src/app/engine/snake-engine.d.ts`
- **THEN** calls to `montarJuego` and `crearPreview` are strictly typed without `any`

#### Scenario: Destroy releases resources
- **WHEN** the editor calls `destruir()` on a game or preview
- **THEN** its timers and animation stop and the element is left empty

#### Scenario: Leaving a page with previews
- **WHEN** the user leaves a page that shows graphic previews
- **THEN** all of them are destroyed

### Requirement: Engine without graphics support
With an engine older than 1.8.0, or none, the editor SHALL say that graphics cannot be shown and MUST keep the rest working, including loading and saving adventures and templates that hold graphics.

#### Scenario: Older engine
- **WHEN** the site has engine 1.7.0 and the user opens a graphic template
- **THEN** its name and description are shown, with a message in place of the preview

### Requirement: Engine without styles
With an engine older than 1.9.0, or none, the editor SHALL keep loading, editing and saving the background and the styles, and MUST say once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the site has engine 1.8.0 and the author opens an adventure with a separate background
- **THEN** one warning appears and the background is saved unchanged
