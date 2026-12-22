# adventure-configuration-roundtrip Specification

## Purpose

Guarantees that the editor, which models only part of what the game engine supports, never loses configuration it does not model when it loads and saves an adventure.

## Requirements

### Requirement: Unknown keys survive load and save
When the editor loads an adventure configuration and saves it again, every key it does not model SHALL be written back with the same value, at the same place in the JSON (global sections, each map and its device sections, and nested objects the editor models such as fruit-list items, enemy definitions, failure strategies, actions and condition nodes).

#### Scenario: Map events and conditions
- **WHEN** a map's general section holds `on_start` with `set_conditions`, and a fruit-list item holds `on_eat` and `conditions`, and the author changes the map's game speed
- **THEN** the saved configuration keeps `on_start`, `on_eat` and `conditions` unchanged, with the new game speed

#### Scenario: Graphics next to edited keys
- **WHEN** a map's general section holds `appearance`, and a fruit-list item holds `graphic`, and the author changes the map's game speed and the item's score
- **THEN** the saved configuration keeps `appearance` and `graphic` unchanged, with the new game speed and score

#### Scenario: Global keys
- **WHEN** the general configuration holds `appearance` and an unknown key `future_option`, and the author changes the difficulty
- **THEN** the saved configuration keeps `appearance` and `future_option` unchanged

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

### Requirement: Template references in modelled keys are kept
When a key the editor models holds a template reference (`template`, `base_template`, `t_complement` or `t_random_order`) where the editor does not offer templates, the editor SHALL save that value unchanged and show the field as set by a template. It MUST NOT drop it or replace it with an empty value.

#### Scenario: Templated game speed
- **WHEN** a map's `game_speed` is `{template: 'speed'}` and the author changes the map's fruit required
- **THEN** the saved map still has `game_speed: {template: 'speed'}`

#### Scenario: Templated value in a nested model
- **WHEN** an enemy definition's `direction` is a template reference and the author moves another enemy
- **THEN** that enemy's `direction` is saved unchanged

### Requirement: Engine variables and calculations are kept
When a numeric field the editor models holds an engine variable (`"{{name}}"`) or a calculation (`{add: [...]}`, `{multiply: [...]}` or `{minus: value}`), the editor SHALL save it unchanged while the author does not edit it. It MUST NOT drop it or replace it with 0 or an empty value. A part it cannot read, such as an unknown variable, MUST be shown as written and kept.

#### Scenario: Calculated coordinate
- **WHEN** an item has `x: {add: ["{{map_x_dimension}}", -1]}` and the author changes its score
- **THEN** the saved item keeps `x` unchanged, with the new score

#### Scenario: Fruits by level
- **WHEN** the global section has `fruit_required: {multiply: ["{{map_current_level}}", 3]}` and the author changes the lives
- **THEN** `fruit_required` is saved unchanged and its field shows the calculation

#### Scenario: One size of the board
- **WHEN** a map has `dimensions: {size_x: "{{map_current_level}}", size_y: 20}` and the author changes the game speed
- **THEN** `size_x` is saved unchanged, not as 0

#### Scenario: Condition on the score
- **WHEN** an item's condition compares `"{{current_player_score}}"` with a minimum of 100 and the author saves the map
- **THEN** the condition is saved unchanged

#### Scenario: Unknown variable
- **WHEN** a field holds `"{{map_future_value}}"` and the author changes another field
- **THEN** it is shown as written, with a warning, and saved unchanged
