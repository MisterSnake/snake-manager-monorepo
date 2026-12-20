# site-navigation Specification

## Purpose

Navigation bar common to every Snake Manager page: it identifies the site as "Snake vs. Blight", leads to the home page and the editor, and shows the session state.

## Requirements

### Requirement: Common bar with the site identity
Every page SHALL show the same navigation bar, in the "Snake vs. Blight" theme (dark gradient background and the "Snake vs. Blight" brand as a logo, a same-origin image with that alternative text). The brand MUST lead to the home page. The document title SHALL be "Snake vs. Blight".

#### Scenario: Brand in the editor
- **WHEN** a user opens an editor page (`/Adventures`)
- **THEN** they see the same bar as on the home page, with the "Snake vs. Blight" brand

#### Scenario: Back home from the brand
- **WHEN** the user presses the brand
- **THEN** they navigate to the home page

#### Scenario: Tab title
- **WHEN** the site is open in the browser
- **THEN** the tab shows "Snake vs. Blight"

### Requirement: Links with the active tab
The bar SHALL offer the "Home" and "Editor" links (the latter goes to `/Adventures`), and MUST highlight the link of the section the user is in.

#### Scenario: Active section
- **WHEN** the user is on `/Adventures` or a page inside the editor
- **THEN** "Editor" is highlighted and "Home" is not

### Requirement: User and session actions
When signed in, the bar SHALL show a chip with the user's avatar and name, and a "Log out" button. Without a session it SHALL show "Sign in with Google" and MUST NOT show the chip. If the user has no avatar, the chip MUST show a generic icon instead.

#### Scenario: With a session
- **WHEN** a signed-in user opens any page
- **THEN** they see their avatar and name and the "Log out" button

#### Scenario: Without an avatar
- **WHEN** the user's profile has no picture
- **THEN** the chip shows a user icon and the name

#### Scenario: Without a session
- **WHEN** a user without a session opens the home page
- **THEN** the bar shows "Sign in with Google" and no user chip

### Requirement: Responsive bar
On narrow screens the bar SHALL fold the links and session actions behind a menu button, keeping the brand visible.

#### Scenario: Phone
- **WHEN** the page opens on a screen narrower than 768 px
- **THEN** the brand and the menu button are visible, and pressing it reveals the links and session actions
