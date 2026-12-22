# Proposal

## Why

Graphic templates are planned (out of this change's scope) and will be large. To keep them from repeating themselves, a template needs private building blocks of its own: **inner templates**. The same need already shows when a template is promoted or published: today its helpers either become separate user templates (promotion) or are melted into the body with the engine's resolver (publication), which ties publishing to the engine and loses their structure.

## What Changes

- Every template kind (map template, user template, public template) MAY hold a list `inner_templates`. Each inner template has a name (unique within its container), a type (any of `TEMPLATE_KINDS`), a body and parameters, like a map template. An inner template MUST NOT hold inner templates.
- New reference form `{inner_template: "<name>"}` / `{inner_template: {template_name: "<name>", ...parameters}}`, usable wherever a template use goes, but only inside the container's body and its inner templates.
- Access rules:
  - an inner template may use its sibling inner templates, never its own container directly;
  - inner of a map template: also map templates, user templates and public templates;
  - inner of a user template: also user templates and public templates;
  - inner of a public template: also public templates (another version of its own container included).
- The **API flattens** inner templates when it expands a configuration: each becomes a local definition named with the new reserved prefix `__it_`, next to its container (map templates) or in the global general section (user and public templates). The engine does not change.
- **Cycle check over the whole template graph** (map, inner, user and public templates), on saving an adventure or a user template and on promoting or publishing; the error names the path. This also covers cycles between map templates, which are not checked today.
- **Promoting a map template to a user template** (**BREAKING** for the editor flow): one user template is created; the map templates it uses, and their inner templates, become its inner templates. The used map templates stay as they are; only the promoted one is removed and its uses rewritten. `/user-templates/batch` is no longer used by the editor. The templates it brings along may be of any type.
- **Publishing a user template** (**BREAKING** for the API): the server flattens it: every user template it reaches becomes an inner template of the published version, and `user_template` references become `inner_template` references. Public references stay. `POST /user-templates/:id/publish` no longer takes a `body`; a preview endpoint returns the result and the renamed inner templates. The editor's consolidation through the engine's resolver (`publish/consolidate.ts`, `scripts/check-consolidation-with-engine.mjs`) is removed.
- **Naming rule when flattening** (promotion and publication): the container's own inner templates keep their names; each template brought in keeps its name; an inner template brought in that clashes becomes `<container name>__<inner name>`; a name that still clashes gets a numeric suffix (` 2`, ` 3`, ...). References are rewritten, and a summary lists the renames before the author confirms.
- **Promoting an inner template**: an inner of a map template can become a map template (in its container's section); an inner of a user template can become a user template (only when it is a Fruit template or a Failure Strategy List). It is an independent copy: the container is unchanged. The sibling inner templates it uses come along as its own inner templates. Its name is proposed and editable; a clashing name is refused.
- **Editor**: a nested "Inner templates" list in each template of `template-library` and in the user template detail; an "Inner templates" group in the pickers, only inside the container; renaming and removing an inner template list its uses within the container; Promote buttons; the public template detail lists its inner templates' names and types, never their bodies.
- Hashes cover the body and the inner templates; a template without inner templates keeps the hash it has today.

## Capabilities

### New Capabilities
- `inner-templates`: inner template data, reference form, access rules, expansion, the naming rule for flattening, promoting an inner template, and their editing in the editor.

### Modified Capabilities
- `template-references`: reserved prefix `__it_`; the cycle check covers the whole template graph; the editor asks the server for the expansion also when there are inner templates.
- `user-templates`: user template data and hash include inner templates; converting a local template turns the local templates it uses into inner templates instead of separate user templates.
- `public-templates`: published data includes inner templates; consolidation is replaced by the server's flattening into inner templates, with a preview; the detail lists inner templates.
- `configuration-templates`: a local template holds an inner template list; renaming or removing a map template lists its uses inside inner templates too.

## Impact

- **snake-api**: `templates/` (references, expansion, cycle check, save checks, flattening for publication), `models/userTemplate.js` and `models/publicTemplate.js` (`inner_templates`), `routes/userTemplates.js` (publish without body, preview), `publicTemplateResponse.js` (inner names and types only), README.
- **snake-manager**: `models/templateLibrary.ts`, `TemplateUse` and `TEMPLATE_USE_KEYS`, `template-library`, `template-definition-editor`, `template-use-editor`, `user-template-detail`, `public-template-detail`, `publish-template`, `variables/template-conversion.ts`, `AdventureContext` (expansion), template renames and use search; `publish/consolidate.ts` and its engine check script removed; CLAUDE.md.
- **Engine**: no change. Publishing no longer depends on the engine.
- **Data**: no migration. Existing user and public templates have no inner templates and keep their hashes. An adventure whose map templates form a cycle can no longer be saved until the cycle is broken.
- **Deployment**: the API and the site must be deployed together (publish request changed).
