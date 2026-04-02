# Docker Runtime Pattern for AI Agents

AI agents must use Docker Compose to run, monitor, and manage all processes in this project. Do not use shell
background processes (`&`), `nohup`, `disown`, or any other mechanism to detach processes from the terminal. Docker
Desktop is available on every developer machine.

## Why Docker

- Deterministic, reproducible environments with pinned runtimes (Node version, OS packages, etc.).
- Clean process lifecycle — start, stop, inspect logs, and health-check through a single CLI.
- Port mapping, volume mounts, and networking are declared in config, not scattered across scripts.
- Matches the 12-Factor App principle of dev/prod parity (see `reference/12-factor-app.md`).

## Two Classes of Services

Every service in the Compose file falls into one of two categories. The way you configure and interact with each
category is fundamentally different.

### Class 1 — External Dependencies

These are services **not developed as part of this project**: databases, caches, message brokers, AI gateways, etc.
They are stable, pre-built images that just need to run.

- Start them once with `docker compose up -d` and leave them running.
- Give them `restart: unless-stopped` so they survive restarts.
- Give them a `healthcheck` so agents can verify readiness programmatically.
- They do not need source-code mounts.
- Their `command` is defined in the Compose file (or inherited from the image) and never changes.

### Class 2 — Locally Developed Services

These are services **built and developed in this project**: the API, the UI, etc. The container must act as a
**transparent terminal** — as seamless as a sub-shell — so the agent (or developer) has full control over what runs
inside it.

Key properties:

- **No fixed `command` in the Compose file.** The service definition sets up the environment (image, volumes, ports,
  working directory) but does **not** specify a default command. The agent chooses what to run each time.
- **No `restart` policy.** If the process exits or crashes, the agent needs to see the failure, not have it silently
  restarted.
- **No `healthcheck`.** These services run arbitrary commands (dev server, tests, linter, REPL) — a single health
  endpoint does not apply.
- **Source-code mounts are required** so edits on the host are reflected inside the container immediately.
- The agent runs commands in these containers using `docker compose run` (for one-off, blocking commands) or
  `docker compose up -d` followed by `docker compose exec` (for long-lived processes with subsequent interaction).

#### How the Agent Uses Class 2 Services

The agent must be able to fluidly switch between running modes within a single task. For example:

1. Start the API in the background: `docker compose run -d --service-ports api npm run start:dev`
2. Run UI tests interactively (blocking): `docker compose run -it --rm --service-ports ui npm test`
3. Discover a bug in the API — stop the background API: `docker compose stop api`
4. Run API tests (blocking): `docker compose run -it --rm --service-ports api npm test`
5. Fix the code, re-run API tests until green.
6. Start the API in the background again: `docker compose run -d --service-ports api npm run start:dev`
7. Go back to the UI work.

The container is disposable. The source code lives on the host via the volume mount. The agent can start, stop, kill,
and re-run containers freely — the only persistent state is the code on disk and any mounted data volumes.

## Compose Directory

All Docker Compose configuration lives in the `compose/` directory at the project root. The shared setup script
(`compose/setup.sh`) exports `APP_NAME`, `COMPOSE_FILE_PATH`, and `COMPOSE_ARGS` so every helper script uses the same
project name and config file.

### Config File — `compose/config.yml`

Each independently runnable part of the system must have its own service entry:

| Category                    | Class | Examples                                            |
|-----------------------------|-------|-----------------------------------------------------|
| External dependencies       | 1     | Databases, caches, message brokers, etc.            |
| APIs / back-end services    | 2     | Any web APIs or backend services for this project   |
| UIs / front-end dev servers | 2     | Any web UIs or front-end services for this project  |
| Sidecars & utilities        | 1     | Log aggregators, proxy servers, mock services, etc. |

### Service Entry Requirements

Every service entry in `compose/config.yml` must follow these rules:

1. **Container name** — Use the pattern `${APP_NAME}-<service-name>`.
2. **Source-code mounts** (Class 2 only) — Mount the corresponding source directory into the container so live code
   changes are reflected without rebuilding. Example:
   ```yaml
   volumes:
     - ../api:/app
   ```
   Mapping the full source directory includes `node_modules`, which persist between runs. Run `npm install` inside the
   container to ensure correct platform-specific binaries.
3. **Ports** — Expose all ports the service needs on the host so agents and developers can reach them. For Class 2
   services, remember to use `--service-ports` with `docker compose run` to publish the declared ports.
4. **Health checks** — Required for Class 1 services. Not used for Class 2 services.
5. **Base images** — Prefer official or well-known images that already contain the correct runtime (e.g.,
   `node:22-alpine` for Node 22 projects). Pin to a specific major or minor version.
6. **Restart policy** — `restart: unless-stopped` for Class 1 services only. No restart policy for Class 2 services.
7. **Command** — Class 1 services define their command in the Compose file (or use the image default). Class 2 services
   must **not** define a `command`; the agent supplies it at runtime.

### Example Service Template

The examples here are for a mono-repo with API and UI in one project.

If you only have one app in the repo, you can remove the extra entry, and adjust the volume mount accordingly if needed.

