## Context

The engine animates all the previews with one shared loop, which stops only when nothing moves or the browser tab is hidden. The player is an overlay over the page, so the tab stays visible and the loop goes on during a game.

Previews are created in three places: `GraphicPreviewComponent`, `DefaultGraphicComponent` and `board-images.ts` (still pictures, with `autoReproducir: false`, destroyed at once). All get the functions from `EngineLoaderService.loadGraphicsTools()`. `GamePlayerService` is the only one that starts and closes a game.

The cause was found by reading the code; the frame rate has not been measured yet (see the tasks).

## Goals / Non-Goals

**Goals:**
- No preview is drawn again by the animation loop while the player is open.
- Previews added in the future are covered without doing anything.

**Non-Goals:**
- Making previews cheaper while no game is open.
- Stopping work that is not an animation: the generation of graphics is still asked for every 3 seconds, so its result is not delayed.
- Changing the engine.

## Decisions

### D1. A root service owns the pause; the loader registers every preview in it

`PreviewPlayback` (`app/engine/preview-playback.ts`) has `pause()`, `resume()` and a function that wraps the engine's graphics functions. `loadGraphicsTools()` returns the wrapped ones, the same object on every call. The wrapper:
- keeps the live handles, and whether each one wants to move (`autoReproducir !== false`, then the last `reproducir()` or `pausar()`);
- while paused, creates previews with `autoReproducir: false` and only remembers a call to `reproducir()`;
- on `resume()`, calls `reproducir()` only on those that want to move;
- forgets a handle on `destruir()`;
- forwards `problemas` as a getter, because it changes with `actualizar()`, and forwards the null of `crearPreviewPorDefecto`.

`actualizar()` needs nothing: the engine keeps a paused preview paused. While paused, a new `autoReproducir` in its options is remembered and not sent.

The service is apart from the loader so that `GamePlayerService` depends on it directly, and the specs that replace the loader keep working. The handles stay out of signals.

Alternatives:
- *Each component watches the player's state*: direct, but a future preview could forget it.
- *The engine stops previews while a game is mounted*: needs an engine release, contradicts its contract (previews may run during a game) and does not cover the loading.
- *Destroying the previews and creating them again*: loses their moment and costs a new drawing of each.

### D2. Paused from the click to the close

`GamePlayerService.play()` pauses when it leaves `closed`, before any await, so loading is faster too. `close()` resumes, after destroying the game. Every ending goes through `close()`: the exit button, the end of a map test, an error, an engine too old and a navigation. A `play()` that returns at once, because a game is already open, changes nothing.

### D3. CSS animations stop with a class on the document's root

The same `pause()` and `resume()` set and remove the class `game-open` on `<html>`. One rule in `styles.css` sets `animation-play-state: paused` on what is inside `app-root` except the player, with its pseudo-elements. The player and the engine's own elements are left out. The toasts are outside `app-root` and are not affected.

## Risks / Trade-offs

- [Something else also slows the game with the section open] → Compare the frame rate with "Map graphics" open and closed; if they still differ, look for the other cause before closing the change.
- [A preview stays stopped after a game] → `close()` is the only exit, and specs cover each way of ending.
- [The wrapper hides a function a future engine adds to the handle] → The return type is the engine's `ManejadorPreview`, so the compiler reports a missing member when the types are updated.

## Migration Plan

Deploy the site alone. To go back, deploy the previous version.
