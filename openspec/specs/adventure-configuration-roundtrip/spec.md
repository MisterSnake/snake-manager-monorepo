# adventure-configuration-roundtrip Specification

## Purpose

Guarantees that the editor, which models only part of what the game engine supports, never loses configuration it does not model when it loads and saves an adventure.

## Requirements

### Requirement: Unknown keys survive load and save
When the editor loads an adventure configuration and saves it again, every key it does not model SHALL be written back with the same value, at the same place in the JSON (global sections, each map and its device sections, and nested objects the editor models such as fruit-list items and enemy definitions).

#### Scenario: Map events and conditions
- **WHEN** a map's general section holds `on_start` with `set_conditions`, and a fruit-list item holds `on_eat` and `conditions`, and the author changes the map's game speed
- **THEN** the saved configuration keeps `on_start`, `on_eat` and `conditions` unchanged, with the new game speed

#### Scenario: Global keys
- **WHEN** the general configuration holds `define_templates` and `lives`, which the editor does not edit, and the author changes the difficulty
- **THEN** the saved configuration keeps `define_templates` and `lives` unchanged

#### Scenario: Top-level and map-level keys
- **WHEN** the configuration has an unknown top-level key and a map has an unknown key next to `general`
- **THEN** both are saved unchanged

### Requirement: Modelled keys keep their current behaviour
For every key the editor models, saving SHALL produce exactly what it produces today: an edited value replaces the stored one, and a value the author clears or removes MUST be absent from the saved configuration even though the loaded configuration had it.

#### Scenario: Cleared value does not come back
- **WHEN** a map was loaded with `fruit_required` and the author clears it
- **THEN** the saved map has no `fruit_required`

#### Scenario: Configuration without unknown keys
- **WHEN** an adventure whose configuration only holds keys the editor models is loaded and saved without edits
- **THEN** the saved configuration is identical to what the editor saved before this change

### Requirement: Sections that only hold unknown keys are kept
A section or object that holds only keys the editor does not model SHALL still be saved, instead of being dropped as empty.

#### Scenario: Map device section with only graphics
- **WHEN** a map's `desktop` section only holds `appearance`
- **THEN** the saved map still has that `desktop` section with its `appearance`

### Requirement: Removed items take their unknown keys with them
When the author removes an object the editor models (a map, a fruit-list item, an enemy), its unknown keys SHALL be removed with it, and reordering such objects MUST keep each object's unknown keys attached to it.

#### Scenario: Reordering maps
- **WHEN** map A has `on_finish` and the author moves it from first to second position
- **THEN** after saving, the map now in second position still has `on_finish`, and the first one does not
