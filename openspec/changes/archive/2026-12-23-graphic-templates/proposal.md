# Proposal

## Why

The engine draws configurable graphics, but the editor only keeps them as raw keys. Authors need graphics they can reuse, preview, adjust with parameters and share. Templates already give all that for items and strategies. This change makes graphics a kind of template; assigning them and generating them with a language model are the next changes (`graphic-assignment`, `ai-graphic-generation`).

## What Changes

- Six graphic template types: snake head, snake body, item, enemy, wall and effect. They exist as map templates, user templates and public templates.
- A graphic template is self-contained: it uses only its own inner templates.
- Its parameters carry a label, a type (number or colour) and a range, so the editor shows a fitting control.
- A preview drawn by the engine, where the author tries parameters and, for what moves, the direction, state and action. Inside a map it uses the values of that map and game; in My Templates it uses sample values.
- **A graphic template cannot be edited, and its JSON is never shown.** The author sees its preview, description and parameters. Name, description and enabled state can change.
- Graphic map templates can be converted into user templates, and graphic user templates can be published.
- The API checks a graphic's structure and size when it is created or published.
- A script adds sample graphic templates to an account, because until `ai-graphic-generation` the editor has no way to create one.

## Capabilities

### New Capabilities
- `graphic-templates`: the graphic types, what a graphic template holds, its preview and parameters, and what the author can see and change.

### Modified Capabilities
- `user-templates`: graphic types; a graphic body cannot be edited; conversion of graphic map templates.
- `public-templates`: preview of a public graphic template.
- `inner-templates`: graphic templates show no inner template list; promotion of inner graphic templates.
- `engine-integration`: the engine functions for previews, checks and initial variables, and engines without them.

## Impact

- **snake-api**: `models/userTemplate.js`, `models/publicTemplate.js`, `routes/userTemplates.js`, `routes/publicTemplates.js`, a graphics check with a copy of the engine's schema (new dependency: Ajv), a sample script, README.
- **snake-manager**: engine copies (`.d.ts`, schema) and loader, `models/templateLibrary.ts`, `template-library`, `template-definition-editor`, `user-template-detail`, `my-templates`, `public-template-detail`, `publish-template`, `variables/template-conversion.ts`, new preview and parameter components, CLAUDE.md.
- **Engine**: needs 1.8.0 (`engine-graphic-previews` in the game's repository).
- **Data**: no migration.
- **Deployment**: engine, then API, then site.
