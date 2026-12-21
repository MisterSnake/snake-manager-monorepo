# Spec Delta

## MODIFIED Requirements

### Requirement: Actions on variables
An item's `on_put` and `on_eat` SHALL each hold a list of actions on variables, edited as described by the game-variables capability.

#### Scenario: Counting keys
- **WHEN** the author adds to `on_eat` an action that adds 1 to the map variable `keys`
- **THEN** the saved item has `on_eat.set_conditions: [{map_condition_name: 'keys', set_value: {add_to_value: 1}}]`
