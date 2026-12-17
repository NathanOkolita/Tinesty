# Gate 3 Transport board viewport and guide parity

Date: 2026-12-12

## Outcome

The 20×20 local Transport board now has a bounded portrait viewport with 100%
through 300% zoom, fit-to-board, scroll/drag pan, Control/Command-wheel zoom,
and direct jumps to the active player's starting village or the selected route.
The board state and coordinates do not change when the viewport changes. Smooth
focus movement respects the shared reduced-motion preference.

The bundled searchable Rules guide and in-game help now describe the current
`transport-local-27` boundary: facilities and tiers, protection/recovery, the
four enabled non-hostile card effects, local public escrow trading, both scoring
systems, endgame, computer play, and the still-disabled card effects. Stale text
claiming scoring and computer play were absent was removed.

## Verification

- Focused guide, Transport AI, and trading tests pass.
- Full repository lint and the 19-route production build pass.
- Production-export browser acceptance verifies zoom-in and fit controls plus
  the existing leave/Matches/resume path on portrait phone and tablet (2/2).

No rule version, engine state, persistence shape, dependency, native project,
device, API endpoint, AWS resource, deployment, publication, or cost changed.
