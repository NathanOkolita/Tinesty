# ADR 0001: Use Go for the public API

## Status

Accepted on 2026-09-08.

## Context

Word Slide is early in development and is expected to move from a small
local deployment to Amazon EKS on Graviton nodes. The API is predominantly
network and PostgreSQL I/O, but predictable memory use, efficient concurrency,
small containers, and straightforward horizontal scaling are long-term goals.

The original API used NestJS, Express, and Prisma. Changing it after public
launch would require operating two runtimes or coordinating a user-facing API
migration.

## Decision

The public API is implemented in Go 1.24 using the standard `net/http` router
and `pgxpool` for PostgreSQL. API pods are stateless. SQL migrations and the
score-validation dictionary are embedded in the compiled binary.

The existing route paths, JSON shapes, PostgreSQL schema, development identity
derivation, and replay validation rules remain compatible with the mobile
client and existing local data.

## Consequences

- The API builds as a small, unprivileged, multi-architecture container.
- One process can use multiple cores without Node worker processes.
- Server and web dependencies are managed independently with `go.mod` and npm.
- SQL is explicit and must be covered by endpoint and migration tests.
- The mobile HTTP contract remains the boundary, so clients do not depend on
  Go implementation details.
