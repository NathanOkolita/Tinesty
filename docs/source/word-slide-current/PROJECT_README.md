# Tinesty

Tinesty is a tabletop gaming platform published by Little Oak Mountain LLC.
Word Slide is its first available game and currently supports two-minute rounds, 20-second bonuses at every
10-word milestone, move recording with 4× replay, offline practice games, and
shared competition boards with per-board leaderboards.

## Isolated development with a dev container

The recommended development environment runs the Next.js workspace, Go API,
and PostgreSQL inside containers. Only this repository is mounted from the host;
the host Docker socket, home directory, credentials, and global package folders
are not mounted.

Requirements:

- Docker Desktop (or another Docker-compatible container runtime)
- VS Code with the **Dev Containers** extension, or another
  `devcontainer.json`-compatible editor

To start:

1. Open this repository in VS Code.
2. Run **Dev Containers: Reopen in Container** from the command palette.
3. Wait for `npm ci` and the Go API container to finish starting. The API
   applies checked-in SQL migrations automatically.
4. In the container terminal, run `npm run dev` for the web client.
5. Open <http://localhost:3000>. The API is available at
   <http://localhost:3001>.

Dependencies and PostgreSQL data live in Docker volumes, so they do not write
to the host outside this repository. Stopping the dev container stops its
services but preserves those volumes. Use **Dev Containers: Rebuild Container
Without Cache** after changing the container configuration.

The Codex extension is installed in the dev container and its local state is
stored in the `codex_data` Docker volume. This gives Codex access to the mounted
workspace and preserves its container-side configuration and sessions across
container rebuilds. The first rebuild after adding the volume may require you
to sign in to Codex again. Removing the Docker volume also removes that local
Codex state.

For local development, copy `apps/web/.env.example` to `apps/web/.env.local`.
That file is ignored by Git but is part of the repository mount, so do not put
credentials in source control.

Do not add privileged mode or mount `/var/run/docker.sock` unless the project
specifically needs host Docker control; either would substantially weaken the
sandbox boundary.

## Working from the Codex IDE and desktop app

Both clients can work against the same files without copying or synchronizing
the repository:

1. In the ChatGPT desktop app, select **Codex** and add a **Local project**.
2. Choose `/Users/nokolita/development/word-shuffle` and make it the primary
   folder.
3. In VS Code, open that same repository and use **Reopen in Container**.
4. Keep builds, dependency installation, database operations, and development
   servers in the devcontainer. The desktop app may edit the shared source
   files, but host-side package installation is intentionally discouraged.

Each client can use a separate chat while sharing the current working tree.
Check `git status` before switching clients, and commit useful checkpoints. Do
not have two chats edit the same files concurrently. To continue one exact
thread in another client, first close it in the current client; a Codex thread
permits only one active writer.

The root `AGENTS.md` contains the durable repository guidance used by future
Codex chats. In the desktop app, project-specific setup scripts and actions can
be configured under the local project's environment settings; let the app
generate its `.codex` configuration rather than creating that file manually.

## Useful commands

```sh
npm run dev       # web development server
npm run lint      # web TypeScript and ESLint checks
npm run build     # web production build
go test ./...     # API checks, from apps/api in a Go 1.24 container
```

## Static web and mobile client

The game UI is a static Next.js export. A production build writes the complete
client bundle to `apps/web/out`, which is also the `webDir` consumed by
Capacitor. The Go service remains a separately deployed API.

Build the client inside the devcontainer:

```sh
NEXT_PUBLIC_API_URL=https://api.example.com npm run build -w @tinesty/web
```

For a physical iPad or Android device, `NEXT_PUBLIC_API_URL` must be an HTTPS
deployment or a LAN address the device can reach. `localhost` on the device is
the device itself, not this development computer. The API URL is compiled into
the static bundle, so rebuild after changing it.

After an iOS or Android native project has been added, rebuild and copy the web
bundle into it with:

```sh
npm run mobile:sync -w @tinesty/web
```

Authentication is intentionally not implemented in the static client yet. Its
mobile-safe API and token contract is tracked separately; see
`docs/client-architecture.md`.
