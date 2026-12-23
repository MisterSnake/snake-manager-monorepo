# template-references Specification

## Purpose

Defines how an adventure refers to templates kept outside it, which references each section may hold, and what the game engine receives: a configuration whose only templates are local ones.

## Requirements

### Requirement: Reference form
An adventure SHALL refer to a user template with `{ user_template: "<id>" }`, in the same places and with the same options as a local `{ template: "<name>" }` use: overrides next to it, parameter values (`{ user_template: { template_name: "<id>", ...parameters } }`), and as an entry of `t_complement`. The editor MUST offer user templates only where a local template of the same type is offered.

#### Scenario: Item based on a user template with an override
- **WHEN** a fruit-list item is saved as `{ user_template: "u1", x: 4 }` and "u1" is a Fruit template
- **THEN** the game places that item as the template's item with `x` 4

#### Scenario: Picker offers library templates by type
- **WHEN** the author picks a template for a section's failure strategy list
- **THEN** the picker offers the section's visible local templates of that type and the author's enabled Failure Strategy List user templates, and no Fruit templates

### Requirement: Expanded configuration for the engine
The configuration handed to the engine SHALL contain no `user_template` reference and no dependency list. Each referenced user template MUST become a local template definition named `__ut_<id>`, visible to every use of it, with each reference rewritten as a use of that name, so parameters, overrides and combinations behave exactly as for local templates. Local templates MUST be kept as written.

#### Scenario: Engine receives local templates only
- **WHEN** an adventure whose map uses `{ user_template: "u1", x: 4 }` and the local template "local" is played
- **THEN** the engine receives a definition `__ut_u1` holding u1's body, the item `{ template: "__ut_u1", x: 4 }`, the definition of "local" unchanged, and no dependency list

#### Scenario: Shuffled list still shuffles
- **WHEN** an adventure's fruit list uses `t_random_order` and user templates
- **THEN** the order is shuffled by the game on every map start, as without user templates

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

### Requirement: Expansion uses the author's templates
An adventure SHALL be expanded with the user templates of its author (its owner), whoever asks for it. A reference to a user template that does not exist or belongs to another user MUST make the expansion fail with an error that names the reference.

#### Scenario: Playing someone else's published adventure
- **WHEN** a user plays a published adventure whose author's user template "u1" is used in a map
- **THEN** the game receives the adventure expanded with u1's current body

#### Scenario: Unknown reference
- **WHEN** an adventure refers to a user template id that does not exist
- **THEN** playing it fails with a message that names the missing template

### Requirement: Live references
A reference to a user template SHALL always expand to the template's body as last saved by its owner, including when the template is disabled.

#### Scenario: Owner edits a template
- **WHEN** the owner changes the body of a user template used by two of their adventures
- **THEN** the next time either adventure is played it uses the new body

### Requirement: Playing returns the expanded configuration
Fetching an adventure to play SHALL return its configuration expanded. Its owner MUST be able to fetch the stored, unexpanded configuration for editing.

#### Scenario: Published list and game start selector
- **WHEN** a client fetches a published adventure by id without asking for the stored form
- **THEN** the configuration it receives has no library references

#### Scenario: Editor opens an adventure
- **WHEN** the owner opens the adventure in the editor
- **THEN** the editor receives the stored configuration, with its `user_template` references

### Requirement: Expanding unsaved configurations
The editor SHALL get the expansion of its current state, saved or not, from the server, with the same rules as when playing, before it plays the adventure, tests a map, previews a template use or resolves template-based items on the board, whenever the configuration holds a library reference or an inner template. When the expansion fails, the editor MUST show the error instead of starting the game.

#### Scenario: Map test with a new reference
- **WHEN** the author adds a user template to an item and tests the map without saving
- **THEN** the test uses the user template's body

#### Scenario: Preview of a map template with an inner template
- **WHEN** an item uses the map template "golden", whose body uses its inner template "bonus", and the adventure has no library reference
- **THEN** the item's preview shows "golden" resolved with "bonus"

