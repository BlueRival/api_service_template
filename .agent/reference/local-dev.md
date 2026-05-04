# Local Development -- Project-Specific Configuration

Complements the universal policy in [00-local-dev-strategy.md](../policy/00-local-dev-strategy.md). The policy
defines rules and patterns; this document defines concrete services, keys, and commands for this project.

## Compose Services

### Dependency Services

Started as a group with `compose/dependencies.sh up`. Agents MUST start dependencies before any dev service.

| Service           | Image                      | Port   | Health Check     | Notes                      |
|-------------------|----------------------------|--------|------------------|----------------------------|
| `redis`           | `redis:7-alpine`           | `6379` | `redis-cli ping` | Cache backend for Portkey  |
| `portkey-gateway` | `portkeyai/gateway:latest` | `8787` | `GET /v1/health` | Depends on redis (healthy) |

Portkey Gateway runs locally and airgapped -- no traffic to Portkey's cloud. The `portkey-ai` Node SDK is
configured with `baseURL` pointing to this local gateway. No Portkey cloud API key is needed. The gateway
translates OpenAI-format requests to the target provider's API. Each request includes the provider and model
configuration plus the provider's API key. The gateway handles streaming, fallback, and retry logic.

The API container references the gateway by its Compose service name: `http://portkey-gateway:8787`.

No database or message queue is needed. Sessions are in-memory and short-lived.

### Dev Services

| Service | Image            | Port   | Source Mount | Working Dir |
|---------|------------------|--------|--------------|-------------|
| `api`   | `node:22-alpine` | `3000` | `../api`     | `/app`      |
| `ui`    | `node:22-alpine` | `4200` | `../ui`      | `/app`      |

No fixed command -- the agent chooses what to run each time via npm scripts or `compose/shell.sh`.

### Host-Side Dependencies

`compose/dependencies.sh up` auto-runs `npx playwright install chromium` in background, logging to
`/tmp/${APP_NAME}-playwright.log`. Skipped if `ui/node_modules/.bin/playwright` does not exist (run
`compose/shell.sh ui npm install` first).

## Compose Helper Scripts

All scripts MUST be run from the project root. All scripts source `compose/setup.sh` which exports `APP_NAME`
(`chat-demo-v1`), `COMPOSE_FILE_PATH`, and `COMPOSE_ARGS`.

| Script                    | Purpose                                                                   |
|---------------------------|---------------------------------------------------------------------------|
| `compose/setup.sh`        | Shared env vars. Sourced by all other scripts. MUST NOT be run directly.  |
| `compose/shell.sh`        | Primary dev interface. Runs any command in any dev service container.     |
|                           | Blocking, attached, `--rm`, `--service-ports`. Auto-detects TTY. Prepends |
|                           | `node_modules/.bin` to PATH. No args = interactive shell (`sh`).          |
| `compose/background.sh`   | Run dev service commands detached in Docker. Tracks container IDs in      |
|                           | `compose/var/run/<service>.cid`. Subcommands: `start`, `stop`, `status`,  |
|                           | `logs`. Only one background instance per service at a time.               |
| `compose/dependencies.sh` | Manages dependency services ONLY: `up` (background), `down` (stop),       |
|                           | `tail` (follow logs). Covers Docker deps and host-side Playwright.        |
|                           | MUST NOT be used to stop dev service background containers.               |
| `compose/pull.sh`         | Runs `docker compose pull` to refresh all images.                         |
| `compose/clean.sh`        | Runs `docker compose down --volumes --remove-orphans`. Full teardown.     |

### `shell.sh` Usage

```
compose/shell.sh [--ENV="KEY=VALUE" ...] <service> [command args...]
```

- `--ENV` flags MUST come first if present. Each passes an env var into the container.
- `<service>` is `api` or `ui` (or any dev service in `config.yml`).
- No command args drops into interactive shell (`sh`).
- TTY detection is automatic: `-it` for human terminals, `-i` for CI/agents/MCP tools.

### `background.sh` Usage

```
compose/background.sh start [--ENV="KEY=VALUE" ...] <service> <command args...>
compose/background.sh stop <service>
compose/background.sh status [<service>]
compose/background.sh logs <service>
```

- `start` runs the command in a detached Docker container via `docker compose run -d`. A command MUST be
  provided — interactive shells cannot run detached.
- Container IDs are stored in `compose/var/run/<service>.cid`. Only one background instance per service.
- `stop` stops and removes the container. Does NOT touch dependency services.
- `status` with no service argument shows all tracked background services.
- `logs` follows stdout/stderr of the background container.
- `dependencies.sh down` MUST NOT be used to stop background dev services. Use `background.sh stop` instead.

## NPM Script Wrappers

All npm scripts in both `api/package.json` and `ui/package.json` already wrap `compose/shell.sh`. Running
`cd api && npm test` executes the test suite inside the Docker container automatically. Agents MUST use these
npm scripts as the primary interface. Use `compose/shell.sh` directly only for ad-hoc commands that do not have
a dedicated npm script.

### API Scripts (`cd api && npm run <script>`)

