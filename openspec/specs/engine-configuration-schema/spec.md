# engine-configuration-schema Specification

## Purpose

Defines how the editor relies on the configuration schema and the template resolver published by the game engine, and how it behaves when an engine that provides them is not available.

## Requirements

### Requirement: Schema from the engine
The editor SHALL take the configuration's types from the JSON Schema published with the engine it loads, and the type of each template SHALL name one of that schema's definitions.

#### Scenario: Template type
- **WHEN** the author creates an item template
- **THEN** its `_editor.kind` names the schema's item definition

### Requirement: Validation before saving
Before saving, the editor SHALL validate the resolved configuration of each map against the schema, and template bodies against a partial form of their type. Problems SHALL be shown next to the field that causes them, and they MUST NOT block saving a draft.

#### Scenario: Invalid value
- **WHEN** a failure strategy has a negative margin
- **THEN** the editor marks that margin and still saves the draft

### Requirement: Template resolution by the engine
Resolved values shown by the editor SHALL be computed by the engine's resolver for the selected device and map, never by a separate implementation in the editor.

#### Scenario: Same result as the game
- **WHEN** an item uses a template with overrides
- **THEN** the preview equals what the engine uses when that map starts on that device

### Requirement: Engine version
Template previews, drawing template-based items on the board and schema validation SHALL require engine API 1.3.0 or later in the same major version. With an older or unavailable engine, the editor MUST keep loading, editing and saving every section and MUST show once that those features are unavailable.

#### Scenario: Engine unavailable
- **WHEN** the engine cannot be loaded and the author opens a map whose items use an archetype
- **THEN** the items are listed but not drawn on the board, a warning says why, and saving works
