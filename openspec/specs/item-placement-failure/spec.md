# item-placement-failure Specification

## Purpose

Lets an author define what the engine does when an item cannot be placed where it should: which searches it tries, with which margins, and when it gives up, for a whole map and for a single item.

## Requirements

### Requirement: Ordered strategy list
Global sections, map sections and each fruit-list item SHALL offer an ordered list of placement failure strategies (`default_strategy_item_fail` for sections, `fail` for items), which the author can add to, reorder and remove from. An empty list MUST be absent from the saved configuration, so the engine default applies.

#### Scenario: Map default
- **WHEN** the author adds two strategies to a map's list and saves
- **THEN** the map's `default_strategy_item_fail` is a list of those two strategies in that order

#### Scenario: Empty list
- **WHEN** the author removes every strategy from an item's list
- **THEN** the saved item has no `fail`

### Requirement: Search strategies
A search strategy SHALL offer how far to expand the search (only the original cell or region, a number of cells, or without limit), retries in later turns (none, a number, or without limit), and minimum distances, either one margin for everything or separate margins for enemies, the snake and items, each with its reduction per discarded cell.

#### Scenario: Expand with margin
- **WHEN** the author creates a strategy with 3 retries, expand 3 and margin 6
- **THEN** the saved strategy is `{retry: 3, expand: 3, margin: 6}`

#### Scenario: Separate margins
- **WHEN** the author switches from one margin to separate margins and sets enemies 4
- **THEN** the saved strategy has `margin_oponents: 4` and no `margin`

### Requirement: Give-up strategies
A give-up strategy SHALL offer to discard the item or to discard it and place the next one instead, optionally postponing it (to the front of the queue or a number of places back, at most a number of times), and optionally applying its fruit discount when it is finally discarded.

#### Scenario: Postpone twice then count it
- **WHEN** the author creates "discard", postpone 3 places, at most 2 times, applying its discount
- **THEN** the saved strategy is `{ignore: {postpone: 3, times: 2, take_effects: true}}`

#### Scenario: Place the next one instead
- **WHEN** the author chooses "discard and place the next one" without other options
- **THEN** the saved strategy is `{another: true}`

### Requirement: Engine defaults are visible
When a list is empty, the editor SHALL show the strategies the engine uses instead (the map's or the global list, or the engine's built-in default), read-only.

#### Scenario: Item inheriting the map's list
- **WHEN** an item has no strategies and its map has two
- **THEN** the item's editor shows the map's two strategies as inherited
