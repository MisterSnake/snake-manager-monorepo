# Design

## Context

See proposal.md (Why) and the specs. What matters for the approach:

- `NUMBER_FIELDS` (`section-parameters.component.ts`) already describes optional whole numbers with a switch ("Not defined") and a slider, with their scopes, for global and map sections.
- `SectionParameters` holds the shared keys; `AdventureGlobalParameters` and `MapParameters` add their own. A newly modelled key must be in the owned list.
- A modelled number is read with `num()`, so a text or an unexpected object reads as missing and is lost on save. Template uses avoid it through `templatedKeys`.
- `checkConfiguration` validates every map, resolved by the engine for both devices, after each load and save, and never blocks.
- `Action` accepts exactly one operation key with a number; anything else becomes a `RawAction`, saved unchanged.

## Goals / Non-Goals

**Goals:** extend the existing table of fields instead of writing a control per setting; no edit to actions the author did not touch; lose nothing that the new engine accepts.

**Non-Goals:** an editor for variables and calculations; previewing a generated map or its colours; changing the existing sliders.

## Decisions

### D1. Settings described in the table of fields
`NumberField` gets `group` (`generation` for the new ones), `control` (`slider` or `number`) and `unit` (`%`). `NumberField.read` and `write` point to one record, `SectionParameters.generation: Partial<Record<GenerationKey, number>>`, instead of 16 properties. The section editor shows the group in two cards: "Map generation", with four parts (difficulty, starting amounts, estimated difficulty and appearance), and "Map graphics", with the base colour and the colour variation. Graphics are apart because they change how a map looks, not how it is built, and more of them are expected.

Limits live in the table, and a spec compares them with the copy of the engine's schema, so a new engine release cannot leave them apart without a failing test. Reading them from the engine at runtime was rejected: the editor must work without the engine.

### D2. Suggested values
The difficulty level stays with the main fields, and the two global indexes are optional settings of their own. The 2500 and 600 ends of the index sliders are limits of the control, not of the game, so a larger saved value stretches them. The difficulty notice follows what is on, not what was edited, so it is still there after saving and reloading. It looks only at its own section.

Those of the proposal. For the ones without a suggested value there: 1000 for the map's index; for the base index and the increase per level, what the game uses at the difficulty in effect (`(difficulty - 1) * 1000` and `300 + 100 * (difficulty - 1)`, with difficulty 1 when none is set); 55 for the colour variation, and `#969696` for the base colour. They only matter when the author turns the setting on.

### D3. Colour
A native `<input type="color">` in a small `base-color` component that converts between `#rrggbb` and `{red, green, blue}`. Other keys of the object are kept. A template use in `base_color` stays read-only, like in any other modelled key.

### D4. Appearance check: blocks the section editor, reported by the configuration check
`blockedAppearance` takes the last saved configuration, puts in it the values being edited and looks at every map and device. The section editor uses it as a validator of its form, so the Save button is not offered. A schema cannot express the rule, because the values come from several sections. Values set by templates are only known to the engine: `checkConfiguration` reports those after a load or save, without blocking.

### D5. Kept values
New guard `isEngineExpression(value)` in `utils.ts`: a text `{{name}}`, an object whose `add` or `multiply` is a list, or an object with `minus`. A second guard, `isKeptValue`, is true for it or for a template use, and replaces `isTemplateUse` where the models decide what to keep raw in numeric fields (`templatedKeys`, snake size, item position, quantities, dimensions, limits, repetitions, strategies). The places that ask whether something is based on a template keep using `isTemplateUse`. The badge says "set by a calculation" instead of "set by a template".

Conditions already keep nodes they cannot read as raw JSON; a range whose bound is an expression must also be kept.

### D6. Action operations
`ActionOperation` takes the new names as its values, and `Action` remembers the previous key it was loaded with. It is dropped when the operation or the number changes, and `getSnakeParams` writes the previous key while it is there. The variable registry reads both forms as numbers. Converting everything on load was rejected: saving an adventure without edits must not change it.

## Risks / Trade-offs

- [The site is deployed before the engine release] → an older engine ignores the settings and the new operation names. The order is in the tasks, and the deployment takes the game's latest release.
- [Many controls in one section] → its own block, closed at first, that shows how many settings are on.
- [A value kept as an expression can no longer be edited] → a "Clear" button returns the field to "Not defined". This is a step until `editor-engine-variables` makes them editable.
- [The schema uses keywords the editor's validator does not know] → a task lists the keywords of the new schema and covers the missing ones.
