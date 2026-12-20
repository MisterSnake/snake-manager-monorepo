# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Template references in modelled keys are kept
When a key the editor models holds a template reference (`template`, `base_template`, `t_complement` or `t_random_order`) where the editor does not offer templates, the editor SHALL save that value unchanged and show the field as set by a template. It MUST NOT drop it or replace it with an empty value.

#### Scenario: Templated game speed
- **WHEN** a map's `game_speed` is `{template: 'speed'}` and the author changes the map's fruit required
- **THEN** the saved map still has `game_speed: {template: 'speed'}`

#### Scenario: Templated value in a nested model
- **WHEN** an enemy definition's `direction` is a template reference and the author moves another enemy
- **THEN** that enemy's `direction` is saved unchanged
