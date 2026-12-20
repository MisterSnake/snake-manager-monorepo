# Proposal

## Why

User templates (change `user-templates`) let an author reuse their own templates, but authors cannot share them. Publishing a frozen, versioned copy of a user template lets any user build on templates made by others, while the creator keeps control over whether new uses are allowed and moderators can pull harmful or broken content in an emergency.

## What Changes

- New MongoDB collection `public_templates`: one immutable document per published version, with `template_name` (the user template's public name), `description`, `template_type`, `template_version`, `creator_name`, `user_id`, `user_template_id`, `publication_date`, `state`, the consolidated body, and its dependency list.
- New collection `creator_profiles`: the creator name a user chooses the first time they publish. It is unique across users (case ignored), fixed once chosen, and copied into every public template they publish. The Google account name is never shown.
- **Publishing** from the user template's detail: allowed only when the user template is saved, enabled, and its hash differs from `last_published_hash`. The first publication asks for the **public name** (default: the user template's name), fixed afterwards and unique among the creator's public names. Each publication creates a new version (`last_published_version` + 1) and offers to disable the previous versions.
- **Consolidation by the editor**: before publishing, the editor replaces every `user_template` reference in the body (also nested ones) by its content, through the engine's template resolution, keeping the body's own parameters. The server only checks that no `user_template` reference is left. The published version is frozen: later edits of the user templates do not change it.
- **Public template dependencies**: references to public templates stay references. On publication the server checks every one, directly or through dependencies: a `disabled` one blocks publication and the server offers the other available versions of the same template (latest first); a `removed` or unknown one blocks it with an error.
- States: `available` (every new version), `disabled` (set and unset by the creator; new uses are refused, existing ones keep working), `removed` (moderation only, through a server script; the template is no longer served).
- New page **Public Templates** in the nav bar: lists `available` templates, filtered by creator (or "Created by Me"), type, and version (or "Latest"). The detail shows name, description, creator, publication date, version, type and the parameters with their defaults; never the body. The creator can disable and enable their own versions there.
- Adventures and user templates refer to a public template with `{ public_template: "<id>", ... }`, expanded by the server into `__pt_<id>` local templates together with the public templates it depends on.
- The template picker shows the public templates the section already uses first, plus a search (creator, name, version) with each result's description.
- Editing alerts: a disabled public template in use is reported, the section may keep using it, and the editor offers to look for an available version. A removed one marks the section invalid until it is removed or replaced; playing such an adventure fails with a message that names the template.

## Capabilities

### New Capabilities
- `public-templates`: publishing versions, consolidation, dependency checks, states and moderation, the Public Templates page and the template search in the editor.
- `creator-profile`: choosing the creator name and its rules.

### Modified Capabilities
- `template-references` (created by `user-templates`): adds `public_template` references, their expansion with their dependencies, the `removed` state in validation and alerts, and the public-template search in the picker.

## Impact

- **snake-api**: models and routes for public templates and creator profiles; publication endpoint with checks; expansion extended to public templates; moderation script `scripts/set-public-template-state.js`.
- **snake-manager**: Public Templates pages and nav bar entry; publish dialog (public name, creator name, offer to disable previous versions, alternative versions); consolidation before publishing; public templates in pickers and alerts.
- **Engine**: no change. Consolidation uses the engine's existing template resolution from the editor.
- **Order**: after `user-templates` is implemented and archived.
