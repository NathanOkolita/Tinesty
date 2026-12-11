# Tinesty Go API

The API is a stateless Go 1.24 HTTP service backed by PostgreSQL through
`pgxpool`. Word Slide is its first game module. It preserves the existing
mobile HTTP contract for health checks, posted boards, replay validation,
leaderboards, friends, and board sharing.

The production image is multi-architecture and builds for amd64 and arm64,
including AWS Graviton. It runs as an unprivileged user in a small Alpine image.

## Development

The devcontainer Compose project builds and exposes the API at
`http://localhost:3001`:

```sh
docker compose -f .devcontainer/docker-compose.yml up -d --build api
curl http://localhost:3001/health
```

Run checks without installing Go on the host:

```sh
docker compose -f .devcontainer/docker-compose.yml run --rm go-tools \
  sh -c 'gofmt -w cmd internal && go test ./... && go vet ./...'
```

## Database migrations

SQL migrations are embedded in the binary and applied in filename order during
startup. `_word_shuffle_migrations` tracks Go-managed migrations. When upgrading
an existing Prisma-created database, completed `_prisma_migrations` entries are
imported so existing data is not recreated or deleted.

The server accepts the legacy Prisma `?schema=public` URL parameter and removes
it before connecting, keeping existing environment secrets compatible.

The deployment image also contains `/usr/local/bin/tinesty-migrate`, which
acquires a PostgreSQL advisory lock and applies the same embedded migrations as
a dedicated pre-API job. Local development retains startup migration by
default. Kubernetes sets `DB_AUTO_MIGRATE=false` and requires the dedicated job
to succeed first.

## Runtime configuration

- `DATABASE_URL` (required)
- `API_PORT` or `PORT` (default `3001`)
- `WEB_ORIGIN` (comma-separated browser origins)
- `AUTH_ENABLE_DEV_LOGIN` (`true` only for local development)
- `DEV_IDENTITY_SECRET` (set before exposing development login)
- `DB_MAX_CONNS` (default `20` per API process)
- `DB_MIN_IDLE_CONNS` (default `2` per API process)
- `DB_AUTO_MIGRATE` (default `true` for backward-compatible local startup;
  `false` in the Kubernetes API release)
