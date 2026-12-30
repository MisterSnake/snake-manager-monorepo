# Spec Delta

## ADDED Requirements

### Requirement: Engine without colour formulas
With an engine older than 1.10.0, or none, the editor SHALL keep loading, editing and saving colour formulas, and MUST say once that the game installed does not use them.

#### Scenario: Older engine
- **WHEN** the site has engine 1.9.0 and the author opens an adventure with a colour formula
- **THEN** one warning appears and the formula is saved unchanged
