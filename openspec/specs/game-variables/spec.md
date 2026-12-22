# game-variables Specification

## Purpose

Lets an author change the adventure's variables when a map starts, is cleared or a life is lost, and when items are placed or eaten, and helps them reuse the variable names already in the adventure.

## Requirements

### Requirement: Map events
Global and map sections SHALL offer three events: when the map starts (`on_start`), when it is cleared (`on_finish`) and when a life is lost (`on_die`). Each holds a list of actions. `on_die` also keeps its two existing options (reset required fruits, reset the item list).

#### Scenario: Action on start
- **WHEN** the author adds to a map's start event an action that sets the map variable `door` to false
- **THEN** the map's `on_start.set_conditions` holds `{map_condition_name: 'door', set_value: false}`

#### Scenario: Empty event
- **WHEN** an event has no actions and, for `on_die`, no options set
- **THEN** that event is absent from the saved section

### Requirement: Actions
An action SHALL have a variable scope (whole game, current map, or current life), a variable name, a new value (yes, no, a number, or add, subtract or multiply by a number, saved as `add_to_value`, `subtract_from_value` and `multiply_value_by`) and how many times it may run (always, once, or up to a number). An action without a name or a value MUST NOT be saved.

#### Scenario: Subtract once
- **WHEN** the author creates an action on the game variable `points` that subtracts 5, once
- **THEN** it is saved as `{global_condition_name: 'points', set_value: {subtract_from_value: 5}, repeat: false}`

#### Scenario: Default repeat
- **WHEN** the author leaves "how many times" at its default
- **THEN** the saved action has no `repeat`, and the editor shows the event's default (once for map start, always elsewhere)

#### Scenario: Add a number
- **WHEN** the author creates an action that adds 1 to the map variable `keys`
- **THEN** it is saved as `{map_condition_name: 'keys', set_value: {add_to_value: 1}}`

### Requirement: Variable registry
The editor SHALL know every variable the adventure uses, by scope, with its type (yes/no or number, from its first use) and where it is read or set, and SHALL suggest those names wherever a variable name is typed.

#### Scenario: Suggesting a name
- **WHEN** an item's action sets the map variable `keys` and the author types a variable name in a condition of the same map
- **THEN** `keys` is suggested as a map variable holding a number

#### Scenario: Name used with two types
- **WHEN** the same variable is set to a yes/no value in one place and compared as a number in another
- **THEN** the editor warns about the type mismatch on both uses

### Requirement: Variables read only through templates
Variables that appear only inside templates SHALL still be listed by the registry, including in map tests.

#### Scenario: Variable in an item archetype
- **WHEN** an item archetype's `on_eat` sets the game variable `gold` and a map uses that archetype
- **THEN** `gold` appears in that map's test dialog

### Requirement: Actions saved with the previous names
The editor SHALL read and show actions saved with `add`, `subtract` or `multiply` and a number like those with the current names. It MUST save them unchanged until the author changes their operation or number, and with the current names from then on.

#### Scenario: Not edited
- **WHEN** an adventure with `set_value: {add: 5}` is loaded and the author changes only the name of the variable
- **THEN** the action is saved with `set_value: {add: 5}`

#### Scenario: Edited
- **WHEN** the author changes that 5 to 6
- **THEN** the action is saved with `set_value: {add_to_value: 6}`

### Requirement: Engine variables in actions
The number an action sets, adds, subtracts or multiplies by SHALL accept an engine variable of the game or the map, or a calculation. The score and the other values that change during play MUST NOT be offered. The variable an action changes this way counts as a number in the variable registry.

#### Scenario: Add the level
- **WHEN** the author creates an action that adds "Map level + 1" to the map variable `keys`
- **THEN** it is saved as `{map_condition_name: 'keys', set_value: {add_to_value: {add: ["{{map_current_level}}", 1]}}}`

#### Scenario: Set a calculation
- **WHEN** the author creates an action that sets the map variable `keys` to "Map level + 1"
- **THEN** it is saved as `{map_condition_name: 'keys', set_value: {add: ["{{map_current_level}}", 1]}}`

#### Scenario: Previous operation name
- **GIVEN** an action loaded with `set_value: {add: 5}`
- **WHEN** the author changes the 5 to "Map level + 5"
- **THEN** it is saved with `set_value: {add_to_value: {add: ["{{map_current_level}}", 5]}}`
