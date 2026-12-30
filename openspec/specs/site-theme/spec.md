# site-theme Specification

## Purpose

The "Snake vs. Blight" look shared by every page and dialog of Snake Manager, with the illustrations of its menus, so the whole site reads as one product and stays readable and usable.

## Requirements

### Requirement: Same look on every page
Every page SHALL share the home page's style: a background of shapes, framed cards with rounded corners, the display font in page and menu titles, and chunky buttons for the main actions. The home page keeps its pastel colours; the other pages MUST use a night blue background, green for the main action and gold for what is open. Dialogs MUST use the same frame, title font and buttons.

#### Scenario: Opening the editor from the home page
- **WHEN** the author goes from the home page to the adventure list and opens an adventure
- **THEN** both pages have the same kind of cards, titles and buttons, on the night blue background

#### Scenario: Template pages
- **WHEN** a signed-in user opens My Templates, Unused Graphics, Public Templates or a template's page
- **THEN** the page has the same look

#### Scenario: Dialog
- **WHEN** the author opens a dialog, such as the one for deleting a map
- **THEN** it has the theme's frame, title font and buttons

### Requirement: Navigation bar unchanged
The theme MUST NOT change the look, size or behaviour of the navigation bar on any page.

#### Scenario: Bar on an editor page
- **WHEN** a user opens any page at desktop or phone width
- **THEN** the navigation bar looks as it did before the theme reached that page

### Requirement: Illustrated menus
Each menu of the adventure editor SHALL show an illustration or icon of its subject beside its title, also while folded or not defined. So SHALL each group of Map graphics: Elements, Walls, Effects, and Colors and styles, with a header that stands out from the rows inside it. The device tabs MUST show the device they are for.

#### Scenario: Folded menu
- **WHEN** the author looks at the folded Events menu
- **THEN** its header shows its illustration, its title and its summary

#### Scenario: Device tabs
- **WHEN** the author looks at a map's tabs
- **THEN** General, Desktop and Mobile each show their own device illustration

#### Scenario: Menu without its own picture
- **WHEN** the author looks at JSON result, which has no picture of its own
- **THEN** its header shows an icon

#### Scenario: Groups of Map graphics
- **WHEN** the author opens Map graphics
- **THEN** each of its four groups shows a picture, its title and its summary, also while folded

### Requirement: Illustrations are decoration
The illustrations SHALL be hidden from assistive technology, and MUST NOT replace a title or move the content when they load. A page MUST remain usable when they cannot be loaded.

#### Scenario: Screen reader
- **WHEN** a screen reader reads a menu's header
- **THEN** it announces the title and state, and nothing for the picture

#### Scenario: Picture missing
- **WHEN** an illustration fails to load
- **THEN** the menu's title and controls are shown and work

### Requirement: Light pictures
The site SHALL serve reduced versions of the illustrations, never the source files: at most 40 KB for each menu picture and 100 KB for the board's. A picture MUST be downloaded only when a page that shows it is opened.

#### Scenario: Home page
- **WHEN** a visitor opens only the home page
- **THEN** no editor illustration is downloaded

### Requirement: Readable forms
Fields SHALL stay on a light, plain surface with the body font. Text in menus, buttons and tabs MUST have a contrast of at least 4.5:1 (3:1 for large text), and every control MUST show a visible focus.

#### Scenario: Editing fields
- **WHEN** the author opens a menu with fields
- **THEN** the fields are on a light surface without a picture or a gradient behind them

#### Scenario: Keyboard
- **WHEN** the author moves through a section with the keyboard
- **THEN** the focused control is always visibly marked

### Requirement: Colours with a meaning
Colours that tell something SHALL keep telling it: the board's tools and cells, published and draft badges, warnings, errors, and the actions that delete or discard.

#### Scenario: Deleting
- **WHEN** the author looks at a row's buttons in the map list
- **THEN** the delete button is still told apart from the others by its colour

### Requirement: Usable on a phone
At phone width the themed pages SHALL NOT scroll sideways because of the theme, and an illustration MUST NOT cover or squeeze a title or control.

#### Scenario: Section on a phone
- **WHEN** the author opens a map section on a screen 375 px wide
- **THEN** every menu header shows its picture, title and controls without sideways scrolling

### Requirement: Icons of the graphic buttons
The buttons that choose, change and adjust a graphic SHALL each have an icon of what they do beside their text, and Adjust MUST stand out from the disabled and secondary buttons.

#### Scenario: Row of a graphic
- **WHEN** the author looks at a graphic with parameters
- **THEN** Change shows an exchange icon, and Adjust shows sliders on a solid night blue button

### Requirement: One spelling
The texts of the site SHALL use American spelling: "color", not "colour".

#### Scenario: Map graphics
- **WHEN** the author opens Map graphics and its settings
- **THEN** every text, tooltip and accessible name says "color"
