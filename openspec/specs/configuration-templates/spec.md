# configuration-templates Specification

## Purpose

Lets an author define reusable, typed templates and use them in the places where they help (failure policies, item archetypes, named conditions and actions, map profiles, device-specific values, item repetition and shuffling), while every other template is preserved untouched.

## Requirements

### Requirement: Template library
Global sections and map sections SHALL offer a list of templates (`define_templates`). Each template has a unique name within its section, a type, and a body edited with the same editor as a value of that type, where any field can be marked as a parameter with an optional default.

#### Scenario: Item archetype with a parameter
- **WHEN** the author creates in the global general section a template "golden" of type item, with score marked as parameter `points` defaulting to 20
- **THEN** the saved definition is `{template_name: 'golden', _editor: {kind: 'fruit_item'}, template_value: {on_eat: {add_score: {template_parameter: 'points', default_value: 20}}}}`

#### Scenario: Duplicate name
- **WHEN** the author names a template like another one in the same section
- **THEN** the editor marks it as invalid and does not save it

### Requirement: Types offered
The editor SHALL offer these template types: failure strategy, failure strategy list, item, condition, action, action list, map section, and the value types used for device-specific values (number, quantity, axis position).

#### Scenario: Choosing a type
- **WHEN** the author creates a template
- **THEN** the type list holds exactly the types above

### Requirement: Using a template where it fits
Failure strategies and lists, fruit-list items, condition nodes, actions and action lists, and map sections SHALL offer "based on template", listing only the templates of the matching type visible from that place. Using one SHALL show a field per parameter and let the author override top-level fields.

#### Scenario: Archetype with override
- **WHEN** the author bases a fruit-list item on "golden", sets `points` to 50 and overrides x with 7
- **THEN** the saved item is `{template: {template_name: 'golden', points: 50}, x: 7}`

#### Scenario: Only matching types
- **WHEN** the author bases a condition node on a template
- **THEN** only condition templates are listed

#### Scenario: Combining templates
- **WHEN** the author bases an item on "golden" and then chooses "heavy" in "Combine with another template"
- **THEN** the saved item is `{t_complement: [{template: 'golden'}, {template: 'heavy'}], ...own keys}`, the dialog explains that a later template replaces the values an earlier one also sets and that the item's own values always win, and the order can be changed
- **AND** with one template left the item is saved as `{template: ...}` again, and a `t_complement` list holding anything but plain template uses is kept unchanged and shown read-only

#### Scenario: Visibility
- **WHEN** a template is defined in map 2's general section
- **THEN** it is not offered in map 3 nor in the global sections

### Requirement: Resolved preview
Every template use SHALL show the value it resolves to, as the engine computes it, next to its parameters and overrides.

#### Scenario: Preview of an archetype
- **WHEN** an item uses "golden" with `points` 50
- **THEN** its preview shows score 50 and the item's resolved position

### Requirement: Device-specific values
The author SHALL be able to define a template with the same name in the desktop and mobile sections, with different values, and use it in a nested field, so the field resolves differently per device.

#### Scenario: Region per device
- **WHEN** template "zone" (axis position) is `{from: 2, to: 30}` in desktop and `{from: 2, to: 20}` in mobile, and an item's x uses "zone"
- **THEN** the item's x is saved as `{template: 'zone'}` and the preview shows both resolutions

### Requirement: Map profiles
A map's section SHALL be able to be based on a map-section template, with the section's own fields overriding the profile's.

#### Scenario: Boss maps
- **WHEN** maps 3 and 6 are based on profile "boss" and map 6 sets its own game speed
- **THEN** both saved sections reference "boss", and map 6 also holds its own `game_speed`

### Requirement: Item repetition
A fruit-list item SHALL offer a repetition count (`t_repeat`), shown as a single entry with a count badge.

#### Scenario: Five copies
- **WHEN** the author sets 5 copies on an item
- **THEN** the saved item holds `t_repeat: 5` and the list shows it once with "×5"

### Requirement: Shuffled item list
A map's fruit list SHALL offer "shuffle the items every time the map starts", which saves the list wrapped in `t_random_order`.

#### Scenario: Shuffling on
- **WHEN** the author turns shuffling on for a list of three items
- **THEN** the saved `fruit_list` is `{t_random_order: [<the three items>]}` and the editor marks the order as not meaningful

### Requirement: Untyped and unsupported templates are preserved
Templates without a type, `base_template` uses, and template uses anywhere the editor does not offer them SHALL be kept unchanged and shown read-only. The author MAY give an untyped template a type when its body fits it.

#### Scenario: Hand-written template
- **WHEN** a loaded adventure defines a template without `_editor` and uses it in `game_speed`
- **THEN** both are saved unchanged and `game_speed` is shown as "set by template"

### Requirement: Removing a template in use
Deleting or renaming a template SHALL list its uses, including those inside inner templates, and ask for confirmation; on rename, its uses SHALL be renamed too.

#### Scenario: Renaming
- **WHEN** the author renames "golden" to "gold" while two items use it
- **THEN** both items reference "gold"

#### Scenario: Use inside an inner template
- **WHEN** the author renames the map template "extra" while the inner template "bonus" of "golden" uses it
- **THEN** the confirmation lists that use, and "bonus" references the new name

### Requirement: Collapsed templates
Each template of a section's list SHALL be collapsible. Those loaded MUST start collapsed, and one the author has just added MUST start open so it can be edited. A collapsed template shows its name as read-only text, its type, how many inner templates it holds, and the buttons to convert and remove it; its body and inner templates are hidden, not discarded, so unsaved edits are kept. A template with an empty or repeated name MUST be shown open, since its name has to be fixed. Inner templates follow the same rules within their container.

#### Scenario: Collapsed by default
- **WHEN** the author opens a section that defines templates
- **THEN** every template is collapsed and its name cannot be edited

#### Scenario: Add template
- **WHEN** the author adds a template
- **THEN** the new template is shown open, with its name and body editable

#### Scenario: Opening to rename
- **WHEN** the author opens a template
- **THEN** its name can be edited and its body and inner templates are shown

#### Scenario: Repeated name
- **WHEN** two templates of a section have the same name
- **THEN** the repeated one is shown open with the message that explains it

#### Scenario: Loaded inner templates
- **WHEN** the author opens a template that holds inner templates
- **THEN** each inner template is collapsed

### Requirement: Map section templates are saved with the section
Editing the body of a map section template MUST enable the section's Save and Cancel buttons, and saving the section MUST write what was typed into the template, without a separate step. Opening a section MUST NOT enable the buttons.

#### Scenario: Edit and save
- **GIVEN** a map section template with an empty body
- **WHEN** the author turns on the colour variation inside the template and saves the section
- **THEN** the template is saved with `color_variation` in its body

#### Scenario: Nothing edited
- **WHEN** the author opens a section that defines a map section template
- **THEN** the Save and Cancel buttons are not available
