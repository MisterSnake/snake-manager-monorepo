## MODIFIED Requirements

### Requirement: One group for the colours and the styles
The map's colour, the background's, their variations and the styles of the spheres and the beveled blocks SHALL be in one group, "Colors and styles", after the effects. The group MUST say which of them are set while it is closed.

#### Scenario: Group of the colours
- **WHEN** a map sets its base colour and the author opens "Map graphics"
- **THEN** "Colors and styles" is below "Effects", says "Map's color", and has the colours first and the styles below

### Requirement: Colours of the walls and of the background
The base colour of a section SHALL be called "Map's color" everywhere, as in the colours made from it. It and its variation SHALL be in one card and the background in another, each with a sample in its colour and variation. The card of the map's colour MUST say what uses it. That of the background MUST always offer "The map's color", or where its colours are inherited from, and "Its own", and show its own settings only with the second. The channels of a colour SHALL be shown only when asked for or when one is a calculation.

#### Scenario: Background with its own colours
- **WHEN** the author chooses "Its own" for the background
- **THEN** "Map's color" and "Background" each have their colour, their variation and a sample

#### Scenario: Inherited background
- **WHEN** a map sets no background colours and the adventure's general section does
- **THEN** the choice says "Inherited from the adventure's general section"

#### Scenario: Colour with a calculation
- **WHEN** a channel of a saved colour is a calculation
- **THEN** its channels are shown without asking for them

### Requirement: Adjusting all the walls
For the walls of a section, adjusting the game's graphic SHALL show there the colour, the bevel proportion, the size, the transparency and the tints of all the default walls. The colour MUST be of the walls only: it wins over the section's base colour and neither one changes the other. The styles MUST NOT offer the settings of the walls apart.

#### Scenario: From the Walls place
- **WHEN** the author adjusts the walls while they use the game's graphic
- **THEN** the settings of the walls are shown in that place, and what is changed there is saved as the style of the walls

#### Scenario: Walls with a graphic
- **WHEN** the walls have a graphic that is not the game's, chosen in the section or inherited
- **THEN** "Map's color" says that all the walls have their own graphic, where it comes from when it is inherited, and does not name the walls among what uses it, only the zones with the game's walls

#### Scenario: Colour of the walls
- **WHEN** a map has a blue base colour and the author gives all the walls a red one
- **THEN** the walls are red in the preview, on the board and in the game, the base colour stays blue, and changing it leaves the walls red

#### Scenario: Colour of the walls beside the map's
- **WHEN** all the walls have a colour of their own, chosen in the section or inherited
- **THEN** "Map's color" says so, and names the walls among what uses it only if their colour is made from it

#### Scenario: Background made from it
- **WHEN** the background has a colour of its own that starts from the map's
- **THEN** "Map's color" names the background among what uses it

## ADDED Requirements

### Requirement: Buttons while choosing a graphic
While a graphic is being chosen, its row SHALL show a prominent Cancel in place of its buttons (Change or Choose, Generate, Adjust and Clear). Cancel MUST close the list and leave the graphic as it was. The button SHALL be shown once, and MUST stay in view while the list scrolls.

#### Scenario: Changing a graphic
- **WHEN** the author presses Change on the snake's head
- **THEN** the list opens and the row has Cancel, and neither Generate, Adjust nor Clear

#### Scenario: Cancelling
- **WHEN** the author presses Cancel
- **THEN** the list closes, the graphic is the same and its buttons are back

### Requirement: Accepting or undoing an adjustment
While a graphic is being adjusted, its row SHALL show prominent Ok and Cancel buttons in place of the others. The previews and the board MUST follow each change. Ok closes the settings and keeps the changes without saving them. Cancel closes them and puts back what there was when they were opened, and nothing else. A graphic with nothing to adjust shows only Close. The buttons SHALL be shown once, and MUST stay in view while the settings scroll.

#### Scenario: Ok
- **WHEN** the author adjusts the snake's head, sets a blue color and presses Ok
- **THEN** the settings close, the head is blue in its preview and on the board, and the section has unsaved changes

#### Scenario: Cancel
- **WHEN** the author adjusts a graphic with size 60, sets 100 and presses Cancel
- **THEN** the settings close and its size is 60 in the preview, on the board and in what is saved

#### Scenario: Cancel in an empty place
- **WHEN** the author adjusts the game's graphic in a place where none is chosen, changes a setting and presses Cancel
- **THEN** no graphic is chosen there

#### Scenario: Cancel in all the walls
- **WHEN** the author adjusts all the walls, changes their color and the map's color, and presses Cancel
- **THEN** the walls have the color they had and the map's color keeps the change

#### Scenario: Section without other changes
- **WHEN** a section has no unsaved changes and the author changes a setting of one of its graphics and presses Cancel
- **THEN** the section has no unsaved changes

#### Scenario: Saving with the settings open
- **WHEN** the author saves the section while a graphic is being adjusted
- **THEN** the changes are saved and the settings close, as with Ok

#### Scenario: Testing with the settings open
- **WHEN** the author tests the map while a graphic is being adjusted
- **THEN** the test has the changes, and afterwards the settings are still open and Cancel still undoes them

### Requirement: One graphic edited at a time
While a graphic of a section is being chosen, adjusted or previewed, the buttons of the section's other graphics, and the controls that change its wall zones, SHALL be disabled and say which graphic is being edited. An item's own graphics, and those of a template's body, count apart from the section's.

#### Scenario: Another element
- **WHEN** the author is adjusting the snake's head
- **THEN** the buttons of the snake's body, the item, the enemies, the walls, the effects and the zones are disabled until Ok or Cancel

#### Scenario: Folding the group
- **WHEN** the author folds the group of the graphic being adjusted
- **THEN** the changes are kept, as with Ok, and the other graphics can be edited

#### Scenario: Item
- **WHEN** the author is choosing an item's graphic in its dialog
- **THEN** the buttons of its effect when eaten are disabled

#### Scenario: Generated graphic for another place
- **WHEN** the author closes the dialog while a graphic is generated for the walls, adjusts the snake's head, and then accepts the result
- **THEN** the walls use it and the snake's head is still being adjusted
