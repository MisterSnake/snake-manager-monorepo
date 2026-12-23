# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Needs engine 1.8.0 (`engine-graphic-previews`, game repository).

## 1. API: graphic types (spec `graphic-templates`, `user-templates` delta, design D1 to D5)

- [ ] 1.1 The six types in `TEMPLATE_TYPES`, and `parameter_info` in both models; verify with route tests that each type can be created, listed and filtered
- [ ] 1.2 Schema copy and `templates/graphics.js` (size, self-contained, partial structure with Ajv, parameter information); verify with unit tests for the scenarios of "Self-contained graphics", "Structure check" and "Parameter information", and with a test that the API's and the editor's schema copies are equal
- [ ] 1.3 Refuse body changes of graphic types; verify with route tests for "Changing the name" and "Changing the body through the API"
- [ ] 1.4 Publication keeps `parameter_info` and runs the check; verify with a route test for "Publishing an enemy" on the stored version
- [ ] 1.5 `GET /public-templates/:id/graphic`; verify with route tests for the scenarios of "Access to a public graphic", and that the list and detail still hold no body
- [ ] 1.6 `scripts/add-sample-graphic-templates.js <sub> [--dry-run]`, one template per type; verify by running it on the local database and reading them through the API
- [ ] 1.7 Update `snake-api/README.md` and `routes/route.rest`; verify the sample requests work

## 2. Editor: engine 1.8.0 (spec `engine-integration` delta)

- [ ] 2.1 Copy the `.d.ts` and the schema, and add the feature `graphics` (1.8) to the loader; verify with loader specs for "Older engine" and with `npm run build`
- [ ] 2.2 Support in `SchemaValidator` for every keyword the graphic definitions use; verify with specs over a valid and an invalid graphic of each type

## 3. Editor: preview (spec `graphic-templates`, design D2, D6)

- [ ] 3.1 Resolve a self-contained template without the API; verify with a spec where a parameter passes through an inner template
- [ ] 3.2 Component `graphic-preview` with the situation selectors; verify with specs, over a stub engine, for "Preview", "Situation in the preview" and "Leaving a page with previews"
- [ ] 3.3 Component `graphic-parameters`; verify with specs for "Colour parameter", "Number with a range" and "Another colour"
- [ ] 3.4 Variables from `AdventureContext`; verify with specs for the scenarios of "Variables in the preview"

## 4. Editor: libraries (spec `graphic-templates`, deltas of `user-templates`, `inner-templates` and `public-templates`, design D7, D8)

- [ ] 4.1 `GRAPHIC_KINDS`, labels, and `_editor.description` and `_editor.parameters` loaded and saved; verify with model specs, including the round trip of an adventure with graphics
- [ ] 4.2 Read-only view in `template-definition-editor`, for map and inner templates; verify with component specs for "Opening a graphic in the library" and "Graphic inside a Fruit template"
- [ ] 4.3 Conversion and promotion of graphic types; verify with specs for "Converting a snake head" and the promotion scenarios
- [ ] 4.4 My Templates and the user template detail; verify with specs for "Listed with its type" and "Detail of a graphic"
- [ ] 4.5 Publication dialog, public list and public detail with previews; verify with specs for "Trying before using" and that a row creates its preview only while visible
- [ ] 4.6 Update `CLAUDE.md`; verify the text matches the code

## 5. Integration

- [ ] 5.1 Lint, tests and build of both projects; verify all pass
- [ ] 5.2 [user] With the sample templates and both dev servers: open each type in My Templates, try parameters, convert one from a map, publish one and open it from another account
