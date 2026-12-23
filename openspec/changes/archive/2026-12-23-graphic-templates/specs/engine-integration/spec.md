# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Engine without graphics support
With an engine older than 1.8.0, or none, the editor SHALL say that graphics cannot be shown and MUST keep the rest working, including loading and saving adventures and templates that hold graphics.

#### Scenario: Older engine
- **WHEN** the site has engine 1.7.0 and the user opens a graphic template
- **THEN** its name and description are shown, with a message in place of the preview
