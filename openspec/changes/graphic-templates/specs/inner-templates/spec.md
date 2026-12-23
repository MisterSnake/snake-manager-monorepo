# Spec Delta

## MODIFIED Requirements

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

### Requirement: Promoting an inner template
The editor SHALL offer to promote an inner template of a map template into a map template, defined in its container's section, and an inner template of a user template, when its type is one a user template can have, into a user template. The new template is an independent copy, the container MUST stay unchanged, and the sibling inner templates it uses, directly or through each other, MUST be copied as its inner templates with their names.

#### Scenario: Promoting to a map template
- **WHEN** the map template "golden" has the inner templates "bonus" and "points", "bonus" uses "points", and the author promotes "bonus"
- **THEN** the section defines a new map template "bonus" holding the inner template "points", and "golden" still holds "bonus" and "points"

#### Scenario: Type that cannot be a user template
- **WHEN** an inner template of a user template is a Condition
- **THEN** promoting it into a user template is not offered
