# Spec Delta

## ADDED Requirements

### Requirement: Game warnings after a test
A map test SHALL collect the warnings the engine gives about numeric values (through `alAviso`, engine 1.6.0 or later) and, when the player closes, list them once: the field in the editor's words, the map, the value written or calculated, and the value the game used or "not used". A test without warnings MUST NOT show the list.

#### Scenario: Speed out of range
- **GIVEN** the tested map sets game speed to 60
- **WHEN** the author closes the player
- **THEN** the list says that game speed on that map was 60 and the game used 43

#### Scenario: No warnings
- **WHEN** a test ends without warnings about numeric values
- **THEN** no list is shown

#### Scenario: Older engine
- **WHEN** the installed engine is 1.5.0
- **THEN** the test runs as before and no list is shown
