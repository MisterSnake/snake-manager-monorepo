# Spec Delta

## Purpose

Lets an author create graphic templates by describing them in words, see and adjust the result before keeping it, and derive new graphics from their own.

## ADDED Requirements

### Requirement: Asking for a graphic
The editor SHALL let a signed-in user ask for a graphic with a description, the type of element (snake head, snake body, snake head and body, item, enemy, wall or effect) and the animation level (animated or static). The description is required, up to 1000 characters.

#### Scenario: Animated enemy
- **WHEN** the user writes "a ghost that floats", chooses enemy and animated, and presses Generate
- **THEN** a generation starts and the dialog shows that it is in progress

#### Scenario: Effect
- **WHEN** the user chooses effect
- **THEN** the animation level is not asked for, because effects are always animated

### Requirement: Where a graphic can be asked for
Generation SHALL be offered in My Templates, in the template library of each section, and wherever the author chooses a graphic, there with the type already set. The result is always a template.

#### Scenario: From a map's walls
- **WHEN** the author generates a graphic from the wall graphic of a map and accepts it
- **THEN** a template is created and the map's walls use it

#### Scenario: From My Templates
- **WHEN** the user generates a graphic in My Templates and accepts it
- **THEN** it is a new user template

### Requirement: Result
When the generation ends, the editor SHALL show the graphic drawn by the engine, the model's description of it, and its parameters, which the user can try. The user can accept it, reject it or ask for a change. The JSON MUST NOT be shown.

#### Scenario: Trying a parameter
- **WHEN** the user changes the colour parameter of the result
- **THEN** the preview changes and nothing is saved

#### Scenario: Rejecting
- **WHEN** the user rejects the result
- **THEN** no template is created and the dialog returns to the request, with its text

#### Scenario: Dialog closed while waiting
- **WHEN** the user closes the dialog during a generation and opens it again
- **THEN** the generation in progress, or its result, is shown

### Requirement: Generated graphics are templates with parameters
A generated graphic SHALL be a self-contained graphic template, with a name, a description and parameters for what an author would most want to change, each with its label, type and range. It MAY hold inner templates.

#### Scenario: Reusable result
- **WHEN** a generated wall is accepted
- **THEN** each use of it can set its parameters

### Requirement: Accepting
Accepting SHALL create the template with the name the user confirms, as a map template or a user template. A name already in use MUST be refused without losing the result.

#### Scenario: Map template
- **WHEN** the author accepts a graphic as a map template
- **THEN** it is added to the library of the section being edited and saved with it

#### Scenario: Name in use
- **WHEN** the user accepts with the name of another of their templates
- **THEN** the editor asks for another name and keeps the result

### Requirement: Head and body together
The user SHALL be able to ask for a snake's head and body in one generation. The result is two independent templates that match, shown together, and accepted or rejected together. Each can also be asked for alone.

#### Scenario: Matching snake
- **WHEN** the user asks for the head and body of "a green dragon" and accepts
- **THEN** a snake head template and a snake body template are created, and the generation counted once

#### Scenario: Shared colour
- **WHEN** both have the parameter "Main colour" and the user changes it in the result
- **THEN** both previews change

### Requirement: Asking for a change
From a result, the user SHALL be able to ask for a change in words. The change starts from the graphic shown, gives a new result and counts as a generation. The user can go back to the previous result.

#### Scenario: Darker
- **WHEN** the user asks "make it darker" on a result
- **THEN** a new version of that graphic is shown

#### Scenario: Going back
- **WHEN** the user prefers the result before the change
- **THEN** they can return to it and accept it

### Requirement: Create variant
The editor SHALL offer to create a variant of each of the user's own graphic templates, map or user, by asking for a change in words. Accepting creates a new template and MUST leave the original unchanged. It is not offered on public templates.

#### Scenario: Variant of a user template
- **WHEN** the user creates the variant "with horns" of "Dragon head" and accepts it
- **THEN** there is a new template, and the adventures that use "Dragon head" look the same

### Requirement: Failed generations
When the graphic is not valid or cannot be drawn, the editor SHALL say that the generation failed, without the technical reason, and offer to retry. The retry MUST give the model the problems found.

#### Scenario: Graphic that cannot be drawn
- **WHEN** the engine finds an error in a generated graphic
- **THEN** the user sees that the generation failed and a Retry button, and no detail of the problem

#### Scenario: Retry
- **WHEN** the user presses Retry
- **THEN** the new attempt receives the problems of the previous one

#### Scenario: Static graphic that moves
- **WHEN** a static graphic was asked for and the result is animated
- **THEN** it is treated as a failure

### Requirement: Requests that are not a graphic
When the model declines a request, the editor SHALL say so in the model's words or with a general message, and let the user change the description.

#### Scenario: Unrelated text
- **WHEN** the description asks for something other than a graphic
- **THEN** the user is told that no graphic was generated and can write another description

### Requirement: Daily limit
Each user SHALL have a number of generations per day, 10 at first, that starts again at midnight UTC. The dialog MUST show how many are left, and with none left it MUST say when there will be more.

#### Scenario: Limit reached
- **WHEN** a user who has used 10 generations today asks for another
- **THEN** it is refused, and the dialog says when they can generate again

#### Scenario: Parallel requests
- **WHEN** a user with one generation left sends two requests at the same time
- **THEN** only one is accepted

### Requirement: What counts
A generation, a change and a variant SHALL count as one each. The first two retries of a failed generation, and the attempts the API makes by itself, MUST NOT count. A generation that could not be served MUST be given back.

#### Scenario: Retry after a failure
- **WHEN** a generation fails and the user retries it once
- **THEN** the retry does not reduce the generations left

#### Scenario: Third retry
- **WHEN** the user retries the same failed generation for the third time
- **THEN** it counts as one

#### Scenario: Service not available
- **WHEN** a generation ends because the credits ran out
- **THEN** the user has as many left as before

### Requirement: Generation not available
When generation is switched off, has no credits or the service does not answer, the editor SHALL say that it is not available for now and keep the rest working.

#### Scenario: Switched off
- **WHEN** generation is off and the user opens My Templates
- **THEN** generating is disabled with that message, and existing graphics work as always
