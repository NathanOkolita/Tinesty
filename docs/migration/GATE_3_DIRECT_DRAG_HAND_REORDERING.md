# Gate 3 direct drag hand reordering

Date: 2026-12-16

Run Down and Frustration private hands use direct pointer/touch drag-and-drop
arrangement. The short-lived one-position arrow buttons are removed. A dragged
tile and its destination are visibly highlighted, and wrapped multi-row hands
choose the nearest tile as the insertion point.

The drag interaction has a movement threshold so an ordinary tap still selects
or groups a tile. Reordering remains presentation-only: it does not mutate tile
identity, authoritative game state, legality, randomness, saved events, or turn
history. Alt+Arrow remains as a nonvisual keyboard-accessibility fallback.

Verification: all 47 focused Run Down, Frustration, and tile-order tests pass,
as do TypeScript compilation, lint, the 20-route production build, guarded
native sync, Android/iOS builds, data-preserving installs, and launches on the
connected Pixel and iPad. Physical touch-drag acceptance remains.