```yaml
services:
  # ── Class 2: Locally developed ──────────────────────────────
  api:
    container_name: ${APP_NAME}-api
    image: node:22-alpine
    working_dir: /app
    # No command — the agent chooses what to run each time.
    volumes:
      - ../api:/app
    ports:
      - "3000:3000"

  ui:
    container_name: ${APP_NAME}-ui
    image: node:22-alpine
    working_dir: /app
    # No command — the agent chooses what to run each time.
    volumes:
      - ../ui:/app
    ports:
      - "4200:4200"

  # ── Class 1: External dependencies ─────────────────────────
  mongo:
    container_name: ${APP_NAME}-mongo
    image: mongo:7
    volumes:
      - ./var/lib/mongo:/data/db
    ports:
      - "27017:27017"
    restart: unless-stopped
    healthcheck:
      test: [ "CMD", "mongosh", "--eval", "db.adminCommand('ping')" ]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 10s

  redis:
    container_name: ${APP_NAME}-redis
    image: redis:7-alpine
    volumes:
      - ./var/lib/redis:/data
    ports:
      - "6379:6379"
    restart: unless-stopped
    healthcheck:
      test: [ "CMD", "redis-cli", "ping" ]
      interval: 10s
      timeout: 5s
      retries: 3
```

## Agent Workflow — Running Code via Docker

**Always run Docker commands from the project root directory (`chat-demo-v1/`).** Source `compose/setup.sh` first to
load the shared variables:

```bash
cd /path/to/chat-demo-v1   # ensure you are at the project root
. compose/setup.sh
```

`setup.sh` exports the following variables (generated from the current working directory):

```bash
export APP_NAME="chat-demo-v1"
export COMPOSE_FILE_PATH="${PWD}/compose/config.yml"
export COMPOSE_ARGS="--project-name=${APP_NAME} --file=${COMPOSE_FILE_PATH}"
```

Every `docker compose` command in this document uses `$COMPOSE_ARGS` so that the project name and config file are
always consistent, regardless of which directory the command is run from.

### Command Reference Matrix

The table below shows how to accomplish each goal for each service class. A "—" means the operation does not apply.

| Goal                                  | Class 1 (External Dependencies)                                        | Class 2 (Locally Developed Services)                                                                              |
|---------------------------------------|------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| **Start (background)**                | `docker compose $COMPOSE_ARGS up -d mongo redis`                       | `docker compose $COMPOSE_ARGS run -d --service-ports api npm run start:dev`                                       |
| **Run blocking / interactive**        | N/A                                                                    | `docker compose $COMPOSE_ARGS run -it --rm --service-ports api npm test`                                          |
| **Check health / readiness**          | `docker inspect --format='{{.State.Health.Status}}' ${APP_NAME}-mongo` | Check exit code or logs (no health endpoint)                                                                      |
| **View logs (tail)**                  | `docker compose $COMPOSE_ARGS logs --tail=200 mongo`                   | `docker compose $COMPOSE_ARGS logs --tail=200 api`                                                                |
| **Follow logs (stream)**              | `docker compose $COMPOSE_ARGS logs -f mongo`                           | `docker compose $COMPOSE_ARGS logs -f api`                                                                        |
| **Stop a service**                    | `docker compose $COMPOSE_ARGS stop mongo`                              | `docker compose $COMPOSE_ARGS stop api`                                                                           |
| **Kill a service**                    | `docker compose $COMPOSE_ARGS kill mongo`                              | `docker compose $COMPOSE_ARGS kill api`                                                                           |
| **Switch command** (e.g., dev → test) | N/A                                                                    | `docker compose $COMPOSE_ARGS stop api && docker compose $COMPOSE_ARGS run -it --rm --service-ports api npm test` |
| **Tear down everything**              | `docker compose $COMPOSE_ARGS down -v`                                 | `docker compose $COMPOSE_ARGS down -v`                                                                            |

> **`-it` flag:** Always include `-it` on blocking `run` commands for Class 2 services. This attaches an interactive
> terminal so the agent receives real-time stdout/stderr and can send signals (Ctrl-C) to the process.
>
> **Background log access:** Background containers (started with `-d`) expose their stdout/stderr through
> `docker compose logs`. Docker Desktop also surfaces these logs in its UI, so output is never lost even when the
> container is detached.

### Stop and Clean Up

```bash
docker compose $COMPOSE_ARGS down -v
```

## Key Principles

- **Never run application processes directly on the host for long-lived or concurrent workloads.** Always use Docker
  Compose.
- **One service per concern.** If two things need to run concurrently (e.g., API + database), they are separate
  services in the same Compose project.
- **Class 2 containers are transparent terminals.** The agent decides what command to run, when to run it, and whether
  it runs in the foreground or background. The Compose file only defines the environment.
- **Source-code mounts are the only interface for live code changes.** Edits on the host are reflected inside the
  container immediately.
- **Logs are the only interface for output inspection.** Use `docker compose logs` — do not rely on terminal stdout
  from background shell processes.
- **Health checks are for Class 1 services only.** Use `docker inspect` or `docker compose ps` to verify external
  dependency readiness. For Class 2 services, inspect logs and exit codes instead.
