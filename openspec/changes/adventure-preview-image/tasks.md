# Tasks

> `[user]` tasks are done by the user; Claude gives the steps and waits for confirmation.
> Groups 1 and 2 need the result of the spike of `engine-map-preview` (its group 1); group 3 needs engine 1.11.0 finished, not released.

## 1. API: storing and reading (spec `adventure-preview-image`, design D2, D3)

- [ ] 1.1 Reader of WebP and JPEG headers (type, size, animated or not); verify with unit tests over real files of both, an animated WebP, a PNG, a cut file and one of another size
- [ ] 1.2 Collection `adventure_previews`, field `preview` and `PUT /adventures/:id/preview-image` with its own limit; verify with API tests for "Accepted files" and "Replacing another author's image", and that a save of the configuration at the same time loses nothing
- [ ] 1.3 `GET /adventures/:id/preview-image` with its cache headers; verify with API tests for "Who can see an image", with the current version and an old one
- [ ] 1.4 `preview_version` in both lists, `preview` only for the owner, and the image deleted with its adventure; verify with API tests, and that no list carries the image
- [ ] 1.5 Routes in `snake-api/README.md` and `routes/route.rest`; verify the sample requests work against the local API

## 2. API: publishing (design D4)

- [ ] 2.1 409 `preview_image_required` when a draft without an image is published; verify with API tests for the scenarios of "Image required to publish", including that nothing of the refused request is saved
- [ ] 2.2 Adapt the existing tests that publish adventures; verify `npm test` passes

## 3. Contract with the engine (spec `engine-integration`)

- [ ] 3.1 Copy the types, the schema (editor and API) and the graphics guide of 1.11.0; verify the tests that compare the copies and versions pass
- [ ] 3.2 Feature `mapPictures` (1.11) and access to `dibujarMapa` through `EngineLoaderService`; verify with specs for an older engine and for none

## 4. Editor: generating (design D5 to D8)

- [ ] 4.1 Drawing, frame of 800 x 500 and encoding with its fallback and its limit; verify with specs that simulate a browser without WebP and a file over the limit
- [ ] 4.2 Choice of map and fingerprint; verify with specs for the scenarios of "Map shown in the image" and "Notice of an outdated image", and for maps saved without an id
- [ ] 4.3 `preview-image` component in the Description panel with its four states; verify with component specs for "While the image is generated", "Accepting the image" and "The image shows what is saved"
- [ ] 4.4 Publish switch with its reason, and the 409; verify with component specs for "Image required to publish"
- [ ] 4.5 Update `CLAUDE.md`; verify the text matches the code

## 5. Lists (design D9)

- [ ] 5.1 `map-thumbnail` with the real image and its fallback, and the service that keeps them; verify with specs for "Images loaded in the lists" and for an image that fails
- [ ] 5.2 Use it in the published list and in the author's; verify with their specs
- [ ] 5.3 Update `CLAUDE.md` (`map-thumbnail` is no longer a stand-in); verify the text matches the code

## 6. Integration

- [ ] 6.1 Lint, tests and build of both projects; verify all pass
- [ ] 6.2 With the local servers and the built engine, generate, accept, publish and see the image in both lists, at about 1915 px and on a phone; verify with screenshots and a console without CSP errors
- [ ] 6.3 [user] Walk-through: a drawn map, a generated one, a change after generating, and an adventure published before
- [ ] 6.4 [user] Generate and accept an image in Safari, if a device is available; otherwise note here that it was only simulated (4.1)
