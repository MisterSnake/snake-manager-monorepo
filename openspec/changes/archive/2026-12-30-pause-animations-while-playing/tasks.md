## 1. Previews

- [x] 1.1 Add `PreviewPlayback` in `snake-manager/src/app/engine/preview-playback.ts` (design D1). Verify with its spec: pause and resume of live previews, one created while paused, `reproducir()` and `pausar()` called while paused, one with `autoReproducir: false`, `actualizar()` while paused, a destroyed one, the null of `crearPreviewPorDefecto`, and `problemas` up to date.
- [x] 1.2 Return the wrapped functions from `EngineLoaderService.loadGraphicsTools()`. Verify in its spec that every call gives the same object, that a preview created through it stops with `pause()`, and that an engine older than 1.8.0 still gives null.

## 2. Player

- [x] 2.1 Pause in `GamePlayerService.play()` before any await and resume in `close()` (design D2). Verify in its spec: paused while loading, playing and paused; resumed after the exit, the end of a map test, a failed load, an engine too old and a navigation; a second `play()` changes nothing.
- [x] 2.2 Set the class `game-open` on `<html>` with the pause and add the rule to `styles.css` (design D3). Verify in the spec that the class is set and removed, and in the browser that a loading spinner has `animation-play-state: paused` while the player is open.

## 3. Checks

- [x] 3.1 Run `npm run lint`, `npm test` and `npm run build` in `snake-manager`; all pass.
- [x] 3.2 [user] With "Map graphics" open, test a map, leave full screen, go back and exit. Verify that the game runs smoothly and that the graphics move again only after the exit.
- [x] 3.3 [user] Compare the frame rate of the same map test (browser's performance panel) with "Map graphics" open and closed. Verify that they are about the same; if not, look for the other cause.

## 4. Documentation

- [x] 4.1 Describe the pause in `CLAUDE.md` ("Playing inside the editor"), saying that previews must be created through `loadGraphicsTools()`. Verify by reading it against the code.
