# Spec Delta

## ADDED Requirements

### Requirement: Engine without styles
With an engine older than 1.9.0, or none, the editor SHALL keep loading, editing and saving the background and the styles, and MUST say once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the site has engine 1.8.0 and the author opens an adventure with a separate background
- **THEN** one warning appears and the background is saved unchanged