| Script              | What It Does                                                             |
|---------------------|--------------------------------------------------------------------------|
| `start`             | `nest start` (production mode)                                           |
| `start:dev`         | `nest start --watch` (dev mode with hot reload)                          |
| `start:debug`       | `nest start --debug --watch` (debug + hot reload)                        |
| `background:start`  | `nest start --watch` in a detached Docker container via `background.sh`. |
|                     | Frees the agent's terminal for other work.                               |
| `background:stop`   | Stops the detached API container started by `background:start`.          |
| `background:status` | Shows whether the API background container is running.                   |
| `background:logs`   | Follows stdout/stderr of the API background container.                   |
| `build`             | `nest build` (compile to dist/)                                          |
| `test`              | `vitest run --coverage` (all tests: unit + e2e)                          |
| `test:unit`         | `vitest run --coverage` (unit tests only, via `TARGET_TESTS=unit`)       |
| `test:e2e`          | `vitest run --coverage` (e2e tests only, via `TARGET_TESTS=e2e`)         |
| `test:watch`        | `vitest run --watch` (unit tests in watch mode)                          |
| `typecheck`         | `tsc --noEmit` (type checking only, no output)                           |
| `lint`              | `eslint` across src, apps, libs, test                                    |
| `lint:fix`          | `eslint --fix` across src, apps, libs, test                              |
| `format`            | `prettier --write` across src                                            |
| `validate-keys`     | Vitest run against a special config that validates API key configuration |
| `dependencies:up`   | Starts all dependency services (Redis, Portkey Gateway, Playwright)      |
| `dependencies:down` | Stops all dependency services. MUST NOT stop dev background containers.  |
| `dependencies:tail` | Follows logs of all dependency services.                                 |

All test scripts inject `APP_ENV_FILE=test/config.env` and `NODE_OPTIONS=--import ./env-bootstrap.mjs`
automatically via `--ENV` flags to `shell.sh`.

### UI Scripts (`cd ui && npm run <script>`)

| Script     | What It Does                                                       |
|------------|--------------------------------------------------------------------|
| `start`    | `ng serve` (Angular dev server on port 4200)                       |
| `build`    | `ng build` (production build)                                      |
| `watch`    | `ng build --watch --configuration development` (incremental build) |
| `test`     | `ng test --no-watch --coverage` (unit tests, single run)           |
| `test:e2e` | `npx playwright test` (Playwright e2e tests, requires browsers)    |
| `ng`       | Passthrough to Angular CLI for any `ng` subcommand                 |

## API Key Configuration

All provider keys MUST be stored in `api/.env` and are passed through the Portkey SDK at request time. Agents
MUST copy `api/.env.example` to `api/.env` and fill in keys before starting the API.

### LLM Providers (via Portkey SDK)

| Env Variable         | Provider           | Key Source                                                                         |
|----------------------|--------------------|------------------------------------------------------------------------------------|
| `OPENAI__API_KEY`    | OpenAI (GPT-4o)    | [platform.openai.com/api-keys](https://platform.openai.com/api-keys)               |
| `ANTHROPIC__API_KEY` | Anthropic (Claude) | [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys) |
| `GOOGLE__AI_STUDIO__API_KEY`    | Google AI (Gemini) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey)                   |

Google key may be base64-encoded. If so, set `GOOGLE__AI_STUDIO__API_KEY_ENCODING=base64`. The app decodes at startup. If
omitted or `plain`, the key is used as-is.

### ASR (Speech-to-Text)

| Env Variable        | Provider      | Key Source                                            |
|---------------------|---------------|-------------------------------------------------------|
| `DEEPGRAM__API_KEY` | Deepgram Nova | [console.deepgram.com](https://console.deepgram.com/) |

### TTS (Text-to-Speech)

| Env Variable          | Provider   | Key Source                                                                 |
|-----------------------|------------|----------------------------------------------------------------------------|
| `ELEVENLABS__API_KEY` | ElevenLabs | [elevenlabs.io/settings/api-keys](https://elevenlabs.io/settings/api-keys) |

OpenAI TTS is also used for some voices, routing through the Portkey SDK via `OPENAI__API_KEY`.

### Portkey Gateway

| Env Variable           | Default                       | Purpose                   |
|------------------------|-------------------------------|---------------------------|
| `PORTKEY__GATEWAY_URL` | `http://portkey-gateway:8787` | Local Portkey Gateway URL |

## Quick Start

```bash
cd /path/to/chat-demo-v1

# First-time setup
cp api/.env.example api/.env       # fill in provider keys
compose/pull.sh                    # pull dependency images
compose/shell.sh api npm install   # install API deps (inside container)
compose/shell.sh ui npm install    # install UI deps (inside container)

# Start dependencies (Redis, Portkey Gateway, Playwright browsers)
cd api && npm run dependencies:up
# or: compose/dependencies.sh up

# Start API — foreground (blocking, for interactive use)
cd api && npm run start:dev

# Start API — background (detached, frees terminal for agents)
cd api && npm run background:start
cd api && npm run background:status  # check if running
cd api && npm run background:logs    # follow output

# Start UI (serves http://localhost:4200)
cd ui && npm start

# Tests
cd api && npm test                # all tests (unit + e2e)
cd api && npm run test:unit       # unit only
cd api && npm run test:watch      # unit tests in watch mode
cd api && npm run test:e2e        # e2e only
cd ui && npm test                 # UI unit tests
cd ui && npm run test:e2e         # UI Playwright e2e tests

# Type checking and linting
cd api && npm run typecheck       # tsc --noEmit
cd api && npm run lint            # eslint
cd api && npm run lint:fix        # eslint --fix

# Stop background API
cd api && npm run background:stop

# Stop dependency services
cd api && npm run dependencies:down
# or: compose/dependencies.sh down

# Full teardown (volumes + orphans)
compose/clean.sh
```
