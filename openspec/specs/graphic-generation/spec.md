# graphic-generation Specification

## Purpose

Lets an author create graphic templates by describing them in words, see and adjust the result before keeping it, and derive new graphics from their own.

## Requirements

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
When the generation ends, the editor SHALL show the graphic drawn by the engine, the model's description of it, and its parameters, which the user can try. The user can accept it, keep it for later, discard it or ask for a change. The JSON MUST NOT be shown.

#### Scenario: Trying a parameter
- **WHEN** the user changes the colour parameter of the result
- **THEN** the preview changes and nothing is saved

#### Scenario: Discarding the result
- **WHEN** the user discards the result and confirms
- **THEN** no template is created, the graphic is deleted for good and the dialog returns to the request, with its text

#### Scenario: Keeping the result for later
- **WHEN** the user keeps the result for later
- **THEN** no template is created, the graphic stays in Unused graphics and the dialog returns to the request, without its text

#### Scenario: Dialog closed while waiting
- **WHEN** the user closes the dialog during a generation and opens it again
- **THEN** the generation in progress, or its result, is shown

#### Scenario: Page reloaded while waiting
- **WHEN** the user reloads the page during a generation
- **THEN** the dialog shows it in progress when opened again, and its result reaches Unused graphics

### Requirement: Generated graphics are templates with parameters
A generated graphic SHALL be a self-contained graphic template, with a name, a description and parameters for what an author would most want to change, each with its label, type and range. It MAY hold inner templates.

#### Scenario: Reusable result
- **WHEN** a generated wall is accepted
- **THEN** each use of it can set its parameters

### Requirement: Accepting
Accepting SHALL create the template with the name the user confirms, as a map template or a user template. A name already in use MUST be refused without losing the result. Accepting as a user template takes the graphic out of Unused graphics at once; accepting as a map template, only when the section is saved.

#### Scenario: Map template
- **WHEN** the author accepts a graphic as a map template
- **THEN** it is added to the library of the section being edited and saved with it

#### Scenario: Left without saving
- **WHEN** the author accepts a graphic as a map template and leaves the section without saving
- **THEN** the map does not have it and it is still in Unused graphics

#### Scenario: Name in use
- **WHEN** the user accepts with the name of another of their templates
- **THEN** the editor asks for another name and keeps the result

### Requirement: Head and body together
The user SHALL be able to ask for a snake's head and body in one generation. The result is two independent templates that match, shown together, and accepted or discarded together. Each can also be asked for alone.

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

### Requirement: Unused graphics
The nav bar SHALL offer an Unused graphics entry for signed-in users. It opens the list of the generated graphics that the user has not saved, used or discarded, newest first, showing for each its preview, name, description, type and date, and the generation in progress if there is one. Each result of a change is a graphic of its own. They MUST NOT expire. A graphic that the engine cannot draw offers Retry instead of Save.

#### Scenario: Opening the list
- **WHEN** a user with two unused graphics and one being made opens Unused graphics
- **THEN** the one in progress and the two graphics are listed, the newest first

#### Scenario: A month later
- **WHEN** a graphic was generated a month ago and nothing was done with it
- **THEN** it is still listed

#### Scenario: Graphic that the engine refuses
- **WHEN** the engine finds an error in a listed graphic
- **THEN** its row says that it could not be made, without the reason, and offers Retry and Discard

### Requirement: Saving an unused graphic
Save SHALL ask for the name, create a user template with it and take the graphic out of Unused graphics. A name already in use MUST be refused without losing the graphic. A snake's head and body that are both unused are saved together.

#### Scenario: Save
- **WHEN** the user saves "Ghost" from Unused graphics
- **THEN** "Ghost" is in My Templates and no longer in Unused graphics

#### Scenario: Name in use when saving
- **WHEN** the user saves a graphic with the name of one of their templates
- **THEN** the editor asks for another name and the graphic stays in the list

#### Scenario: Saving a snake
- **WHEN** the user saves the head and body of a dragon
- **THEN** both templates are created, or neither if one name is refused

### Requirement: Discarding an unused graphic
Discard SHALL ask for confirmation and delete the graphic for good, with what was asked for. It MUST NOT give back a generation of the daily limit.

#### Scenario: Discard
- **WHEN** the user discards a graphic and confirms
- **THEN** it leaves the list and cannot be recovered

#### Scenario: Discard not confirmed
- **WHEN** the user presses Discard and then cancels
- **THEN** the graphic stays in the list

### Requirement: Badge of unused graphics
The Unused graphics entry SHALL show how many graphics reached the list since the user last opened it, counting only those still in it, and no badge when there are none. Opening the list, from any device, clears it.

#### Scenario: Two new graphics
- **WHEN** two generations end after the user last opened the list
- **THEN** the badge shows 2, and it disappears when the user opens the list

#### Scenario: New graphic discarded
- **WHEN** the badge shows 2 and the user discards one of those graphics in the dialog
- **THEN** the badge shows 1

### Requirement: Choosing an unused graphic
Wherever a section of an adventure or a map chooses a graphic, the editor SHALL also offer the unused graphics of the type that fits, in a group of their own. Choosing one copies it as a template of the section, with a free name, and uses it there. It leaves Unused graphics when the section is saved with that template, and MUST stay there if it is not. Until then that section does not offer it again.

#### Scenario: Chosen and saved
- **WHEN** the author chooses the unused graphic "Lava" for a map's walls and saves the section
- **THEN** the map has the template "Lava", its walls use it, and it is no longer in Unused graphics

#### Scenario: Chosen and cancelled
- **WHEN** the author chooses "Lava" and cancels the changes of the section, or leaves without saving
- **THEN** the map does not have it and "Lava" is still in Unused graphics

#### Scenario: Template removed before saving
- **WHEN** the author chooses "Lava", removes that template from the section and saves
- **THEN** "Lava" is still in Unused graphics

#### Scenario: Only the head
- **WHEN** the author chooses only the head of a generated snake and saves
- **THEN** the head leaves the list and the body stays

#### Scenario: Name taken in the map
- **WHEN** the section can already use a template named "Lava"
- **THEN** the copy gets another name, such as "Lava 2"

#### Scenario: The list cannot be updated
- **WHEN** the section is saved and the API does not answer when told that the graphic was used
- **THEN** the map keeps the template and the graphic stays in the list, where it can be discarded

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

### Requirement: Generated walls that follow the map
A generated wall for which the user names no colour SHALL take its main colour from the map, and MUST be able to use the colour generated for each cell so that its walls vary as the game's do.

#### Scenario: Stone wall
- **WHEN** a user asks for a stone wall without naming a colour and the model answers with `"{{cell_generated_color}}"` as the default of its main colour
- **THEN** the result is accepted, previewed and can be saved

### Requirement: Mark of the AI
Every button that asks the AI for a graphic, or opens the dialog to ask for one, SHALL show a robot icon beside its text.

#### Scenario: Beside a graphic
- **WHEN** the author looks at the Generate button of the snake's head
- **THEN** it has the robot icon

#### Scenario: Other places
- **WHEN** the author looks at "Generate a graphic" in My Templates, in Unused Graphics and in a section's templates, at Generate in the dialog, and at "Create variant"
- **THEN** all of them have the same icon
