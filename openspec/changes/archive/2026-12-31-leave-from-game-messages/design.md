# Design

## Decisions

### D1. The game offers to leave, not the editor
Hiding "Return to list" on a restart would need a new notice from the engine. The messages of engine 1.12.0 already offer to leave at the end and in the pause, so the editor's button is not needed and cannot be left behind.

### D2. "Back to full screen" stays on touch devices
On a computer, Enter in the pause goes back to full screen. A tap does not, so touch devices (`pointer: coarse`) keep the button.

### D3. By version
`alSalir` is passed only from 1.12.0. An older engine ignores it, and hiding the buttons there would leave no way out.

## Risks / Trade-offs

- [With an older engine the button still stays after a restart] → Accepted: it goes away with the release of 1.12.0.
