# Spec Delta

## ADDED Requirements

### Requirement: Engine without effect settings
With an engine older than 1.14.0, or none, the editor SHALL keep loading, editing and saving the settings of the game's effects, and MUST say once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the site has engine 1.13.0 and the author opens an adventure whose crash with a wall has settings
- **THEN** one warning about those settings appears, and they are saved unchanged

#### Scenario: Adventure without them
- **WHEN** the site has engine 1.13.0 and the author opens an adventure whose effects have no settings
- **THEN** no warning about effects appears
