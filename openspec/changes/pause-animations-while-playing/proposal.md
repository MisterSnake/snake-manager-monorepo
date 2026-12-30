## Why

While a game is played from the editor, the graphic previews of the page underneath keep being animated, although the game covers them. With "Map graphics" open there are many, and they compete with the game for every frame: a map test then runs very slowly.

## What Changes

- Every animation of the editor stops from the click that starts a game (a published, random or own adventure, or a map test) and goes on only once the player closes, however it closes.
- They stay stopped while the game is paused outside full screen, because the player still covers the page.
- A preview created meanwhile is drawn but does not move until the player closes.
- Previews go on from where they were; those that are still on purpose (the board's pictures) stay still.
- The endless CSS animations of the page (loading spinners) stop too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `engine-integration`: adds the requirement that the editor's animations stop while a game is on screen.

## Impact

- Only the site (`snake-manager`): the engine loader, the game player service, a new small service and one global CSS rule. No component that shows a preview changes.
- No change to the engine (`pausar()`, `reproducir()` and `autoReproducir` exist since 1.8.0), the API or saved data. No deployment order.
