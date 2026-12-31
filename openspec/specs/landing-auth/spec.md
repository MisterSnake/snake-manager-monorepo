# landing-auth Specification

## Purpose

The single, authenticated entry point of the Snake system: from the Snake Manager home page the user plays (a random adventure or a published one) without leaving the application, or goes to the editor.

## Requirements

### Requirement: Home requires authentication
The home page (`/` and `/Home`) SHALL offer only the action of signing in with Google when the user is not authenticated, and MUST NOT show the play or editor options. Without a session, the page SHALL show the themed header ("Snake vs. Blight" logo and tagline) and a single prominent "Sign in with Google" button.

#### Scenario: User without a session
- **WHEN** a user without a session opens `/`
- **THEN** they see the logo, the tagline and a "Sign in with Google" button, and neither option cards nor list

#### Scenario: Signing in
- **WHEN** the user presses "Sign in with Google" and completes the login
- **THEN** they return to the home page authenticated

### Requirement: Options and list when signed in
When signed in, the home page SHALL show two feature cards, "Play Random Adventure" (with the "PLAY" button) and "Go to Editor" (with the "OPEN EDITOR" button), and below them the paginated "Published Adventures" list, each adventure with its "PLAY" button. The texts of the home page and the list SHALL be in English.

#### Scenario: Play a random adventure
- **WHEN** an authenticated user presses "PLAY" on the "Play Random Adventure" card
- **THEN** with that single click the game opens over the Snake Manager in full screen with a random adventure

#### Scenario: Play one from the list
- **WHEN** an authenticated user presses "PLAY" on an adventure in the list
- **THEN** with that single click the game opens in full screen with that adventure

#### Scenario: Go to the editor
- **WHEN** an authenticated user presses "OPEN EDITOR"
- **THEN** the editor's list of their own adventures is shown

#### Scenario: List states
- **WHEN** the list is loading, fails or has no adventures
- **THEN** it shows respectively "Loading…", "Couldn't load the list." with "Retry", or "No published adventures yet."

### Requirement: Leaving a game
When full screen is left during a game, the editor SHALL pause the game. From engine 1.12.0 the game's own messages offer to leave, and leaving there MUST close the player; the editor SHALL then show no exit button, and "Back to full screen" only on touch devices, because on a computer Enter goes back to it. With an older engine the editor SHALL offer "Back to full screen" and "Exit to list". On exit or route change it MUST destroy the game.

#### Scenario: Accidental escape
- **WHEN** the user presses Esc during a game
- **THEN** the game is paused and they can return to full screen without losing it

#### Scenario: Browser back
- **WHEN** the user goes back during a game
- **THEN** the game is destroyed and the keyboard works normally again

#### Scenario: Leaving from the pause
- **WHEN** the user presses Esc in the pause of a game of engine 1.12.0
- **THEN** the player closes and the page it was started from is shown

#### Scenario: Buttons on a computer
- **WHEN** full screen is left on a computer during a game of engine 1.12.0
- **THEN** only the game's pause message is shown, without buttons of the editor over the board

#### Scenario: Buttons on a touch device
- **WHEN** full screen is left on a touch device during a game of engine 1.12.0
- **THEN** the editor offers only "Back to full screen"

#### Scenario: Older engine
- **WHEN** full screen is left during a game of an engine older than 1.12.0
- **THEN** the editor offers "Back to full screen" and "Exit to list"

### Requirement: Expired or closed session
The editor MUST NOT keep showing itself as authenticated with a session that no longer has tokens: it SHALL close the local session, return to the home page and warn the user.

#### Scenario: Going back after signing out
- **WHEN** the session was closed on another page of the same origin and the user goes back to the editor
- **THEN** they see the signed-out home page, not an error

### Requirement: Themed home page
The home page SHALL use the "Snake vs. Blight" theme: a light green-to-lilac gradient background with decorations (apples, sparkles and "blight" creatures), the "Snake vs. Blight" logo with the tagline "Play Snake adventures, or design your own maps in the editor." and chunky game-style buttons. The background MUST be made without image files.

#### Scenario: Accessible decorations
- **WHEN** a screen reader goes through the home page
- **THEN** it announces the title, tagline, cards and buttons, but not the decorations or illustrations

#### Scenario: Images only for final art
- **WHEN** the home page loads
- **THEN** the only images downloaded are the logo, the card illustrations, the apple and the "blight" creature, and the generic list thumbnails, all from the same origin, plus avatars; none for the background, sparkles or blocks

### Requirement: Home page images
The logo, the feature card illustrations and the apple and "blight" creature decorations MAY be images served from the same origin (`src/assets/`, in WebP and at a size that matches how they are shown). The logo MUST have "Snake vs. Blight" as alternative text. Purely decorative illustrations and decorations MUST be hidden from screen readers.

#### Scenario: Logo alternative text
- **WHEN** a screen reader reaches the logo
- **THEN** it announces "Snake vs. Blight"

### Requirement: Published list cards
Each published adventure SHALL be shown in a card with a map thumbnail, the name, the description (or "No description" if it has none) and the "PLAY" button. While the system cannot draw the real map, the thumbnail SHALL be one of several generic board images (from the same origin), taking turns, and the card frame SHALL alternate between green and lilac from one card to the next.

#### Scenario: Adventure without a description
- **WHEN** a published adventure has no description
- **THEN** its card shows "No description"

#### Scenario: Generic thumbnail
- **WHEN** the list is shown
- **THEN** each card has a generic board thumbnail and its frame alternates between green and lilac

### Requirement: Responsive home page layout
The two feature cards SHALL sit side by side on medium or larger screens and stacked on narrow ones. The list SHALL use 1, 2 or 4 columns depending on the width. On narrow screens the background decorations MUST be hidden. In portrait on a touch screen the rotate notice ("Rotate your device to landscape to play.") SHALL still be shown and the play buttons MUST be hidden.

#### Scenario: Desktop
- **WHEN** the home page opens on a screen of 1200 px or more with a session
- **THEN** the two feature cards are side by side and the list has 4 columns

#### Scenario: Phone in portrait
- **WHEN** the page opens on a phone in portrait with a session
- **THEN** the cards are stacked in one column, the rotate notice is visible and there are no "PLAY" buttons
