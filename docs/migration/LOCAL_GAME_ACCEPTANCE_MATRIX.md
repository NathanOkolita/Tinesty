# Local game acceptance matrix

Date: 2026-12-11

Use this matrix after engine verification and before promoting a playable preview. It complements automated engine tests; it does not replace them.

## Shared behavior

| Scenario | Investment Tinesty | Busted | Run Down | Frustration |
|---|---:|---:|---:|---:|
| Start with one human and computer seats | Required | Required | Required | Required |
| Start with multiple pass-around humans | Required | Required | Required | Required |
| Private hand hidden before human confirmation | Required | Required | Required | Required |
| Computer turn visibly progresses | Required | Required | Required | Required |
| 1× / 2× / 4× / instant AI presentation | Required | Required | Required | Required |
| Leave confirms and returns safely | Required | Required | Required | Required |
| Active save appears in Matches for current profile | Required | Required | Required | Required |
| Other profile cannot see the save | Required | Required | Required | Required |
| Resume restores exact committed state | Required | Required | Required | Required |
| Completed game disappears from active Matches | Required | Required | Required | Required |
| Corrupt save is preserved and recovery is explicit | Required | Required | Required | Required |
| Portrait phone and tablet layout | Required | Required | Required | Required |
| System Back returns one screen without reopening splash | Required | Required | Required | Required |

## Game-specific critical paths

### Investment Tinesty

- placement and unplayable exchange;
- dynasty formation/restart, split, multi-dynasty merger, shareholder allocation, and purchases;
- computer share buying and optional end-game prompt;
- majority/minority settlement, debt restriction, persisted winner capital, and final dynasty result.

### Busted

- reveal individually and reveal all;
- valid keep, hot tiles, bust, exact-target overrun, and exact win;
- 60-point entry rule and eligible/ineligible carry-over;
- dismissible computer review with kept tiles visible.

### Run Down

- private selection of three face-up reserves;
- ordinary play, mandatory pickup, 2 reset, 10 clear, four-of-a-kind clear;
- face-up and hidden reserve transition, including an illegal hidden reveal;
- all three AI difficulties and final placement settlement.

### Frustration

- every stage recipe, simultaneous initial placement, and permanent wild assignments;
- draw from stock/discard, table extension, extra meld, and going out by either legally playing or discarding the final tile;
- team stage sharing and team scoring;
- stage-9 strict-lowest-score victory and explicit empty-stock stalemate boundary.

## Word Slide cutover additions

When each Word Slide mode adopts shared sessions, add it only after the mode-specific cases in `WORD_SLIDE_SHARED_SESSION_ASSESSMENT.md` pass. In every mode, app-restored play must be permanently ineligible for posting and must not duplicate words, milestones, bonuses, accomplishments, or statistics.

Record device model/OS, build commit, profile, game rules version, and pass/fail evidence for physical acceptance. Do not wait for devices to continue engine work.
