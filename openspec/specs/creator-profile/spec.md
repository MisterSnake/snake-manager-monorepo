# creator-profile Specification

## Purpose

Gives each publishing user a public creator name that they choose, so published templates never expose the name of their sign-in account.

## Requirements

### Requirement: Choosing a creator name
The first time a user publishes a template, the editor SHALL ask for a creator name, prefilled with a suggestion from their account name that they can change, before anything is published. Users who never publish MUST NOT be asked.

#### Scenario: First publication ever
- **WHEN** a user without a creator name publishes a template
- **THEN** the editor asks for a creator name, and the template is published under it once accepted

#### Scenario: Later publications
- **WHEN** a user who already has a creator name publishes another template
- **THEN** no creator name is asked and their name is used

### Requirement: Creator names are unique
A creator name SHALL be unique across users, ignoring case and surrounding spaces, and MUST NOT be empty. The API MUST refuse a name already taken.

#### Scenario: Name taken
- **WHEN** a user chooses "snakemaster" and another user already has "SnakeMaster"
- **THEN** the name is refused and the user is asked for another one

### Requirement: Creator names are fixed
A creator name SHALL NOT change once chosen. Every public template SHALL keep the creator name it was published with.

#### Scenario: No rename
- **WHEN** a user with a creator name looks for a way to change it
- **THEN** the editor offers none, and the API refuses a change

### Requirement: The account name is never shown
Public templates and their lists SHALL show only creator names. The name, email or id of the user's sign-in account MUST NOT be shown to other users or returned by the API to them.

#### Scenario: Public template detail
- **WHEN** a user opens another user's public template
- **THEN** the creator is shown by creator name, and the response holds no account name or email
