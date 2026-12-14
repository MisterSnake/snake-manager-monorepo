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
- **Missing:** the regression test from the plan (set an enemy direction, `saveForm(false)`, assert the model is unchanged; also the case of a `null` erratic list with a non-null normal list).

---

## Pending

Ranked roughly by value.

### Security and backend (`snake-api/routes/campaigns.js`)
1. **`GET /campaigns?own=true` trusts an unverified token** (`jwtDecode` only decodes). Anyone can forge a JWT with another user's `sub` and list that user's campaigns, including unpublished ones. Fix: make the JWT check optional rather than skipping it, and read `req.auth.sub`.
2. **A malformed `Authorization` header returns 500** and leaks the error text. With `own=true` and no header, it silently falls back to the public list.
3. **`GET /campaigns/:id` has no auth and no `ready` check.** Drafts are readable by anyone with the id, and the response exposes `userId` (the Auth0 `sub`). Fix: hide drafts and `userId` unless the caller is the owner.
4. **An invalid ObjectId returns 500** (Mongoose `CastError`). Return 400 or 404 (`mongoose.isValidObjectId`).
5. **`configuration` is schemaless and unvalidated.** Type-check `name` and `ready`, and cap the `configuration` size.
6. **Operational issues:** open `cors()`, no helmet, no rate limiting, token and document logging via `util.inspect` (lines ~45, 71, 90-91, 106-107), no central error handler, `'Forbiden'` typo.

### Frontend bugs
9. **Fruit handling on resize** (`walls.component.ts` `changeGridSizeFruits` and `cropRangeCoordinates`). This is a **revised analysis**, not what the first review said:
   - The `<=` bound on points should be `<`. A fruit exactly on the new edge passes, and `chargeFruits` then indexes past the matrix and throws a `TypeError`.
   - The missing `else` before `if(fruit.entireIRange)` does **not** double-push point fruits (the crop branch is a no-op for them).
   - Fruits with a point on one axis and a range on the other (for example `iPoint` plus `jRange`) are **silently dropped** on every resize.
   - Fruits that are free on I but have a `jRange` are pushed uncropped. By my reading, `markFruitProbableRangeRow` can then loop forever, because `currentJ` wraps by modulo and never equals an out-of-range `finalJ`. **This is unreproduced.** Test it by shrinking the width below that range's end.
   - Proposed fix: one function that handles each axis independently (point outside the new size drops the fruit; a range is clamped to `dim-1`, or the fruit is dropped if the range starts outside; free is left alone), plus a regression test for each case.
11. `changeGridSizeSnake` dereferences `tempSnakeList` without a guard (`walls.component.ts` ~:416). It can be `undefined` on a first resize path.
12. `campaign-list.cancelCreateCampaign(campaign)` ignores its argument and filters by `this.selectedCampaign.id`, which can be `null` or a different row.
13. `map-list.changeMapOrder` computes `toIndex` before removing the dragged item, so dragging downward lands one slot off. The cached `_sortedMaps` is also not reset when the `globalCampaign` input changes.
14. The `globalCampaign` getter in `EditCampaignComponent` has side effects: it lazily builds the model and overwrites `generalGlobalConfiguration` with the tab's empty `CampaignGlobalParameters`. Verify whether this discards the loaded general config. It was not investigated further. The 8a change moved the reset around it but did not change the getter.
15. `ValidatorsService.isInteger` is weak (`parseFloat == parseInt` accepts strings such as `"1e"` or `"3 "`), and it is typed with `UntypedFormControl`.
20. The mobile tab description in `edit-campaign.component.ts` says "Desktop configuration only will be applied...". It is a copy-paste error.

### Code quality and maintenance
16. `walls.component.ts` is a roughly 1,300-line component with four editing modes, duplicated range helpers (`changeRange` and `changeEditionArrayRange`) and magic numbers (`2`, `-1`). It should be split into per-mode services.
17. Leftover `console.log` calls in `walls.component.ts` (~:205, ~:574) and in the API.
18. Legacy Angular patterns:
    - `NgIf`/`NgFor`/`NgSwitch` instead of `@if`/`@for`
    - `UntypedForm*` instead of typed forms
    - constructor injection instead of `inject()`
    - `strict: false`
    - many ESLint rules downgraded to `warn`
    - typo'd names: `getCapaigns`, `dimesions.ts`, `eSelectButon.ts`, `aceptCreateCampaign`, `avalaibleEnemyDirection`, `simultaneusFruit`, `susink`
19. Tests are placeholders: the specs only check that each component is created, the API has no tests, and CI (`azure-pipelines.yml`) does not run the frontend tests or lint.

---

## Suggested order for the next session
1. **Phase 1, correctness and security:** API items 1-6, then frontend items 9, 11, 12, 13 and 20.
2. **Add the missing tests:** the item 10 regression test, plus tests for items 9 and 13 as they are fixed.
3. **Investigate item 14** before changing anything.
4. **Phase 2, maintainability:** items 16-19, with CI changes last.

## Verification checklist for whoever picks this up
- **API:** use `snake-api/routes/route.rest`. A forged-token `own=true` should return 401, a bad id 400, and a non-owner `GET /:id` on a draft 404.
- **Frontend:** `npm run lint`, `npm test` and `npm run build` in `snake-manager`. In the browser, exercise the already-resolved items:
  - Set Network to "Offline", then try create, delete, edit-description and save. Each should show a toast, and the UI should stay where it was.
  - Open a map with an enemy, change its direction, press Cancel, and check it reverts.
  - Edit then save, and confirm exactly one PATCH is sent.
