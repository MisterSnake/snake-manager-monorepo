# item-behaviour Specification

## Purpose

Lets an author define what each fruit-list item does when the engine places it and when the snake eats it, and how the item takes part in the map's item queue.

## Requirements

### Requirement: Effects when eaten
Each fruit-list item SHALL offer its `on_eat` effects: score (engine default, none, or a number), how many required fruits it discounts (default, none, or a number), how much the snake grows (default, none, or a number), whether it stays on the board, and whether eating it places the next queued item. A field left at the engine default MUST be absent from the saved item.

#### Scenario: Golden fruit
- **WHEN** the author sets score 50, discount 2 and growth 3 on an item
- **THEN** the saved item has `on_eat: {add_score: 50, add_to_fruit_count: 2, grow_snake: 3}`

#### Scenario: All defaults
- **WHEN** an item has every `on_eat` field at its default
- **THEN** the saved item has no `on_eat`

#### Scenario: Not advancing the queue
- **WHEN** the author turns off "place the next item" on an item
- **THEN** the saved `on_eat` holds `continue_with_secuency: false` and the editor warns that the map is not cleared if this item brings the required fruits to 0

### Requirement: Effects when placed
Each fruit-list item SHALL offer its `on_put` options: its weight for the item limit (default, does not count, or a number, which cannot be negative).

#### Scenario: Item outside the limit
- **WHEN** the author marks an item as "does not count for the limit"
- **THEN** the saved item has `on_put: {discount_item: false}`

### Requirement: Repetition
An item SHALL offer to repeat itself when placed or when eaten (only one of the two), without limit or up to a number of times, at the end of the queue or at a given queue position.

#### Scenario: Repeat three times right away when eaten
- **WHEN** the author chooses "repeat when eaten", 3 times, position 0
- **THEN** the saved item has `on_eat.enable_repeat: {quantity: 3, delay: 0}`

#### Scenario: One trigger at a time
- **WHEN** an item repeats when placed and the author turns on "repeat when eaten"
- **THEN** the repetition when placed is turned off

### Requirement: Actions on variables
An item's `on_put` and `on_eat` SHALL each hold a list of actions on variables, edited as described by the game-variables capability.

#### Scenario: Counting keys
- **WHEN** the author adds to `on_eat` an action that adds 1 to the map variable `keys`
- **THEN** the saved item has `on_eat.set_conditions: [{map_condition_name: 'keys', set_value: {add_to_value: 1}}]`

### Requirement: Queue mode
An item with a condition SHALL offer how it uses the item queue: in the queue and skipped when its condition is false; in the queue and waiting for its condition (holding its place or not); or outside the queue, placed whenever its condition becomes true (now or as the next queued item).

#### Scenario: Outside the queue
- **WHEN** the author chooses "outside the queue, placed when the condition becomes true"
- **THEN** the saved item's `conditions` holds `use_item_list_secuency: false`

#### Scenario: No condition
- **WHEN** an item has no condition
- **THEN** the queue mode is not offered

### Requirement: Item edits keep the item's place and position
Editing an item's behaviour SHALL NOT change its position, its region or its place in the fruit list.

#### Scenario: Changing score on a placed fruit
- **WHEN** the author changes the score of the third item, placed at x 5, y 3
- **THEN** the saved list still has that item third, at x 5, y 3
