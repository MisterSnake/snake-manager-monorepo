# Spec Delta

## ADDED Requirements

### Requirement: Formulas in the settings of the game's graphic
Every colour in the settings of the game's own graphic SHALL take a formula, and its preview and the board MUST follow it.

#### Scenario: Snake that contrasts
- **WHEN** the author sets the snake's head and body to the map's colour with the hue turned 180 degrees
- **THEN** in each map the snake has the colour opposite to that map's

### Requirement: Generated colour in the game's walls
The colour and the tints of the game's walls, all of them or in a zone, SHALL offer the colour generated for each cell, and choosing it as the colour MUST say that the variation is already part of it.

#### Scenario: Greyer walls
- **WHEN** the author sets all the walls to the generated colour with its saturation lowered by 40 %
- **THEN** in a map test each wall has its own shade, less vivid than the map's colour

#### Scenario: On the board
- **WHEN** the same section is seen on the board
- **THEN** every wall shows the formula applied to the map's colour, without variation

### Requirement: Outline of the game's walls
The settings of the game's walls, of all of them and of a zone, SHALL offer the colour of the outline, saved as `border_color`, with the starting colours and steps of the colour of the walls. While it is not set the editor MUST say that it is black, or where it is inherited from, and turning it on MUST start with that colour. The preview and the board MUST show it.

#### Scenario: Green outline
- **WHEN** the author turns on the outline colour of all the walls and chooses a green
- **THEN** it is saved in `graphic_styles.walls.border_color`, and the walls of the preview and the board have a green outline

#### Scenario: Shade of its own wall
- **WHEN** the author makes the outline from the colour of each wall, darkened
- **THEN** in a map test the outline of each wall is a darker shade of it

#### Scenario: Outline of a zone
- **WHEN** a zone leaves its outline off and all the walls have a green one
- **THEN** the zone says that it comes from the settings of the walls

## MODIFIED Requirements

### Requirement: One group for the colours and the styles
The map's colour, the background's, their variations and the styles of the spheres and the beveled blocks SHALL be in one group, "Colours and styles", after the effects. The group MUST say which of them are set while it is closed.

#### Scenario: Group of the colours
- **WHEN** a map sets its base colour and the author opens "Map graphics"
- **THEN** "Colours and styles" is below "Effects", says "Map's colour", and has the colours first and the styles below

### Requirement: Colours of the walls and of the background
The base colour of a section SHALL be called "Map's colour" everywhere, as in the colours made from it. It and its variation SHALL be in one card and the background in another, each with a sample in its colour and variation. The card of the map's colour MUST say what uses it. That of the background MUST always offer "The map's colour", or where its colours are inherited from, and "Its own", and show its own settings only with the second. The channels of a colour SHALL be shown only when asked for or when one is a calculation.

#### Scenario: Background with its own colours
- **WHEN** the author chooses "Its own" for the background
- **THEN** "Map's colour" and "Background" each have their colour, their variation and a sample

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
- **THEN** "Map's colour" says that all the walls have their own graphic, where it comes from when it is inherited, and does not name the walls among what uses it, only the zones with the game's walls

#### Scenario: Colour of the walls
- **WHEN** a map has a blue base colour and the author gives all the walls a red one
- **THEN** the walls are red in the preview, on the board and in the game, the base colour stays blue, and changing it leaves the walls red

#### Scenario: Colour of the walls beside the map's
- **WHEN** all the walls have a colour of their own, chosen in the section or inherited
- **THEN** "Map's colour" says so, and names the walls among what uses it only if their colour is made from it

#### Scenario: Background made from it
- **WHEN** the background has a colour of its own that starts from the map's
- **THEN** "Map's colour" names the background among what uses it
