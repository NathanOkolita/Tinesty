# Gate 3 signed-out empty states

Date: 2026-12-11
Status: Verified locally

## Scope

Matches and Friends now distinguish unavailable online data from a genuinely
empty signed-in account:

- Signed-out Matches shows the account-unavailable explanation and local-game
  link without rendering three misleading empty match sections.
- Signed-out Friends shows the privacy-safe sign-in explanation without a
  disabled action or a misleading empty friend list.
- The explicit development mock remains signed in and continues to render all
  match, friend, and request sections.

## Preserved behavior

No account flow, mock contract, online type, route, request, credential,
authentication behavior, or local-game behavior changed.

## Verification

- 117 TypeScript tests pass.
- Web lint passes.
- The production web build passes with all 16 routes generated.

No dependency, schema, persistence, native project, device, AWS resource,
publication, deployment, or cost changed.
