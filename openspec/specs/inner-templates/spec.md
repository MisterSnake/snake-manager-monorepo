# inner-templates Specification

## Purpose

Lets a template carry private building blocks of its own, inner templates, that only it and its other inner templates can use, so large templates do not repeat themselves.

## Requirements

### Requirement: Inner template list
A map template, a user template and a public template SHALL each be able to hold a list `inner_templates`. Each inner template has a name, unique within its container, a type of the types offered for map templates, a body and its parameters, written like a map template definition. An inner template MUST NOT hold inner templates.

#### Scenario: Map template with an inner template
- **WHEN** the author adds to the map template "golden" an inner template "bonus" of type action list and saves the section
- **THEN** the saved definition of "golden" holds `inner_templates: [{template_name: 'bonus', _editor: {kind: 'action_list'}, template_value: [...]}]`

#### Scenario: Repeated inner name
- **WHEN** two inner templates of the same container have the same name
- **THEN** the editor marks the second as invalid and does not save it, and the API refuses a save that holds it

#### Scenario: Nested inner list
- **WHEN** a save holds an inner template that has its own `inner_templates`
- **THEN** the API refuses the save with a message naming the inner template

### Requirement: Inner template reference form
A use of an inner template SHALL be written `{inner_template: "<name>"}` or `{inner_template: {template_name: "<name>", ...parameters}}`, with the same options as a `{template: ...}` use: overrides next to it, parameter values, and as an entry of `t_complement`. The editor MUST offer inner templates only where a template of the same type is offered.

#### Scenario: Container uses its inner template
- **WHEN** the map template "golden" sets its `on_eat` to `{inner_template: {template_name: 'bonus', points: 5}}`
- **THEN** the game applies "bonus" with `points` 5 wherever "golden" is used

### Requirement: Who may use an inner template
An inner template SHALL be usable only by its container's body and by the other inner templates of the same container. A use of an inner template anywhere else, or of a name the container does not hold, MUST make the save fail with an error that names it.

#### Scenario: Use from outside the container
- **WHEN** a fruit-list item of a map is saved as `{inner_template: 'bonus'}`
- **THEN** the save is refused with a message saying "bonus" is not available there

#### Scenario: Sibling inner templates
- **WHEN** the inner template "bonus" of "golden" uses the inner template "points" of "golden"
- **THEN** the save is accepted

### Requirement: What an inner template may use
An inner template MUST NOT refer directly to its own container. Besides its sibling inner templates, an inner template of a map template MAY use map templates, user templates and public templates; one of a user template MAY use user templates and public templates; one of a public template MAY use public templates, including other versions of its container.

#### Scenario: Inner template uses its container
- **WHEN** the inner template "bonus" of the map template "golden" uses `{template: 'golden'}`
- **THEN** the save is refused with a message saying an inner template cannot use its container

#### Scenario: Inner template of a user template uses a map template
- **WHEN** an inner template of a user template holds a `{template: ...}` use
- **THEN** the save of the user template is refused with a message saying map templates are not available there

#### Scenario: Inner template of a map template uses a user template
- **WHEN** the inner template "bonus" of the map template "golden" uses the user template "u1"
- **THEN** the save is accepted and the game applies "u1" inside "bonus"

### Requirement: Inner templates reach the engine as local templates
The configuration handed to the engine SHALL contain no `inner_templates` list and no `inner_template` reference. Each inner template MUST become a local template definition with a name starting with `__it_`, placed in the section that defines its container for a map template, and in the global general section for a user or public template, with each use rewritten as a use of that name.

#### Scenario: Map template with an inner template is played
- **WHEN** an adventure whose global section defines "golden", with the inner template "bonus", is played
- **THEN** the engine receives in the global general section a definition `__it_...` holding "bonus"'s body, "golden"'s body uses that name, and no `inner_templates` list

#### Scenario: Device-specific containers
- **WHEN** "zone" is defined in both the desktop and the mobile section, each with its own inner template "edge"
- **THEN** each device's "zone" uses its own "edge"

### Requirement: Template cycles are refused
A chain of template uses that comes back to a template already on the chain SHALL be refused, through any mix of map, inner, user and public templates. Saving an adventure or a user template that holds such a chain, and promoting or publishing one that would create it, MUST fail with an error that names the templates of the cycle in order.

#### Scenario: Cycle through an inner template
- **WHEN** "golden" uses its inner template "bonus", "bonus" uses the map template "extra", and "extra" uses "golden"
- **THEN** the save is refused with a message naming golden → bonus → extra → golden

#### Scenario: Cycle between map templates
- **WHEN** the map template "a" uses "b" and "b" uses "a"
- **THEN** the save is refused with a message naming the cycle

#### Scenario: Container reached without a cycle
- **WHEN** the inner template "bonus" of "golden" uses "extra", "extra" uses "golden", and "golden" does not use "bonus"
- **THEN** the save is accepted

