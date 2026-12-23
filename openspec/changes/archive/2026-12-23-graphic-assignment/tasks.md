# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs `graphic-templates` and engine 1.8.0.

## 1. Model and expansion (spec `graphic-assignment`, design D1, D2)

- [x] 1.1 API tests for map, inner, user and public references in every role of `graphic_defaults`, in a zone and in an item's `graphic`: expansion, dependency lists, disabled and removed templates, cycles; verify they pass, fixing what they find
- [x] 1.2 `SectionGraphics`, `GraphicSlot` and `WallZone`, with `appearance` owned by the section; verify with model specs for every stored form, the short forms, and "Adventure with hand-written graphics"
- [x] 1.3 `graphic` owned by `FruitData`; verify with model specs and the round trip snapshot
- [x] 1.4 Renames, uses and conversion find graphic uses; verify with specs that renaming a graphic map template updates a default, a zone and an item

## 2. Choosing a graphic (spec `graphic-assignment`, design D3, D4)

- [x] 2.1 `graphic-slot` with preview, parameters, inherited value and clear; verify with component specs for "Parameters of a chosen graphic" and "Inherited graphic"
- [x] 2.2 Graphic options with previews in `template-use-editor` and in the public search; verify with specs for "Matching type" and that a disabled template is offered only where already used
- [x] 2.3 "Map graphics" card with Elements and Effects, in global, map and map section template editors; verify with specs for "Default graphics", "Default effects" and "Colour and a graphic"

## 3. Items (spec `graphic-assignment`)

- [x] 3.1 Graphic and effect in the item dialog and in the Fruit template body, with their parameter marks and labels; verify with specs for "Golden fruit" and "Two sizes of one graphic"
- [x] 3.2 Publication of a Fruit template with graphics; verify with an API route test for "Published with its graphic"

## 4. Wall zones (spec `graphic-assignment`, design D5, D6)

- [x] 4.1 Zone list with ranges, order and validation; verify with specs for the scenarios of "Wall zones" and "Zones replace inherited zones"
- [x] 4.2 Marking and outlining on the board, with a zone tool; verify with DOM-driven specs for "Marking a zone on the board", and that `walls.component.behavior.spec.ts` still passes
- [x] 4.3 Notice about many animated walls; verify with a spec for its scenario
- [x] 4.4 Update `CLAUDE.md` (model, slots, zones); verify the text matches the code

## 5. Integration

- [x] 5.1 Lint, tests and build of both projects; verify all pass
- [x] 5.2 [user] With both dev servers: choose every default and effect, give an item its own graphic, mark a zone, and test the map as desktop and mobile
