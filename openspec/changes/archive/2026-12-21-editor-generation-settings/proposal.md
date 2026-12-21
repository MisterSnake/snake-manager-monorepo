# Proposal

## Why

The game engine is getting new optional settings for how a map is generated and coloured (engine API 1.4.0), and engine variables, calculations and clearer names for the actions' number operations (engine API 1.5.0). Without a change here, authors could only use the settings by writing JSON, the editor would keep saving the old operation names, and it would drop a numeric field that holds an engine variable when the adventure is saved.

## What Changes

- **Generation settings** in global and map sections. Each one is off until the author turns it on, and an unset one is not saved. The base colour and the colour variation are in a "Map graphics" card; the rest are in "Map generation". The global indexes are sliders, for the base index (0 to 2500) and the increase per level (0 to 600), marked with the number of each level where its value falls.

| Control | Keys | Scope |
|---|---|---|
| Slider, 0 to 60 % (starts at 6) | `minimum_wall_percentage` | global, map |
| Slider, 50 to 200 % (starts at 100) | `wall_estimated_difficulty`, `normal_enemy_estimated_difficulty`, `random_enemy_estimated_difficulty`, `fruit_capture_estimated_difficulty`, `simultaneous_fruit_estimated_difficulty_decrease` | global, map |
| Slider, 0 to 200 % (starts at 100) | `walls_appearance_probability`, `normal_enemy_appearance_probability`, `random_enemy_appearance_probability`, `necessary_fruit_appearance_probability` | global, map |
| Slider, 0 to 255 | `color_variation` | global, map |
| Number input, 1 to 20 (starts at 5) | `minimum_fruit_required` | global, map |
| Number input, 0 to 15 (starts at 3 and 0) | `minimum_normal_enemy_required`, `minimum_random_enemy_required` | global, map |
| Number input, from 0 | `base_difficulty_index`, `difficulty_increase_per_level_index` | global |
| Number input, from 0 | `difficulty_index` | map |
| Colour picker | `base_color` | global, map |

- **Check** that the four appearance percentages in effect for a map add up to more than 0.
- **Actions** are saved with `add_to_value`, `subtract_from_value` and `multiply_value_by`. Saved actions with `add`, `subtract` and `multiply` are still read, and are rewritten only when the author edits their value.
- **Engine variables and calculations** in numeric fields are kept on save and shown read-only.
- Out of scope: controls to write engine variables and calculations (next change, `editor-engine-variables`, which makes those fields editable); blocking a save for zeros that come only from templates.

## Capabilities

### New Capabilities

- `generation-settings`: the settings that tune how a map is generated and coloured, their controls and their check.

### Modified Capabilities

- `game-variables`: names of the operations an action is saved with.
- `item-behaviour`: the same names in its example.
- `adventure-configuration-roundtrip`: numeric fields holding engine variables or calculations are kept.

## Impact

- `snake-manager`: section models and section editor, the action model and list, the JSON guards in `utils.ts`, the configuration check, and the copies of the engine's types and schema.
- `snake-api`: no change; the configuration is stored without a schema.
- Order: groups 1 and 2 of the tasks need engine 1.4.0 released; group 3 needs 1.5.0. The site must be deployed after the engine release each one needs, because an older engine ignores what it does not know.