### Requirement: Stable section ids
Each map and the adventure's global section SHALL have an id, kept in `_editor.id`, that the engine ignores. The editor MUST give an id to a new map and to every map and global section that lacks one when the adventure is saved, and MUST keep it when a map is renamed or moved.

#### Scenario: Reordering keeps ids
- **WHEN** the author moves the second map to the first position and saves
- **THEN** each map keeps the id it had

#### Scenario: Adventure saved before this change
- **WHEN** an adventure without ids is saved by the editor
- **THEN** every map and the global section get an id

### Requirement: Dependency lists computed by the server
On every save the server SHALL compute, for each map and for the global section, the list of library templates it refers to (`template_dependency_list`, with the template's id, name and, for public templates, creator and version), and store it in that section, replacing whatever the client sent.

#### Scenario: Client sends a wrong list
- **WHEN** a save holds a map whose dependency list names a template that the map no longer uses
- **THEN** the stored map's list only holds the templates the map actually refers to

### Requirement: Disabled templates stay usable where already used
A save SHALL be accepted only if every reference to a disabled user template in a section was already in that same section (same id) in the previously stored version of the adventure. Otherwise the API MUST refuse the whole save with an error that names the template and the section.

#### Scenario: Map keeps a template that was disabled later
- **WHEN** a map used "u1" when it was last saved, the owner then disables "u1", and the author edits that map and saves
- **THEN** the save is accepted

#### Scenario: Another map starts using it
- **WHEN** "u1" is disabled and the author adds a use of it to a map that did not use it before
- **THEN** the save is refused with a message naming "u1" and that map

#### Scenario: Global section
- **WHEN** the global section already used "u1" before it was disabled
- **THEN** the global section may keep using it, and a map that did not use it may not add it

### Requirement: Disabled templates are not offered
The editor SHALL offer a disabled user template only to the sections that already use it.

#### Scenario: Picker in another map
- **WHEN** "u1" is disabled and used only by map A, and the author opens the picker in map B
- **THEN** "u1" is not offered in map B, and is still offered in map A

### Requirement: Reserved local template names
Local template names and inner template names starting with `__ut_`, `__pt_` or `__it_` SHALL be reserved. The editor MUST refuse such a name in a template library or an inner template list, and the API MUST refuse a save that defines one.

#### Scenario: Author types a reserved name
- **WHEN** the author names a local template `__ut_gold`
- **THEN** the name is marked as reserved and is not saved

#### Scenario: Reserved inner template name
- **WHEN** the author names an inner template `__it_bonus`
- **THEN** the name is marked as reserved and is not saved

### Requirement: Alert for disabled user templates in use
While a section is being edited, the editor SHALL show an alert for each disabled user template the section uses, saying it is disabled, that it still works in this section and that it cannot be added again once removed and saved.

#### Scenario: Opening a map that uses a disabled template
- **WHEN** the author opens a map that uses the disabled user template "u1"
- **THEN** the map's editor shows an alert naming "u1" as disabled and still usable in this map

### Requirement: Public template reference form
An adventure or a user template SHALL refer to a public template with `{ public_template: "<id>" }`, where the id names one version, in the same places and with the same options as a `user_template` reference.

#### Scenario: Strategy list from a public template
- **WHEN** a section's failure strategy list is saved as `{ public_template: "p7" }` and "p7" is an available Failure Strategy List
- **THEN** the game uses p7's strategies for that section

### Requirement: Expanding public templates
Expansion SHALL turn each referenced public template, and every public template it depends on, into a local template definition named `__pt_<id>`, with the references rewritten as uses of that name, as for user templates. A disabled public template MUST still expand. A removed or unknown one MUST make the expansion fail with an error naming it.

#### Scenario: Public template with a dependency
- **WHEN** a map uses public template "p7", whose body refers to public template "p3"
- **THEN** the expanded configuration defines `__pt_p7` and `__pt_p3`, and `__pt_p7`'s body uses `{ template: "__pt_p3" }`

#### Scenario: Playing with a removed template
- **WHEN** a published adventure uses a public template that has been removed
- **THEN** playing it fails with a message naming the template, instead of starting the game

### Requirement: Public templates in the dependency lists
A section's computed `template_dependency_list` SHALL include each public template the section refers to directly, with its id, name, creator name and version.

#### Scenario: Map using a public template
- **WHEN** a map that uses version 1 of "Awesome Template" by "Creator name" is saved
- **THEN** the map's dependency list holds that template's id, "Awesome Template", "Creator name" and version 1

### Requirement: Disabled and removed public templates on save
A save SHALL accept a reference to a disabled public template in a section only if the same section (same id) had it in the previously stored version, as for user templates. A save that adds a reference to a removed or unknown public template MUST be refused. A section that already referred to a template that was removed later MAY still be saved; it is reported as invalid (see the alert).

#### Scenario: New use of a disabled public template
- **WHEN** a map that did not use "p7" adds it while "p7" is disabled
- **THEN** the save is refused with a message naming "p7" and the map

#### Scenario: Saving a map that holds a removed template
- **WHEN** a map used "p7" before it was removed and the author edits another field and saves
- **THEN** the save is accepted and the map is still reported as invalid

### Requirement: Public templates in user templates
A user template MAY refer to public templates. Converting a local template into a user template SHALL keep its public references, and the user template's dependency list SHALL hold every public template it reaches, directly or through dependencies. A disabled public reference MUST be refused unless it was already in that template; the editor then offers the other available versions, latest first.

#### Scenario: Converting with a public reference
- **WHEN** a local Fruit template whose `fail` refers to public template P, which depends on Q, is converted into a user template
- **THEN** the user template keeps the reference to P, and its dependency list holds P and Q

### Requirement: Picking a public template
The template picker SHALL show first the public templates of the matching type that the section already uses, and offer a search over the available public templates of that type, filtered by creator name, template name and version, where inspecting a result shows its description and parameters. A disabled public template MUST be offered only to sections that already use it, and a removed one never.

#### Scenario: Quick pick of a template in use
- **WHEN** the author opens the picker in a map that already uses "Awesome Template" v1
- **THEN** "Awesome Template" v1 is listed first, before the search

#### Scenario: Searching
- **WHEN** the author searches by creator "Creator name"
- **THEN** the results are that creator's available templates of the matching type, and each one can be inspected to read its description

### Requirement: Alert for disabled public templates in use
While a section is being edited, the editor SHALL show an alert for each disabled public template the section uses, saying it is no longer enabled and that this section may keep using it, and offering to look for an available version of it, latest first.

#### Scenario: Looking for an update
- **WHEN** the author opens a map that uses disabled "Awesome Template" v1 and accepts the offer while v2 is available
- **THEN** the editor offers v2 and, if the author picks it, the map's uses of v1 refer to v2

#### Scenario: The new version is not saved by itself
- **WHEN** the author picks v2
- **THEN** nothing is saved, and the author can save the change or cancel it

### Requirement: Message for a newer version of a public template in use
While a section is being edited, the editor SHALL tell, for each `available` public template the section uses that has a newer available version, that a new version is available, and offer to use the newest one. For a template that is not `available`, only its warning SHALL be shown.

#### Scenario: A newer version exists
- **WHEN** the author opens a map that uses "Awesome Template" v1 while v2 is available
- **THEN** the editor says a new version is available and offers v2, changing nothing by itself

#### Scenario: The warning has priority
- **WHEN** the map uses a disabled v1 while v2 is available
- **THEN** only the warning that v1 is no longer enabled is shown

### Requirement: Alert for removed public templates in use
While a section is being edited, the editor SHALL show an alert for each removed public template it uses, saying the template was removed and that the map is invalid until its uses are removed or replaced.

#### Scenario: Opening a map with a removed template
- **WHEN** the author opens a map that uses a removed public template
- **THEN** the map's editor shows the removal alert, and the map's Test reports the error instead of starting
