# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Actions saved with the previous names
The editor SHALL read and show actions saved with `add`, `subtract` or `multiply` and a number like those with the current names. It MUST save them unchanged until the author changes their operation or number, and with the current names from then on.

#### Scenario: Not edited
- **WHEN** an adventure with `set_value: {add: 5}` is loaded and the author changes only the name of the variable
- **THEN** the action is saved with `set_value: {add: 5}`

#### Scenario: Edited
- **WHEN** the author changes that 5 to 6
- **THEN** the action is saved with `set_value: {add_to_value: 6}`
