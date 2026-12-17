# Foundation-first roadmap (APP-206, 207, 208, 209; INF-029)
Status: planning only; no implementation or deployment authorized by this handoff.

## Active recommended order

The owner requested that this list be repeated at each planning checkpoint so
the current sequence remains visible without relying on chat history.

1. Resolve the remaining Investment Tinesty, Busted, Frustration, Word Slide,
   and Transport online rule gaps.
2. Add authoritative server adapters for the remaining games.
3. Finish native Apple/Google authentication and validate Run Down across two
   devices.
4. Complete friends, invitations, lobbies, and push notifications.
5. Implement ranking, achievements, resignation, and settlement.
6. Add monetization and finish release compliance.

## Gate 0 — source recovery and read-only audit
Inspect local project, remotes, branch, dirty status, Git history, existing docs/engines/client/backend/tests, build tools and schemas. Compare all six game specs and original December 8/9 sources. Inventory reusable functionality and conflicts. Present migration proposal, recovery path, costs, and test baseline; stop for approval. Do not presume word-shuffle GitHub contains the local project.

## Gated phases
1. Shared client foundation: native-only shell, local persistence and profiles, game registry, shared components, settings, accessibility, audio, Dickens roster, local build tooling.
2. AWS foundation: approved Boto3 read-only preview, costs, account/region verification, then separately authorized infrastructure. Stop after AWS foundation and K3s foundation gates.
3. Shared online services: Go REST, PostgreSQL, Helm, migration jobs, auth, durable outbox, notifications, friends/lobbies/matches, ranking, settlement, privacy and ops. Gate backend and ops readiness. Test recovery.
4. Word Slide improvements (preserve existing core).
5. Investment Dynasty improvements (including fictional economy).
6. Busted improvements.
7. Run Down implementation: local engine, AI, then online.
8. Frustration implementation: local engine, AI, then online; reuse hidden-hand/colored-tile components.
9. Transport Tinesty implementation from recovered full source with later overrides, local then AI then online then progression.
10. Native ads and provider-managed subscriptions. Provider integration gate; enrollment dependencies.
11. Comprehensive integration, local simulations, multiplayer acceptance gate, security, migration/recovery and performance.
12. Production architecture review and release acceptance, explicit user release authorization, manual store submissions. All six games required. No production resource creation without approval.

At every gate: status by decision ID, changed files, test results and seeds, known defects, limitations, decisions/assumptions, AWS resources/costs and rollback. Stop for approval. No remote build/test infrastructure. Do not assume current provider policies or cost estimates.
