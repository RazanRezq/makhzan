# Local development and verification

Use the [first-checkout sequence](../../README.md#run-locally) for a new database.
The commands below run from the repository root. Use Linux containers with Docker
Desktop or Docker Engine and Compose v2. Host Node.js is optional; if used,
match [the pin](../../.nvmrc) and npm 11. Use npm only.

## Run with Docker

Start or resume Docker before running commands.

```sh
docker compose up -d --wait web
```

Open `http://localhost:3000/en` or `/ar`. Signed-out users are directed to sign-in.
Stop any local Next.js server using port 3000 first.
The web container listens on all container interfaces; its published port is
restricted to localhost.

The image pins **Node.js 24.22.0 LTS** on Debian Bookworm, matching `.nvmrc`.
It supports both ARM64 and AMD64 without forcing architecture emulation.
You do not need Node.js or a host `node_modules` installation to use Docker.
Initial builds require internet access for npm packages and Next.js font downloads.
PostgreSQL is required for authentication and starts with the web service.

```sh
docker compose ps
docker compose logs -f web
docker compose stop web
docker compose up -d --wait web
docker compose down
```

`stop` keeps the container for reuse; `down` removes containers and the network.
Named volumes survive both commands.

## Source changes and dependencies

Edit files on your computer as usual. Compose bind-mounts `src`, `messages`,
`public`, npm manifests, and the existing Next.js/TypeScript/ESLint configuration
into the container. Source mounts are read-only. The Drizzle migrations directory
is writable for generation. Next.js Fast Refresh updates the browser on save.
Docker-only polling supports file changes across macOS, Windows, and Linux.

Linux dependencies, the Next.js output directory, and the npm download cache use
separate named volumes: `web_node_modules`, `web_next`, and `web_npm_cache`.
Host `node_modules` and `.next` directories are never mounted. The application
runs as the image's non-root `node` user.

Both the image build and container startup use `npm ci --include=dev` with the
root `package-lock.json`. Startup intentionally reinstalls dependencies to keep
persistent volumes consistent with the lockfile; the npm cache reduces downloads.
Do not remove the lockfile or run a separate install inside `apps/web`.

After changing dependencies, update the root lockfile using npm at the workspace
root. With PostgreSQL running, recreate only the affected web service:

```sh
docker compose build web
docker compose up -d --no-deps --force-recreate --wait web
```

Rebuild after adding configuration files outside the mounted paths. If a new
workspace is introduced later, update the Dockerfile's manifest copies and
Compose mounts to include it.

## Environment

Compose uses local-only defaults. To customize them copy
[.env.example](../../.env.example) to an untracked root `.env` without overwriting
existing settings. Compose substitutes values into its [service configuration](../../docker-compose.yml);
it does not mount the file or forward every variable. The development image
[excludes local environment files](../../.dockerignore).

| Variable | Local use |
| --- | --- |
| `WEB_PORT`, `DOCKER_WATCH_POLLING` | Default loopback port 3000 and polling enabled. |
| `BETTER_AUTH_URL`, `AUTH_TRUSTED_ORIGINS` | Public browser origin and exact allowed origins. Keep schemes, hostnames and ports consistent with the browser. |
| `BETTER_AUTH_SECRET` | Local default only. Use a distinct high-entropy value of at least 32 characters outside development. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | Development database initialization and loopback port. Changing initialization settings does not migrate an existing volume. |
| `DATABASE_URL` | Native tools use the host address. Compose constructs a separate service-network URL for web and Studio. |
| `REDIS_PORT`, `REDIS_URL` | Optional cache profile; the application does not require Redis. |

## Switching development computers

Commit source and the root lockfile, clone the repository on the other computer,
and recreate any untracked `.env` manually from `.env.example`. Then run
the [first-checkout sequence](../../README.md#run-locally). Docker volumes, local database data, and
secrets are machine-local and must not be copied through Git. If manifests
changed, always rebuild the web image so `npm ci` refreshes the dependency
volume from the lockfile.

## Local Drizzle Studio

Start Studio against the existing development PostgreSQL database (Docker only):

```sh
docker compose up -d --build studio
```

Open **https://local.drizzle.studio**. The browser connects to the Studio backend
at `127.0.0.1:4983`; this is the only additional published port and it is bound
to localhost. Allow local-device access for that site if your browser prompts.
The `tools` profile keeps Studio out of the default application startup.
Starting Studio does not apply migrations or reset data. Studio can edit data;
use it for inspection and keep application mutations in the domain services.

Stop Studio without stopping PostgreSQL or removing data:

```sh
docker compose stop studio
```

If port 4983 is occupied, stop the other local Studio instance first. For
connection failures, check `docker compose logs studio` and the browser's
local-device permission. See the [official Studio documentation](https://orm.drizzle.team/docs/drizzle-kit-studio)
for browser-specific requirements.

## PostgreSQL and migrations

PostgreSQL is required for authentication, migrations, and integration tests.
Development data stays in the existing `postgres_data` volume.

```sh
docker compose up -d --wait postgres
docker compose run --rm --no-deps web npm run db:migrate
docker compose run --rm --no-deps web npm run db:check
```

After an approved Drizzle schema change, generate and review a migration before
applying it:

```sh
docker compose run --rm --no-deps web npm run db:generate
docker compose run --rm --no-deps web npm run db:check
docker compose run --rm --no-deps web npm run db:migrate
```

Do not use `drizzle-kit push` against shared or production databases. The web
container uses `postgres:5432`; the host URL in `.env.example` uses
`127.0.0.1:${POSTGRES_PORT}`.

Check the resulting SQL and metadata before applying any migration. Do not
edit already-applied SQL or reset a volume to reverse an upgrade. The optional
Redis service can be started separately with `docker compose --profile cache up -d --wait redis`.

## Verification

The [CI workflow](../../.github/workflows/ci.yml) is the reference for check order.
For the commands below, set two variables in the invoking shell, not in Git:

- `TEST_DATABASE_URL`: construct a PostgreSQL URL from the disposable
  `postgres-test` service user and password in [Compose](../../docker-compose.yml),
  host `postgres-test`, port 5432 and database `makhzan_test`. **Test suites reset
  schemas.** Never use the development service or a shared database.
- `BETTER_AUTH_SECRET`: a throwaway random build-only secret, at least 32 characters,
  distinct from documented defaults. The build below uses a non-routable origin.

Stop web first to avoid writing to its live build directory. Start the isolated
test database and run the suites serially; stop on failure.

```sh
docker compose stop web
docker compose --profile database-test up -d --wait postgres-test
docker compose run --rm --no-deps web npm audit --audit-level=high
docker compose run --rm --no-deps web npm run db:check
docker compose run --rm --no-deps web npm run typecheck
docker compose run --rm --no-deps web npm run lint
docker compose run --rm --no-deps web npm run test:unit
docker compose run --rm --no-deps -e NODE_ENV=test -e TEST_DATABASE_URL web npm run test:db
docker compose run --rm --no-deps -e NODE_ENV=test -e TEST_DATABASE_URL web npm run test:auth
docker compose run --rm --no-deps -e NODE_ENV=test -e TEST_DATABASE_URL web npm run test:tenancy
docker compose run --rm --no-deps -e NODE_ENV=test -e TEST_DATABASE_URL web npm run test:products
docker compose run --rm --no-deps -e NODE_ENV=production -e BETTER_AUTH_SECRET -e BETTER_AUTH_URL=https://build.invalid -e AUTH_TRUSTED_ORIGINS=https://build.invalid web npm run build
docker compose run --rm --no-deps -e NODE_ENV=test -e TEST_DATABASE_URL web npm run test:http
```

The HTTP suite starts its own production servers. `npm test` runs **only**
unit/component and HTTP tests, not all six suites. Use `npm run test:watch`
for unit/component iteration. The Products benchmark is optional after the
test migrations, with no test running:

```sh
docker compose run --rm --no-deps -e NODE_ENV=test -e TEST_DATABASE_URL web npm run benchmark:products:db
```

See [measurement limits](../performance/products-postgres.md). The older
`benchmark:products` measures JavaScript fixtures only. After verification,
clear the temporary shell variables before resuming development:

```sh
docker compose --profile database-test stop postgres-test
docker compose up -d --wait web
```

## Troubleshooting

- **Docker is paused or unavailable:** resume/start Docker Desktop and check
  `docker info`. On Linux, ensure your user can access the running Docker daemon.
- **Port 3000 is occupied:** stop the existing development server, or set
  `WEB_PORT=3001` in the root `.env` and recreate the web container. Open the
  matching port in your browser and update the auth origins to match.
- **Source changes do not appear:** check `docker compose logs -f web`, confirm
  `DOCKER_WATCH_POLLING=1`, and recreate the container after changing this setting.
  On Docker Desktop, ensure the repository directory is shared with Docker.
  On Windows with WSL2, prefer a checkout in the WSL Linux filesystem.
- **Dependencies differ after pulling changes:** rebuild/recreate with the command
  above. Startup will reinstall from the root lockfile. Do not copy host modules
  into the container.
- **Stale Next.js output:** stop web before production checks, then restart it. Do not delete named volumes to clear a cache; this can destroy PostgreSQL data.
- **Font downloads or npm requests fail:** check Docker's network/proxy access.
  The current application uses `next/font/google`; do not disable TLS validation.
