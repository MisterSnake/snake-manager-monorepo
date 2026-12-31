# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Groups 1 and 2 need the result of the spike of `engine-map-preview` (its group 1); group 3 needs engine 1.11.0 finished, not released.

## 1. API: storing and reading (spec `adventure-preview-image`, design D2, D3)

- [x] 1.1 Reader of WebP and JPEG headers (type, size, animated or not); verify with unit tests over real files of both, an animated WebP, a PNG, a cut file and one of another size
- [x] 1.2 Collection `adventure_previews`, field `preview` and `PUT /adventures/:id/preview-image` with its own limit; verify with API tests for "Accepted files" and "Replacing another author's image", and that a save of the configuration at the same time loses nothing
- [x] 1.3 `GET /adventures/:id/preview-image` with its cache headers; verify with API tests for "Who can see an image", with the current version and an old one
- [x] 1.4 `preview_version` in both lists, `preview` only for the owner, and the image deleted with its adventure; verify with API tests, and that no list carries the image
- [x] 1.5 Routes in `snake-api/README.md` and `routes/route.rest`; verify the sample requests work against the local API

## 2. API: publishing (design D4)

- [x] 2.1 409 `preview_image_required` when a draft without an image is published; verify with API tests for the scenarios of "Image required to publish", including that nothing of the refused request is saved
- [x] 2.2 Adapt the existing tests that publish adventures; verify `npm test` passes

## 3. Contract with the engine (spec `engine-integration`)

- [x] 3.1 Copy the types, the schema (editor and API) and the graphics guide of 1.11.0; verify the tests that compare the copies and versions pass
- [x] 3.2 Feature `mapPictures` (1.11) and access to `dibujarMapa` through `EngineLoaderService`; verify with specs for an older engine and for none

## 4. Editor: generating (design D5 to D8)

- [x] 4.1 Drawing, frame of 800 x 500 and encoding with its fallback and its limit; verify with specs that simulate a browser without WebP and a file over the limit
- [x] 4.2 Choice of map and fingerprint; verify with specs for the scenarios of "Map shown in the image" and "Notice of an outdated image", and for maps saved without an id
- [x] 4.3 `preview-image` component in the Description panel with its four states; verify with component specs for "While the image is generated", "Accepting the image" and "The image shows what is saved"
- [x] 4.4 Publish switch with its reason, and the 409; verify with component specs for "Image required to publish"
- [x] 4.5 Update `CLAUDE.md`; verify the text matches the code

## 5. Lists (design D9)

- [x] 5.1 `map-thumbnail` with the real image and its fallback, and the service that keeps them; verify with specs for "Images loaded in the lists" and for an image that fails
- [x] 5.2 Use it in the published list and in the author's; verify with their specs
- [x] 5.3 Update `CLAUDE.md` (`map-thumbnail` is no longer a stand-in); verify the text matches the code

## 7. Several images (design D2, D3, D4, D5, D9, D10)

> Asked for by the user on 2026-12-30, after groups 1 to 5 were done for a single image. It changes what they did; nothing had been released.

- [x] 7.1 API: one document per image, the list `previews` and the five routes; verify with API tests for "Several images", "Who can see an image" and "Accepted files", with requests at the same time at the limit, for the last image of a published adventure, and with a save of the configuration
- [x] 7.2 API: `preview_versions` in both lists, the publishing rule, `README.md` and `route.rest`; verify with API tests and the sample requests
- [x] 7.3 Panel: strip, add, generate again, cover and delete; verify with component specs for "Several images" and the ones of group 4
- [x] 7.4 `adventure-images`; verify with specs for "Images of an adventure at their size"
- [x] 7.5 The author's details and the dialog of the published list; verify with their specs, and that only covers are asked for before a click
- [x] 7.6 Update `CLAUDE.md`; verify the text matches the code
- [x] 7.7 Repeat 6.1 and 6.2 with several images; verify the image measures 800 x 500 at about 1915 px

## 8. Area of the map (design D11)

> Asked for by the user on 2026-12-30: whole maps look poor when reduced. It must work on phones too.

- [x] 8.1 Drawing at a larger size and the framing as pure functions (place, limits, move, zoom at a point, start); verify with specs for "Edge of the map", "Large map" and "Small map"
- [x] 8.2 `picture-framing`: canvas, slider, "Whole map", mouse, fingers and keyboard; verify with component specs for each way
- [x] 8.3 Panel: the proposal is framed and encoded when accepted; verify with component specs for "Part of a map" and "Another version of the same map", and that the map is drawn once
- [x] 8.4 Update `CLAUDE.md`; verify the text matches the code
- [x] 8.5 Repeat 6.1 and 6.2; verify with real touches on a simulated phone, that the stored image is what was on screen, and the time that drawing takes

## 9. Look of the Description panel (design D12)

> Asked for by the user on 2026-12-31.

- [x] 9.1 Two sections of tiles in the style of the editor, the chosen image always large; verify with the component specs, and with screenshots without images, with a proposal and with several, at about 1915 px and on a phone
- [x] 9.2 Update `CLAUDE.md`; verify the text matches the code

## 6. Integration

- [x] 6.1 Lint, tests and build of both projects; verify all pass
- [x] 6.2 With the local servers and the built engine, generate, accept, publish and see the image in both lists, at about 1915 px and on a phone; verify with screenshots and a console without CSP errors
- [ ] 6.3 [user] Walk-through: several images, an area of a map (also on a phone), a drawn map, a generated one, a change after generating, and an adventure published before
- [ ] 6.4 [user] Generate, frame with the fingers and accept an image in Safari, if a device is available; otherwise note here that it was only simulated (4.1)
