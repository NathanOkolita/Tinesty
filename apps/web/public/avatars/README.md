# Tinesty avatar artwork

These sprite atlases are original artwork generated for Tinesty. They do not incorporate a
third-party game property, logo, character, photograph, or downloaded art
asset.

## Dickens player portraits

`tinesty-player-avatars-v1.png` is the approved 5 by 6 transparent portrait
atlas. Cells are read left to right, top to bottom and match
`src/data/player-avatar-manifest.json`. Names are selected independently from
`src/data/dickens-character-catalog.json`; 228 names are available to people
and 12 existing opponent names are reserved for AI. A curated solid color is
rendered behind each portrait at runtime. Portraits may repeat.

## Retired player animals

`tinesty-player-animals-v1.png` is retained only for historical provenance and
must not be used for new human profiles or seats. It is a 6 by 4 atlas. Cells are read left to right,
top to bottom and match `PLAYER_ANIMAL_NAMES`:

1. Badger, Bear, Bison, Bobcat, Coyote, Deer
2. Eagle, Falcon, Fox, Hawk, Lynx, Moose
3. Otter, Owl, Panther, Rabbit, Raccoon, Raven
4. Seal, Tiger, Turtle, Wolf, unused, unused

Generation brief: create one coherent sprite atlas of friendly, original,
front-facing animal portraits in colorful hand-painted gouache style; use an
exact 6 by 4 equal-cell grid, one centered head-and-shoulders portrait per cell,
simple contrasting backgrounds, consistent scale and lighting, no text, no
logos, no borders, and leave the final two cells as patterned blanks.

## Computer opponents

`tinesty-ai-opponents-v1.png` is a 4 by 3 atlas. Cells are read left to right,
top to bottom and match `AI_OPPONENTS`:

1. Herbert Pocket, Betsey Trotwood, Inspector Bucket, Ralph Nickleby
2. Esther Summerson, Samuel Pickwick, Wilkins Micawber, Sam Weller
3. Estella, Agnes Wickfield, Thomas Gradgrind, Arthur Clennam

Generation brief: create twelve distinct, original Victorian-era board-game
opponent portraits in a coherent colorful gouache style; use an exact 4 by 3
equal-cell grid, one centered head-and-shoulders portrait per cell, varied age,
presentation, clothing, expression, and color palette appropriate to each
listed personality; no text, logos, frames, or references to an existing
illustration.

## Rendering contract

`src/components/PlayerAvatar.tsx` crops these atlases with CSS background
positioning. Reordering either source roster requires regenerating the atlas or
updating the corresponding index mapping. Keep every cell square and preserve
the grid dimensions when replacing an atlas.
