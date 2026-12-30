## MODIFIED Requirements

### Requirement: Style of the beveled blocks
Global and map sections SHALL offer the proportion of the bevel (0 to 50) and the tints of its sides. Each tint has a side and does one of three things: "Lighten or darken" by an amount (-255 to 255), "Mix with a color" or "Lighten with a color", these with an intensity (0 to 100). A tint with a colour and no `blend` MUST be shown as "Mix with a color" and saved as it was.

#### Scenario: Usual bevel
- **WHEN** the author turns on the tints
- **THEN** the list starts with left +10, top +20, right -20 and bottom -30

#### Scenario: Tint that only lightens
- **WHEN** the author changes a tint from "Mix with a color" to "Lighten with a color"
- **THEN** it keeps its colour and intensity, is saved with `blend: "screen"`, and the sample shows no side darker than the block because of it
