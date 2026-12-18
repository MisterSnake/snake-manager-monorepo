# Proposal

## Why

The editor only models a fraction of what the game engine reads from an adventure's configuration: difficulty, maps, walls, the snake's position, enemies, fruit positions and two `on_die` flags. Everything that makes a map play differently (lives, item effects, placement failure policies, events, variables, conditions, templates) can only be written by hand in JSON. On top of that, a modelled key holding a template reference (for example `game_speed: {template: 'speed'}`) is silently dropped on save, because the model reads it as "no value" and it is not kept as an unknown key either.

This change makes the editor cover the engine's whole **game** configuration, leaving graphics (`appearance`) out.

## What Changes

- **Scalars:** `lives` (global), `snake.size` (per map), `limit_item_quantity` (per map).
- **Item behaviour:** each fruit-list item gets `on_put` (`discount_item`, `enable_repeat`, `set_conditions`), `on_eat` (`add_score`, `add_to_fruit_count`, `grow_snake`, `remove_item`, `continue_with_secuency`, `set_conditions`, `enable_repeat`), its queue mode (`conditions.use_item_list_secuency`) and its own placement failure strategies (`fail`).
- **Placement failure policies:** `default_strategy_item_fail` per map (and globally), with search strategies (`retry`, `expand`, margins and margin variations) and give-up strategies (`ignore` / `another` with `postpone`, `times`, `take_effects`).
- **Events and variables:** `on_start`, `on_finish` and the actions of `on_die`, all through an action editor for `set_conditions` (scope, `set_value`, `repeat`). A variable registry suggests the names already used in the adventure, by scope.
- **Conditions:** a visual builder for the engine's boolean condition tree (`and`, `or`, `secuency`, `is_true`, `is_not_true`, `compare_equal`, `verify_range`, variables) and its numeric expressions (`add`, `multiply`, `minus`, variables).
- **Templates, only where they help authors:**
  - placement failure policies;
  - item archetypes (an item built from a template, with parameters and overrides);
  - named conditions and named actions;
  - shuffling the whole fruit list per map start (`t_random_order`);
  - device-specific values (the same template name defined in `desktop` and `mobile`);
  - map profiles (a partial map section applied to some maps);
  - repeating an item (`t_repeat`).
  Each template carries its type in `_editor.kind`, a reference to the engine's configuration schema. Templates anywhere else, untyped templates and `base_template` references are preserved verbatim and shown read-only.
- **Template preservation fix:** a modelled key whose value is a template reference is kept as it was instead of being dropped.
- **Engine contract (companion change in the private game repo):** the engine publishes a JSON Schema of its configuration with every release, and its public API gains a function that resolves templates for a given device and map. The editor uses the resolver to draw and validate resolved values (for example an item archetype's position on the board, or `t_repeat` copies).
- **Out of scope:** editing `appearance` (graphic elements, graphic defaults, graphic templates), templates in scalars, walls or wall rows, and authoring `base_template` references.

## Capabilities

### New Capabilities
- `game-parameters`: the scalar game parameters the editor edits and the scope (global or per map) at which each one is offered.
- `item-behaviour`: what each fruit-list item does when it is placed and eaten, and how it interacts with the item queue.
- `item-placement-failure`: the strategies the engine tries when an item cannot be placed, per map and per item.
- `game-variables`: map events, the actions that change variables, and the registry of variable names used in an adventure.
- `item-conditions`: building the boolean condition that controls when an item appears.
- `configuration-templates`: defining, typing and using templates in the supported places, and preserving every other template.
- `engine-configuration-schema`: the editor's use of the schema and template resolver published by the engine, and its behaviour when they are unavailable.

### Modified Capabilities
- `adventure-configuration-roundtrip`: the examples of "keys the editor does not model" change (events, conditions, `lives` and item actions become modelled; graphics stay unmodelled), and a new requirement preserves template references held by modelled keys.

## Impact

- `snake-manager/src/app/models/*`: new models (item effects, strategies, actions, conditions, templates) and `OWNED_KEYS` updates in the existing ones; `globalAdventure.spec.ts` round-trip snapshots grow.
- New editor components for each section, reachable from the existing map and adventure editors; `fruit-list-detail` grows the item behaviour editor.
- `snake-manager/src/app/engine/`: new `.d.ts` from the engine release (minor API bump), schema loading and template resolution through `EngineLoaderService`.
- `app/map-test/find-global-variables.ts` is superseded by (or built on) the variable registry.
- Depends on a companion change in the private game repo (schema and resolver, engine API 1.3.0). The cross-repo order is in `checklist.md`.
- No `snake-api` or deployment changes: everything lives in the schemaless `configuration`.
