# Spec Delta

## MODIFIED Requirements

### Requirement: Publication status in the list
Each saved adventure in the editor's adventure list SHALL show whether it is published or a draft, from its `ready` flag as stored on the server.

#### Scenario: Published and draft adventures
- **WHEN** the list shows an adventure with `ready: true` and another with `ready: false`
- **THEN** the first shows a "Published" badge and the second a "Draft" badge

#### Scenario: Publishing from the preview
- **WHEN** the author publishes a draft from the preview in the adventure editor (its Description panel) and goes back to the list
- **THEN** that adventure's badge is "Published"

## ADDED Requirements

### Requirement: Details of an adventure in the list
Selecting an adventure in the list SHALL show its details right below it, only to read: its whole description and its creation date. Selecting it again MUST close them; the row's buttons neither open nor close them. The list MUST NOT offer changing the name, the description or whether it is published; the adventure editor does.

#### Scenario: Details of an adventure
- **WHEN** the author clicks an adventure of the list
- **THEN** its description and creation date open right below it, with no field to edit them

#### Scenario: Closing the details
- **WHEN** the author clicks again the adventure whose details are open
- **THEN** its details close
