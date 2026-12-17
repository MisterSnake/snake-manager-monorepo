# Snake Manager code review: status report

Written for a fresh Claude Code session. Read this first, then continue with the pending items.

- Branch: `features/improve-snake-code` (nothing from this review has been committed)
- Review date: 2026-12-13/14
- Scope read: the API (`snake-api/app.js`, `routes/campaigns.js`, `models/campaign.js`) and a sample of the frontend (`edit-campaign`, `campaign-list`, `campaign-preview`, `map-list`, `map-editor`, `walls`, `edit-map-parameters`, the services, the models). **Not every component was read.**
- Verification so far: `tsc --noEmit -p tsconfig.app.json` is clean, and the specs for `edit-campaign` and the three `campaign-*` components pass. Those specs only check that each component is created. **No new tests were written, and nothing was verified in a browser.**
- **Rename (2026-12-14):** "campaign" is now "adventure" everywhere (API routes `/adventures`, model `Adventure`, Mongo collection `adventures`, and the editor's files, classes and service). Names below still use the old wording, so read `campaign` as `adventure` (`edit-campaign` is `edit-adventure`, `GlobalCampaign` is `GlobalAdventure`, and so on).
- **Item 3 is resolved too** (`GET /adventures/:id` now requires a token, hides drafts and `userId` from non-owners). Google sign-in is required for the editor and the game selector; see `CLAUDE.md`.
- **Items 1 and 2 are resolved** by the endpoint split: `GET /adventures/mine` requires a verified token (401 otherwise), `GET /adventures` is public, paginated and `ready`-only, and a central error handler returns JSON. See `CLAUDE.md`.
- **Signals/OnPush migration (2026-12-14):** 22 of 24 components use signals with `OnPush`. `WallsComponent` and `FruitListComponent` keep `Default` change detection (inputs are signals). Unit tests still only check creation, plus two new ones for the adventure list. Nothing was verified in a browser.
- **Zoneless (2026-12-14):** `zone.js` was removed and `provideZonelessChangeDetection()` added. `WallsComponent` and `FruitListComponent` are the risk: they rely on template events or `markForCheck()` to refresh. Also unchecked: ngx-toastr 20 (peers Angular 21), ngx-bootstrap modal/accordion/dropdown without zones.
- **Re-check (2026-12-16):** items 1-3 (see the notes above) and 9-15 and 20 (see Resolved) are resolved or closed. Item 18 is partly done; see its breakdown under Pending.
- Line numbers below were taken before the edits, so they may have shifted in the files that were changed.

---

## Resolved

### 7. `mapQuantities` was dead code: removed
- It was never passed by either caller of `updateCampaign`, and the API ignores it. It was a leftover from an earlier design. Per-map enemy quantities live inside `configuration`.
- Removed the parameter and its branch from `snake-manager/src/app/services/campaign.service.ts`.
- Removed the "including `mapQuantities`..." clause from the PATCH note in `CLAUDE.md`.

### 8a. Duplicate `updateJson` listeners in `EditCampaignComponent`: fixed
- File: `snake-manager/src/app/components/edit-campaign/edit-campaign.component.ts`.
- The listener is now registered once in `ngOnInit`, outside the `paramMap` subscription.
- `mergeMap` became `switchMap`.
- Each load now resets `_globalCampaign` and the tabs (new private `resetTabs()`, which mutates in place because `tabsArray` holds references to the same objects). This also fixes stale data when switching from campaign A to B in place.
- `generateAndSaveJson` returns early if no campaign is loaded.
- Note: this was **latent** in the current UI. No link navigates Edit/A to Edit/B directly, so the bug only appears with in-place navigation.

### 8b. Silent save failures: fixed, and extended to the other API calls
- `edit-campaign`: a failed PATCH or load shows a toast. `saveComplete` is deliberately not emitted on failure.
- `campaign-list.component.ts`:
  - `aceptCreateCampaign`: on failure, `isNew` goes back to `true` so the user can retry or cancel.
  - `confirmDeleteCampaign`: on failure, the campaign stays in the list.
  - `ngOnInit` and `editCampaignParameters` show an error toast on failure. `maximumId` is initialised to `1` up front.
- `campaign-preview.component.ts` `changeDescription`: name, description and ready are applied to the campaign object only after the server accepts them. On failure the edits stay in the form and Save stays enabled.
- `ToastrService` is injected in `campaign-list` and `campaign-preview`. Messages are hard-coded English strings.
- `map-list` makes no API calls, so it needed no change.

### 10. The walls editor mutated the model's enemy objects before Save: fixed (narrower than first reported)
- The first review overstated this. Walls (deep copy), snake and fruit arrays were already copied by the model. The real bug was `EnemyData` objects shared with the model, so changing an enemy's direction or type and then pressing Cancel did not revert it.
- Added `EnemyData.clone()` and `FruitData.clone()` (the fruit clone keeps the same `id`).
- `walls.component.ts` `chargeParameters` now clones enemies, fruits and snake coordinates on load, and uses `?.enemyList ?? []` so it no longer throws when only one of the normal/erratic lists is set.
- `walls.component.ts` `saveForm` clones them again before handing them back to the model.
- **Skipped on purpose:** plan step 4 (move or remove the early `removeSnake()` call in `chargeParameters`). It is harmless.
- Regression tests added on 2026-12-16 in `walls.component.spec.ts`: Cancel reverts an enemy edit without touching the model, and a `null` erratic list with a non-null normal list loads.

### 12. `cancelCreateAdventure` ignored its argument: fixed
- It now filters by the adventure it is passed.

### 14. Saving dropped `general_configurations.general`: fixed (2026-12-16)
- Confirmed as a data-loss bug. `buildGlobalAdventure` replaced the loaded general config with the general tab's new, empty `AdventureGlobalParameters`. An empty object serializes to nothing, so every save (for example a map edit) PATCHed the adventure without it.
- Fix: the tabs are now seeded from the loaded model (general, desktop and mobile), instead of the model being overwritten by empty tabs. This also prevents `setSelectedTab` from wiping the desktop and mobile config once the tabs UI comes back.
- Regression specs in `edit-adventure.component.spec.ts`: the first fails without the fix; the second checks that an adventure without general config still saves without that key.

### 9. Fruit handling on resize: fixed (2026-12-16)
- All three problems were reproduced by failing specs before the fix: a point fruit on the new edge crashed (`TypeError`), point-plus-range fruits were dropped, and a free-I fruit whose `jRange` ended past the new width hung the page in an **endless loop** (confirmed).
- New `FruitData.croppedTo(dimX, dimY)` handles each axis on its own: a point outside drops the fruit, a range is clamped to the last cell (or becomes a point when that leaves one cell, and the fruit is dropped if the range starts outside), and a free axis stays free. It keeps the fruit's id. `changeGridSizeFruits` now just maps the list through it, and `cropRangeCoordinates` was removed.
- Specs in `walls.component.spec.ts` cover each case, plus growing back without edits restoring the original range.

### 11. Resizing a map without a snake crashed: fixed (2026-12-16)
- Worse than first reported: resizing **any** map that has walls but no snake threw `Cannot read properties of null (reading 'some')`, because `tempSnakeList` stayed `null`.
- `changeGridSizeSnake` now treats a missing list as empty, and `chargeParameters` resets `tempSnakeList` when the map has no snake. Without that reset, a resize brought back the previous map's snake (also covered by a spec).
- Also fixed: **Remove snake** did not count as an edit (`markAsTouched()` only), so a resize rebuilt the board from the snake loaded before the removal, and the next save wrote the removed snake back. `clickButtonRemoveSnake` now calls `markAsEdited()`, which also marks the form touched. A spec covers it.
- Follow-up fixed on 2026-12-16, worse than the note suspected: `chargeParameters` reset neither `enemyList`/`tempEnemyList` nor `fruitList`/`tempFruitList` when the map had no enemies or fruits, and it also runs on **Cancel**. So enemies and fruits added and then cancelled on such a map stayed in memory, and the next Save wrote them to the adventure (a resize or a map switch brought them back as well). It now resets the four lists in those branches, and resets any enemy edit in progress (`tempEnemy`, `selectedEnemy`, stage back to placing) on every load. Four specs in `walls.component.spec.ts` (Cancel then Save, Cancel state, Cancel then resize, map switch) failed before the fix.

### 13. Map reordering: closed, not a bug (2026-12-16)
- "Dragging downward lands one slot off" was a misreading. `changeMapOrder` takes the target's index, removes the dragged map and inserts it there, so the dragged map always takes the target's slot (like `moveItemInArray`): A onto C in A,B,C,D gives B,C,A,D, and D onto B gives A,D,B,C.
- The `_sortedMaps` cache no longer exists. `maps` is a `linkedSignal` on the `globalAdventure` input, so it resets when the adventure changes.
- Specs in `map-list.component.spec.ts` lock in both directions, Save/Cancel, and the reset.
- Possible UX follow-up, not a bug: the drop placeholder in `map-list-element.component.html` is commented out and `evt.index` is ignored, so the user cannot see where a map will land.

### 15. `ValidatorsService.isInteger`: fixed (2026-12-16)
- Partly overstated: `"1e"` was already rejected. The real gaps were strings with spaces (`"3 "`, `" 3"` passed) and the loose typing (`UntypedFormControl`, no return type).
- Rewritten with `AbstractControl` and `ValidationErrors | null`: numbers must satisfy `Number.isInteger`, strings must be digits with an optional sign, and empty values pass (left to `Validators.required`). It still uses no `this`, because `getReactiveFormValidators` passes it unbound.
- Low impact in practice: every input that uses it is `type="number"`, so the value is a number or `null`.
- Table-driven spec in `validators-service.spec.ts`. The padded-string cases failed before the fix.

### 16. `walls.component.ts` split: done (2026-12-16)
- The 1,302-line component is now about 220 lines of coordination (load, save, Cancel, resize, routing the pointer to the selected tool). Each mode is a plain class in `components/walls/tools/` (`WallsTool`, `SnakeTool`, `EnemyTool`, `FruitTool`, 110 to 390 lines each) on a shared `BoardState` (`board/board-state.ts`). `BoardGridComponent` (`board-grid/`) draws the table, and the board CSS moved there unchanged.
- The magic numbers are now the `eCell` and `eMark` enums, plus `eWallTool`, `eSnakeStage`, `eEnemyStage` and `eFruitMode`. The duplicated range helpers became one `rectangle()`, and the four `markSnakePositionTo*` loops became one `walkFromTail()`. The template's `track row` / `track cell` (duplicate keys, because cells are numbers) are now `track $index`.
- Safety net first: `walls.component.behavior.spec.ts` (27 specs) drives the editor through the DOM only (cells, buttons, dropdown outputs, the save/resize events) and checks the rendered board and the saved model. 24 passed on the old component before the refactor, and the 3 that failed are the bugs below. Plain-class specs are in `board/board-state.spec.ts`. `walls.component.spec.ts` was updated to the new field names.
- Bugs found and fixed along the way, each with a spec that failed on the old component:
  - The snake's trash button called `removeSnake()`, not `clickButtonRemoveSnake()`, so the item 11 fix was never wired into the UI. Removing a loaded snake did not touch the form (no Save button), and a resize brought the snake back.
  - Cancel on a new map (no walls yet) kept the edits: `chargeParameters` never reset the "edited since resize" flag, so Cancel rebuilt the board from the edits it should discard.
  - Removing a selected enemy uncounted its direction twice. The count went to -1, so another enemy facing the same cell lost its marker.
- Small behavior changes: loading (and Cancel) now also clears a half-drawn wall range, and the snake no longer reads the walls tool's range corner when the pointer leaves a cell.
- Still not checked in a browser.

### 17. Leftover `console.log`: frontend part done (2026-12-16)
- The two calls in `walls.component.ts` went with the refactor. The API's logging is still item 6.

### 21. `strictNullChecks` and `strict: true`: done (2026-12-16)
`tsconfig.json` has `"strict": true` (with Angular `strictTemplates`), and `no-explicit-any` is an `error`, with 0 lint warnings. The work took six commits and used no blanket `!`:
- **Models:** values that are really optional are `T | null`, and nulls that never happened were removed. `Coordinates` and `EnemyData` fields are required. `EnemyData.fromConfiguration` returns `EnemyData | null` and replaces the buggy `IsOk`. The `Quantity` NaN check now tests `value2` instead of `value1`.
- **Components:** every input a parent always binds is now `input.required`, the modals use `viewChild.required`, lazy getters use `??=`, and the templates narrow with `@if (x; as v)` or `?.`. The board tools return early when they have no pending or selected state.
- **JSON boundary:** `chargeConfiguration(configurationObject: unknown)` reads through `isRecord`, `asRecord`, `num`, `str` and `bool` in `src/app/utils.ts`. The `getSnakeParams()` builders use `JsonObject`. Only the keys the editor knows are typed, so the adventure JSON stays open-ended for Hipersnake. HTTP responses are typed as `AdventureDto`. The event bus has one payload type per event (`EmitEventPayloads`).
- **Guarded by** `models/globalAdventure.spec.ts`, a load-then-save snapshot recorded before the change.
- **Small behavior changes, all on malformed JSON:**
  - A `null` where an object was expected now reads as an empty object instead of throwing on load. Examples: the whole configuration, a `fruit_list` entry, a snake `tail` segment, or a quantity's `_editor`.
  - An empty `walls` array no longer throws.
  - A non-number wall cell reads as 0, and the grid is copied instead of shared with the loaded JSON.
  - An `/edit` route without an id makes no request, where it used to request `/adventures/null`.

### 20. Mobile tab description: fixed (2026-12-16)
- The mobile tab in `edit-adventure.component.ts` now says "Mobile configuration…" instead of "Desktop configuration…". The text only shows once the commented-out global-parameters tabs are turned back on.

---

## Pending

Ranked roughly by value.

### Security and backend (`snake-api/routes/campaigns.js`)
4. **An invalid ObjectId returns 500** (Mongoose `CastError`). Return 400 or 404 (`mongoose.isValidObjectId`).
5. **`configuration` is schemaless and unvalidated.** Type-check `name` and `ready`, and cap the `configuration` size.
6. **Operational issues:** open `cors()`, no helmet, no rate limiting, token and document logging via `util.inspect` (now `routes/adventures.js` ~:172-208), `'Forbiden'` typo. (The central error handler is done.)

### Code quality and maintenance
18. Legacy Angular patterns. **Done** on 2026-12-16 (null checks: item 21, resolved):
    - ✅ `NgIf`/`NgFor`/`NgSwitch` replaced by `@if`/`@for`: no `*ngIf`, `*ngFor`, `ngSwitch`, `ngClass` or `ngStyle` left.
    - ✅ Constructor injection replaced by `inject()`. The only constructors with parameters left are in plain model classes (`Coordinates`, `GlobalMap` and others), which are not DI.
    - ✅ Typed forms (2026-12-16): no `UntypedForm*` left. The "parent passes an empty group, child adds its controls" pattern is kept. Each child exports the shape of the controls it adds, with optional keys (`RangeControls`, `EnemyQuantitiesControls`, `OnDieControls`, `BoardControls`), and `edit-map-parameters` composes them in `MapParameterControls`, so `addControl`/`removeControl` names are checked at compile time. `walls`, `fruit-list` and `number-validation-messages` only need `AbstractControl`. The builder is `NonNullableFormBuilder`. `range-details` now starts empty inputs at `null` instead of `''` and no longer `parseInt`s (the inputs are `type="number"`). The `| null` in the types only starts to be enforced with `strict: true`.
    - ✅ `tsconfig.json` (2026-12-16): `useDefineForClassFields: false` removed (native class fields; no class uses `extends`, field decorators, or field initializers that read constructor parameter properties). Every strict flag except `strictNullChecks` and `strictPropertyInitialization` is on (`noImplicitAny`, `strictFunctionTypes`, `strictBindCallApply`, `noImplicitThis`, `useUnknownInCatchVariables`, `alwaysStrict`), plus Angular `strictTemplates`. `strict` itself stays `false` until item 21. The one `strictFunctionTypes` error was the untyped `Subject` in `EventBusService`.
    - ✅ ESLint (2026-12-16): only `no-explicit-any` is still `warn` (56, mostly the JSON boundary, see item 21); every other rule is back to the recommended `error`, including `prefer-inject` and `prefer-standalone`. Lint gives 0 errors. Unused imports, empty constructors and dead methods (`fruit-list.cancelSort`/`saveSort`, `edit-map-parameters.activateDefineFruitRequired`, `fruit.service.setFruitList`, `fruit-list-element.getPrint`) were removed. `WallsComponent`, `BoardGridComponent` and `FruitListComponent` keep `ChangeDetectionStrategy.Default` on purpose with an inline `eslint-disable-next-line` and reason.
    - ✅ Typo'd names fixed on 2026-12-16: `simultaneousFruit*`, `availableEnemyDirection`, `synchronizeEnemyCount`, `acceptCreateAdventure*`, `acceptName`, and the files `enums/eSelectButton.ts` and `models/dimensions.ts` (renamed with `git mv`). The JSON key `simultaneus_fruits` was then renamed to `simultaneous_fruits` in both the editor and the game (`snake-game`, changelog 19J), **with no backward compatibility**: adventures stored with the old key lose that setting (the game uses its default, and the editor drops it on save) unless they are migrated. The game's `gruntdist/` and `build/` bundles still need to be regenerated before deploying.
19. Tests are placeholders: the specs only check that each component is created, the API has no tests, and there is no CI for the frontend tests or lint yet (the old Azure pipeline was removed).
22. **The editor drops configuration keys it does not model.** `getSnakeParams()` only writes the keys the editor knows, so a Hipersnake-only setting added to an adventure's JSON outside the Manager is lost the next time that adventure is saved in the Manager. A possible fix: keep the unknown keys read in `chargeConfiguration` at each level and merge them back in `getSnakeParams`.

---

## Suggested order for the next session
1. **Phase 1, correctness and security:** API items 4-6.
2. **Phase 2, maintainability:** items 18-19, with CI changes last.

## Verification checklist for whoever picks this up
- **API:** use `snake-api/routes/route.rest`. A forged-token `own=true` should return 401, a bad id 400, and a non-owner `GET /:id` on a draft 404.
- **Frontend:** `npm run lint`, `npm test` and `npm run build` in `snake-manager`. In the browser, exercise the already-resolved items:
  - Set Network to "Offline", then try create, delete, edit-description and save. Each should show a toast, and the UI should stay where it was.
  - Open a map with an enemy, change its direction, press Cancel, and check it reverts.
  - Edit then save, and confirm exactly one PATCH is sent.
