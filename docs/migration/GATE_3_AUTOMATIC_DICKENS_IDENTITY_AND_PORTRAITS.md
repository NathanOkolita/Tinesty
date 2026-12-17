# Gate 3 automatic Dickens identity and portraits

Date: 2026-12-16

Tinesty automatically creates the first saved Dickens identity. Local game
setup never asks the player to choose a persona: seat one uses the active
profile and additional seats use other saved profiles and generated identities
without duplicate names.

Settings is the identity-management surface. It can generate another random
identity or run the optional 10-question personality match. Changes affect
future games; existing game snapshots remain stable.

Settings also exposes manual customization for every saved profile. A player
can choose an unused Dickens character, any portrait from the character's
male or female portrait group, and any curated portrait background.

Automatic identity generation uses an explicit Dickens character gender map
and the supplied portrait manifest's gender metadata. Female character names
therefore use female portraits and male character names use male portraits.
The optional personality test asks male or female before its ten personality
questions and restricts the matched name and portrait to that group.

A stored portrait and background appear beside the player name anywhere the
player is identified when that data is available. Name-derived portraits remain
the fallback for older summaries without avatar data.

The initial physical iPad review exposed a version-1-to-2 migration syntax
failure at an unnecessary conditional preference deletion. That statement was
removed: profile retirement remains intact, supported preferences remain
preserved, and the ordinary first-profile transaction replaces the legacy
active-profile pointer.

Physical iPad console acceptance then passed: schema 1 advanced to 2, one
generated Dickens profile and complete portrait identity were persisted, the
active-profile pointer was replaced, preferences loaded without recovery, and
the same profile was read on a clean relaunch. The corrected build is also
installed and running on the connected Pixel.

Verification: TypeScript compilation, lint, the 20-route production build, and
the focused 18-test personality, identity, and local-profile suite pass. The
authoritative bundle was synchronized to both native projects; Android and
signed iOS device builds, data-preserving installs, and launches pass on the
connected Pixel and iPad. Physical visual review remains.
