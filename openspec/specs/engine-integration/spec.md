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

### Requirement: Animations stopped while a game is open
The editor SHALL stop all its animations, both the graphics drawn by the engine and those of the page, from the moment a game is started (an adventure or a map test) until the player closes, and MUST then let them go on. Work that is not an animation MUST NOT stop.

#### Scenario: Testing a map with the graphics open
- **WHEN** the author starts a map test while "Map graphics" shows animated graphics
- **THEN** none of them is animated from the click on, including while the game loads

#### Scenario: Playing an adventure
- **WHEN** the user starts an adventure from any page of the site
- **THEN** the animations of that page stop in the same way

#### Scenario: Game paused outside full screen
- **WHEN** the player leaves full screen and the game is paused
- **THEN** the editor's animations are still stopped, also after going back to full screen

#### Scenario: Closing the player
- **WHEN** the player closes, by the exit button, by the end of a map test or because the game could not be started
- **THEN** the graphics that were moving go on from where they were

#### Scenario: Graphic shown during a game
- **WHEN** a graphic of the page underneath finishes loading while a game is open
- **THEN** it is drawn without moving, and starts to move when the player closes

#### Scenario: Still pictures
- **WHEN** the player closes
- **THEN** the graphics that were not animated before the game are still not animated

#### Scenario: Generating a graphic during a game
- **WHEN** a graphic is being generated and the author plays a map meanwhile
- **THEN** the generation goes on, and its result is there when the player closes

### Requirement: Engine without colour formulas
With an engine older than 1.10.0, or none, the editor SHALL keep loading, editing and saving colour formulas, and MUST say once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the site has engine 1.9.0 and the author opens an adventure with a colour formula
- **THEN** one warning appears and the formula is saved unchanged

### Requirement: Engine without effect settings
With an engine older than 1.14.0, or none, the editor SHALL keep loading, editing and saving the settings of the game's effects, and MUST say once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the site has engine 1.13.0 and the author opens an adventure whose crash with a wall has settings
- **THEN** one warning about those settings appears, and they are saved unchanged

#### Scenario: Adventure without them
- **WHEN** the site has engine 1.13.0 and the author opens an adventure whose effects have no settings
- **THEN** no warning about effects appears
