# Spec Delta

## ADDED Requirements

### Requirement: Preview of a public graphic
The detail of a public graphic template, and its row in the list, SHALL show its preview, and the detail SHALL let the user try its parameters. The editor MUST NOT show its JSON.

#### Scenario: Trying before using
- **WHEN** a user opens another creator's public wall graphic and changes its colour parameter
- **THEN** the preview shows the new colour and nothing is saved

### Requirement: Access to a public graphic
The API SHALL give the content needed to draw a public graphic template only for graphic types, to its creator in any state, and to other signed-in users while it is available or used in one of their adventures. Every other public template response MUST still hold no body.

#### Scenario: Public Fruit template
- **WHEN** the content of a public Fruit template is asked for
- **THEN** the API refuses it

#### Scenario: Disabled graphic not in use
- **WHEN** a user asks for a disabled graphic of another creator that none of their adventures uses
- **THEN** the API answers as if it did not exist
