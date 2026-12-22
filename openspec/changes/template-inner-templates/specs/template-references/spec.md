# Spec Delta

## MODIFIED Requirements

### Requirement: Reserved local template names
Local template names and inner template names starting with `__ut_`, `__pt_` or `__it_` SHALL be reserved. The editor MUST refuse such a name in a template library or an inner template list, and the API MUST refuse a save that defines one.

#### Scenario: Author types a reserved name
- **WHEN** the author names a local template `__ut_gold`
- **THEN** the name is marked as reserved and is not saved

#### Scenario: Reserved inner template name
- **WHEN** the author names an inner template `__it_bonus`
- **THEN** the name is marked as reserved and is not saved

### Requirement: Templates that use other templates
A user template's body MAY refer to other user templates of the same owner. Expansion SHALL follow those references and add a definition for each template reached. A chain of references that comes back to a template already being expanded MUST make the expansion fail, and saving a user template that would close such a cycle MUST be refused. The check covers chains through map, inner, user and public templates alike (see `inner-templates`).

#### Scenario: Fruit template using a strategy list
- **WHEN** a map uses the Fruit template "u1", whose `fail` is `{ user_template: "u2" }`
- **THEN** the expanded configuration defines both `__ut_u1` and `__ut_u2`, and `__ut_u1`'s body uses `{ template: "__ut_u2" }`

#### Scenario: Cycle
- **WHEN** the user saves "u2" with a reference to "u1", and "u1" already refers to "u2"
- **THEN** the save is refused with a message that names the cycle

#### Scenario: Cycle through an inner template of a user template
- **WHEN** the user saves "u1" with an inner template that refers to "u2", and "u2" already refers to "u1"
- **THEN** the save is refused with a message that names the cycle

### Requirement: Expanding unsaved configurations
The editor SHALL get the expansion of its current state, saved or not, from the server, with the same rules as when playing, before it plays the adventure, tests a map, previews a template use or resolves template-based items on the board, whenever the configuration holds a library reference or an inner template. When the expansion fails, the editor MUST show the error instead of starting the game.

#### Scenario: Map test with a new reference
- **WHEN** the author adds a user template to an item and tests the map without saving
- **THEN** the test uses the user template's body

#### Scenario: Preview of a map template with an inner template
- **WHEN** an item uses the map template "golden", whose body uses its inner template "bonus", and the adventure has no library reference
- **THEN** the item's preview shows "golden" resolved with "bonus"
