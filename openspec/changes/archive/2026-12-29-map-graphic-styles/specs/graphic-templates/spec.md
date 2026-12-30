# Spec Delta

## ADDED Requirements

### Requirement: Styles in the preview
Inside an adventure, a preview SHALL draw a graphic with the styles in effect for the map and device being edited, unsaved ones of the section included. Outside one, it MUST draw it without styles.

#### Scenario: Coloured light
- **WHEN** a map sets a green light for the spheres and the author previews a graphic with spheres there
- **THEN** its spheres fade to green, and in My Templates the same graphic fades as usual

### Requirement: New shapes in templates
Graphic templates that use the beveled block or the new keys of a sphere SHALL be accepted when created, published and used.

#### Scenario: Wall of blocks
- **WHEN** a wall graphic with a `beveled_block` whose colour is a parameter is created
- **THEN** it is accepted, and its preview offers that colour
