# Proposal

## Why

Engine 1.14.0 lets the game's own effects (a crash with a wall, with each enemy, and eating an item) have settings: how long they last, how far they spread, their colours and so on. The editor has no place to set them: an effect can only be the game's as it is, or a graphic template made from scratch.

## What Changes

- The places of effects offer "Game's default" beside the templates, as those of the elements already do, and **Adjust** opens its settings with a preview. The places are the four of the "Effects" group, the "Effect when eaten" of an item and of a Fruit template, and the "Crash effect" of a wall zone.
- Every effect has: duration, reach, size, rays, rotation, movement, when it starts to fade, and transparency.
- The crash with a wall also has the colours of its stars (1 to 12, taken in turn), their outline and their points. The crashes with enemies and eating also have a colour, the light colours and the softness.
- Each setting is off until the author turns it on, shows the value the game uses, and starts at it.
- Two new kinds of control in the settings of a graphic: a choice (movement) and a list of colours (stars). The sliders accept steps smaller than 1, for the reach.
- The preview of an adjusted effect keeps its size on the page however far the effect reaches.
- Settings of the effects of a Fruit or section template can be parameters.
- With a game older than 1.14.0 the settings are kept and saved, and one warning says that it does not use them.
- An adventure whose effects have no settings is saved exactly as before.

Out of scope: settings for the effects of graphic templates, which have their own parameters; generating these settings with AI; and any change to the engine.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `graphic-assignment`: the effects also offer the game's own graphic, with its settings.
- `engine-integration`: what happens with a game that does not know these settings.

## Impact

- `snake-manager`: the model of the default graphics and of the places, `graphic-slot`, `default-graphic`, `default-graphic-settings`, `setting-row`, a new list of colours, `item-graphics`, `wall-zones`, the names of a template's fields, and the engine features.
- Copies of the engine's published contract, from 1.11.0 to 1.14.0: the types and the schema in `snake-manager`, and the schema and the graphics guide in `snake-api`. No route or stored data changes.
- `CLAUDE.md`.
- Needs engine 1.14.0 (change `default-effect-settings` of `snake-game`), not released yet: deploy the engine first, then the API, then the site.
