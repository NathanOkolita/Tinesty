# Client architecture

## Decision

Tinesty ships one static client bundle for the browser, iOS, and Android, with
Word Slide as its first game. Next.js renders the application to
`apps/web/out`; Capacitor packages that same directory in each native shell.
Game routes must not depend on Next.js API
routes, server sessions, request cookies, redirects, or runtime environment
variables.

The Go application in `apps/api` is the network boundary for health checks,
accounts, persistence, and multiplayer features. The client obtains its
public API origin from `NEXT_PUBLIC_API_URL` at build time. Server credentials,
OAuth secrets, database URLs, and signing keys must never use a `NEXT_PUBLIC_`
name or be bundled into the client.

## Authentication boundary

The previous NextAuth flow depended on a Next.js server and cookie session, so
it could not run from a Capacitor static bundle. It has been removed from the
game route. Authentication should return as a Go API contract designed for
native and browser clients, including secure token storage, refresh/revocation,
and provider redirect or deep-link handling. Until that contract is complete,
the game runs locally without an account.

Apple and Google are the authentication authorities; Word Slide never
accepts or stores a password. Both sign-in choices should be available on both
mobile platforms so one player can return from an Apple or Android device. The
API verifies the provider identity token and retains only an internal player
ID plus a keyed digest of the provider and stable subject. It must not persist
provider tokens, email addresses, names, profile photos, or other unused
claims.

One player may have multiple explicitly linked provider identities. A second
identity can be attached only while the player is already authenticated or by
approving a short-lived one-time device-link request from an authenticated
device. The API must never infer that Apple and Google identities belong to
the same person by comparing email or profile data.

## Friends and sharing

Players have a random, non-PII friend code. Adding a friend creates a pending
request that the recipient must accept; either player may later remove the
relationship. Friend codes are not derived from aliases, provider identifiers,
email addresses, or device identifiers.

Only posted games contribute to the accomplishments visible to friends. The
friends view reports verified posted-game count, best and average score, and
total and average words while excluding Kids games. A friends leaderboard is
limited to the current player and accepted friends. A posted board may be sent
directly to an accepted friend and appears in that player's shared-board inbox.
Local, unposted play remains private.

## Runtime behavior

- Core play and word validation run in the client and do not require a network.
- API availability is informational; an unreachable API does not block play.
- A physical device must be able to reach the configured API origin.
- Changes to `NEXT_PUBLIC_API_URL` require rebuilding and syncing the bundle.
- Native iOS and Android projects consume `apps/web/out` through the Capacitor
  configuration in `apps/web/capacitor.config.ts`.

## Local play and posted boards

Word Slide has one play experience rather than practice and competition
modes. Games and accomplishments remain local by default and do not require an
account or network connection. A player signs in when they choose to publish a
completed game, share or challenge another player, or use account-backed
community features.

Publishing creates an immutable posted board containing the initial layout,
rules and dictionary versions, difficulty, the publisher's replay, and its
validation result. Shared links, board codes, discovery, challenges, and
leaderboards refer only to posted boards. Public scores must be derived by the
API through deterministic replay validation rather than trusted client totals.

Accomplishments remain device-local and are not silently synchronized. The
settings UI may reset them only after an explicit destructive confirmation
that reset cannot be undone or restored. Resetting local accomplishments does
not remove posted boards or leaderboard records; those require a separate
online deletion action.

Accomplishments are partitioned by challenge mode (Easy, Medium, Hard,
Lightning, and Waterfall) and
include games played, total and average words found, best score, and average
score. Kids games are deliberately excluded from local accomplishments.

## Scoring and Kids mode

Every non-empty tile is considered used only when it belongs to a complete,
valid horizontal or vertical word. A board completed with every tile used
receives 5,000 points plus 500 points for each whole second remaining. The
client and API replay validator apply the same calculation. Explicit terms are
excluded from the shared common-word policy and therefore never highlight or
score.

Kids mode uses a 5 by 5 board with 12 letters and 13 empty spaces. Six letters
are vowels, exactly two are E, and the other four vowels are selected from A,
I, O, and U. The smaller grid renders larger tiles, celebrates every newly
formed word, and shows the words that can be made from the initial letter
inventory. Kids games are autoplay, do not score, do not record accomplishments,
and are not posted. The shared top navigation remains available while playing.

## Waterfall mode

Waterfall uses the standard 11 by 7 board and a two-minute base timer. A game
preselects 72 letters as 24 batches of three, including three distinct starting
columns per batch. The first batch appears immediately and subsequent batches
arrive every five seconds: existing rows shift down, the bottom row expires,
and the new letters occupy the top row. Each distinct dictionary word is scored
only once for the entire round, even after its tiles fall off the board. Every
ten distinct words adds 20 seconds.

Posted Waterfall challenges store the complete immutable drop schedule and the
player move log. The API reconstructs drops and moves chronologically, derives
the unique-word set, score, milestones, and available time, and consumes the
same one-use first-attempt reservation used by other posted games. No periodic
gameplay requests are sent to the API.

## Replay object storage

Posted-board replay payloads will be stored in Amazon S3 in development,
testing, staging, and production. The project will not maintain a MinIO or
other S3-compatible local deployment. PostgreSQL remains the system of record
for replay metadata, ownership, validation status, checksums, scores, and the
S3 object key; it does not retain the complete move payload after migration.

Unit tests must mock the application's object-storage interface rather than the
AWS SDK itself. Integration and physical-device tests use a dedicated,
non-public development bucket so they exercise actual S3 signing, permissions,
checksums, uploads, and downloads. Development objects should expire after
seven days, incomplete multipart uploads after one day, and versioning should
remain disabled unless a test explicitly requires it.

Mobile clients upload replay objects through short-lived presigned URLs. AWS
credentials and bucket permissions belong only to the API or its runtime IAM
role and must never be embedded in the web or Capacitor bundle. Local API
development should use temporary AWS credentials obtained through the approved
developer identity flow; credentials must not be committed or copied into a
repository-managed environment file.

Production will use EKS Pod Identity for API and validation-worker access to
S3. Each environment uses a separate bucket and narrowly scoped IAM policy.

Developer credentials live outside the repository at
`~/.config/word-shuffle/aws-s3.env`; start from
`config/aws-s3.env.example` and restrict the resulting file to the current
user. Kubernetes integration tests will use an ephemeral EKS environment when
needed rather than Kind on the local workstation. No helper may apply resources
to an unrelated configured Kubernetes context.