### Requirement: Naming when templates become inner templates
When promotion or publication turns templates into inner templates of one container, the container's own inner templates SHALL keep their names, and each template brought in SHALL keep its name. An inner template of a template brought in that clashes MUST become `<container name>__<inner name>`, and a name that still clashes MUST get the suffix ` 2`, ` 3` and so on. Uses MUST be rewritten to the new names, and the editor MUST list the renames before the author confirms.

#### Scenario: Clashing inner names
- **WHEN** the user template "A" has the inner template "b1" and uses the user template "B", which has the inner template "b1", and "A" is published
- **THEN** the published version holds the inner templates "b1", "B" and "B__b1", and "B"'s body uses "B__b1"

#### Scenario: Template brought in clashes with an inner template
- **WHEN** "A" has an inner template named "B" and uses the user template "B", and "A" is published
- **THEN** the published version holds "B" (its own) and "B 2" (the user template), and "A"'s uses of the user template refer to "B 2"

#### Scenario: Summary before confirming
- **WHEN** a publication or promotion renames inner templates
- **THEN** the confirmation lists each rename with the template it came from

### Requirement: Promoting an inner template
The editor SHALL offer to promote an inner template of a map template into a map template, defined in its container's section, and an inner template of a user template, when its type is one a user template can have, into a user template. The new template is an independent copy, the container MUST stay unchanged, and the sibling inner templates it uses, directly or through each other, MUST be copied as its inner templates with their names.

#### Scenario: Promoting to a map template
- **WHEN** the map template "golden" has the inner templates "bonus" and "points", "bonus" uses "points", and the author promotes "bonus"
- **THEN** the section defines a new map template "bonus" holding the inner template "points", and "golden" still holds "bonus" and "points"

#### Scenario: Type that cannot be a user template
- **WHEN** an inner template of a user template is a Condition
- **THEN** promoting it into a user template is not offered

### Requirement: Name of a promoted inner template
Promoting an inner template SHALL propose its name, editable by the author. A name already used by a map template of the same section, or, ignoring case, by one of the user's user templates, MUST be refused before anything changes.

#### Scenario: Clashing name
- **WHEN** the author promotes the inner template "bonus" into a map template in a section that already defines "bonus"
- **THEN** the editor asks for another name and nothing changes until one is accepted

### Requirement: Editing inner templates
Each template of a section's template library and the user template detail SHALL show a collapsible "Inner templates" list, where the author adds, edits, renames, removes and promotes inner templates with the same editor as a template. An inner template's editor MUST NOT show an inner template list, and neither does a graphic template. Only the types the container's body can use SHALL be offered when adding one (an Item: action, axis position, condition, failure strategy; a Failure Strategy List: failure strategy; a Map section: action, action list, failure strategy, failure strategy list; a Condition: condition; an Action list: action); a template whose body can use none (an Action, a Failure strategy, a Number, a Quantity, an Axis position) MUST NOT offer adding one, and shows its list only while it holds inner templates.

#### Scenario: Types offered for an Item
- **WHEN** the author adds an inner template to an Item template
- **THEN** only Action, Axis position, Condition and Failure strategy are offered

#### Scenario: Template whose body cannot use one
- **WHEN** the author opens a Number template that holds no inner template
- **THEN** no inner template list is shown

#### Scenario: Adding an inner template
- **WHEN** the author opens the map template "golden" and adds an inner template
- **THEN** the new inner template is shown open, with its name, type and body editable

#### Scenario: Map section template
- **WHEN** the author opens a map section template
- **THEN** its inner template list is shown below its section editor

#### Scenario: Graphic inside a Fruit template
- **WHEN** a Fruit template holds an item graphic as an inner template and the author opens it
- **THEN** its preview, description and parameters are shown, not its body

### Requirement: Inner templates in the pickers
While the author edits a container's body or one of its inner templates, the template pickers SHALL offer the container's inner templates of the matching type in a group "Inner templates". The inner template being edited MUST NOT be offered to itself, and inner templates MUST NOT be offered anywhere else.

#### Scenario: Picker inside an inner template
- **WHEN** the author picks a template inside the inner template "bonus" of "golden"
- **THEN** "golden"'s other inner templates of the matching type are offered, and "bonus" and "golden" are not

#### Scenario: Picker outside the container
- **WHEN** the author picks a template for a fruit-list item of a map
- **THEN** no inner template is offered

### Requirement: Renaming and removing an inner template
Renaming or removing an inner template SHALL list its uses within its container and ask for confirmation; on rename, those uses SHALL be renamed too.

#### Scenario: Renaming
- **WHEN** the author renames the inner template "points" to "score" while "golden" and "bonus" use it
- **THEN** both uses refer to "score"
