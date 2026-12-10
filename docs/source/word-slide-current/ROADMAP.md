# Tinesty / Word Slide roadmap

This document records product direction, release milestones, and durable
technical decisions. Day-to-day work should be tracked in GitHub Issues and
GitHub Projects, with pull requests linked to the issues they resolve.

## Product direction

Tinesty will ship as a web application and as installable iOS and Android apps,
with Word Slide as its first available game. The Go application in `apps/api`
is the hosted API. The client
will be made capable of running as a static bundle inside Capacitor so the
mobile apps do not depend on Next.js server rendering at runtime.

The published API is planned for Amazon EKS on Graviton worker nodes. Amazon S3
is the replay object store in every environment; local development will not run
an S3-compatible replacement. Kubernetes deployment tests will use an
ephemeral EKS environment rather than a local Kind cluster and must guard
against applying manifests to another configured Kubernetes context.

There is one local-first play experience; practice and competition modes are
retired. Games and accomplishments stay on the device unless the player
chooses to publish a completed board. Only posted, server-validated boards feed
discovery, sharing, challenges, and leaderboards.

## Working agreements

- Use one GitHub issue for each independently verifiable outcome.
- Put acceptance criteria and verification steps in every issue.
- Link pull requests to issues with `Closes #<issue>` when appropriate.
- Track immediate execution in GitHub Projects, not in this file.
- Record architecture decisions in repository documentation when they affect
  future contributors or releases.
- Do not commit secrets, signing credentials, provisioning profiles, or
  environment-specific `.env` files.

## Project board

Use a single project with these statuses:

1. Backlog
2. Ready
3. In progress
4. Blocked
5. In review
6. Done

Recommended project fields:

- Status
- Priority: Critical, High, Normal
- Area: Web, API, iOS, Android, Auth, Infrastructure
- Milestone

## Labels

### Area

- `area:web`
- `area:api`
- `area:ios`
- `area:android`
- `area:auth`
- `area:infrastructure`

### Type

- `type:feature`
- `type:bug`
- `type:technical-debt`

### Priority and state

- `priority:critical`
- `priority:high`
- `priority:normal`
- `blocked`

## Milestones

### 1. Web MVP

Outcome: the core game is usable, tested, and deployable on the web.

- Establish the initial repository baseline.
- Define and test the core game rules.
- Persist any required player or game state through the API.
- Establish production deployment and environment configuration.
- Add basic observability and error handling.

### 2. Mobile-ready frontend

Outcome: the game can run as a static client without Next.js server features at
runtime.

- Document the web, mobile, API, and authentication boundaries.
- Remove server-rendering requirements from the game route.
- Define environment-specific API base URLs.
- Define the mobile authentication and session contract.
- Add loading, offline, expired-session, and poor-network states.
- Produce a repeatable static export in `apps/web/out`.

### 3. iOS beta

Outcome: an internally distributed iOS build works against the production-like
API.

- Generate and commit the Capacitor iOS project.
- Configure bundle identifier, app capabilities, and deep links.
- Add secure credential storage and native authentication flows.
- Add icons, launch assets, and required privacy descriptions.
- Test on physical iPhone and iPad devices.
- Configure signing and distribute an internal TestFlight build.

### 4. Android beta

Outcome: an internally distributed Android build works against the
production-like API.

- Generate and commit the Capacitor Android project.
- Configure application ID, app links, and platform permissions.
- Add secure credential storage and native authentication flows.
- Add adaptive icons and launch assets.
- Test on physical phones and representative Android versions.
- Configure signing and distribute an internal Play testing build.

### 5. Store launch

Outcome: production iOS and Android releases are approved and available.

- Publish a privacy policy and support contact.
- Complete App Store privacy and Play Data safety disclosures.
- Prepare screenshots, descriptions, categories, and age ratings.
- Complete accessibility and release-candidate testing.
- Submit both apps and address review feedback.
- Document the release and rollback process.

### 6. Post-launch

Outcome: releases are observable, maintainable, and guided by player feedback.

- Monitor crashes, API failures, and store reviews.
- Establish release cadence and versioning.
- Prioritize gameplay improvements from measured behavior and feedback.
- Automate repeatable mobile builds and store delivery where practical.

## Initial issue backlog

Create these as GitHub issues and associate each with the matching milestone:

1. Establish initial git baseline
2. Document deployment and client architecture
3. Separate the game UI from server-only Next.js behavior
4. Define the mobile/API authentication contract
5. Configure and verify static export
6. Generate the Capacitor iOS project
7. Generate the Capacitor Android project
8. Configure development, staging, and production API URLs
9. Add secure mobile credential storage
10. Implement native sign-in and deep linking
11. Add mobile icons and launch assets
12. Test offline and poor-network behavior
13. Add privacy policy and store metadata
14. Configure iOS and Android signing
15. Submit internal iOS and Android beta builds
16. Replace practice/competition branching with one local-first game flow
17. Add local accomplishment reset with irreversible-action confirmation
18. Add authenticated board publishing and deterministic score validation
19. Add posted-board discovery, sharing, deep links, and challenges
20. Link Apple and Google identities to one internal player without retaining
    names or email addresses
21. Track games, total and average words, best score, and average score
    separately for Easy, Medium, Hard, Lightning, and Waterfall; exclude Kids play
22. Add all-tiles-used completion and remaining-time scoring bonuses
23. Exclude explicit terms from client and server word validation
24. Add a 5 by 5 Kids board with larger tiles, word celebrations, and hints
25. Keep global navigation accessible in Kids mode; document Guided Access/app
    pinning as optional operating-system-level protection
26. Add friend codes, accepted friend relationships, direct board sharing,
    friend-visible posted accomplishments, and a friends-only leaderboard
27. Add deterministic Waterfall mode with 72 scheduled letters, persistent
    unique-word scoring, time milestones, posting, and server replay validation

## Architecture decisions to resolve

- Whether authenticated web routes remain server-rendered while the mobile game
  uses a separate static entry point, or the entire game client becomes static.
- Which API token format and refresh strategy mobile clients use.
- Which native identity-provider SDKs are required for Apple and Google sign-in.
- Where production API, web, privacy-policy, and deep-link domains are hosted.
- Which crash reporting and product analytics services, if any, are acceptable.

## Resolved infrastructure decisions

- Use Amazon EKS with Graviton worker nodes for the published API, subject to
  load-test validation before production sizing.
- Retain PostgreSQL as the authoritative relational database and plan to use
  the Percona Operator when the EKS environment is introduced.
- Store replay payloads and database backups in Amazon S3.
- Use a real, isolated S3 development bucket rather than MinIO or another local
  S3-compatible service.
