# Proposal

## Why

"Return to list" stayed over the game after clearing an adventure and restarting it, because the engine does not tell when a game restarts. From engine 1.12.0 the game's own messages offer to leave (`alSalir`), so the editor's buttons over the board are also redundant.

## What Changes

- The player passes `alSalir` to engines from 1.12.0, in adventures, random adventures and map tests, and closes when it is called.
- With those engines the editor shows no exit button over the game, and "Back to full screen" only on touch devices.
- With an older engine nothing changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-auth`: what is offered when full screen is left.
- `adventure-list`: how to go back once an adventure ends.
- `adventure-editor`: the texts of the exit buttons are those of older engines.

## Impact

- `GamePlayerService`, `GamePlayerComponent` and the copy of the engine's types.
- Works with any engine; the new behaviour appears once 1.12.0 is deployed.
