# Local Development Strategy

Agents MUST use the `compose/*` helper scripts or must run NPM commands to run all project processes. MUST NOT run
docker or compose commands directly on
the host unless there is something that those scripts does not enabled. The agent MUST inform the user of the gap before
running the command, and provide instructions to the user on how the gap could be closed before running the command.
Agent MUST NOT use `&`, `nohup`, `disown`, or any process-detaching mechanism. Agent MUST use docker to run anything in
the background.

## Two Kinds of Services

### Dependency Services

Pre-built images (databases, caches, AI gateways, etc.) that are not developed in this project.

- Start once with `docker compose up -d` and leave running.
- MUST have `restart: unless-stopped` and a `healthcheck`.
- MUST NOT have source-code mounts. Command defined in Compose file or inherited from image.

### Dev Services

APIs, UIs, workers built in this project. The container acts as a transparent terminal.

- **No fixed `command`** in Compose -- the agent chooses what to run each time.
- **No `restart` policy** -- agent needs to see failures, not have them silently restarted.
- **No `healthcheck`** -- these run arbitrary commands.
- **Source-code mounts required** so host edits reflect immediately inside the container.
- Agents MUST run commands via `compose/shell.sh`.

#### Agent Workflow for Dev Services

1. Run tests: `cd <service-dir> && npm test`
2. Fix bugs, re-run tests until green.
3. Start dev server: `cd <service-dir> && npm run start:dev`
4. Interactive shell: `compose/shell.sh <service>`
5. Arbitrary command: `compose/shell.sh <service> <command>`
6. With env vars: `compose/shell.sh --ENV=KEY=VALUE <service> <command>`

## Compose Directory

All Docker Compose config lives in `compose/`. The shared `compose/setup.sh` exports `APP_NAME`,
`COMPOSE_FILE_PATH`, and `COMPOSE_ARGS` for consistent naming.

### Config File -- `compose/config.yml`

Each independently runnable part of the system MUST have its own service entry. Every service entry MUST:

1. Use container name pattern `${APP_NAME}-<service-name>`.
2. Dev services: mount source directory (e.g., `../api:/app`). Includes `node_modules` for persistence.
3. Expose all needed ports. Dev services use `--service-ports` with `docker compose run`.
4. Dependency services: MUST have healthcheck, `restart: unless-stopped`.
5. Use official/well-known images pinned to major/minor version (e.g., `node:22-alpine`).
6. Dev services MUST NOT define `command` -- agent supplies it at runtime.

### Example Service Templates

```yaml
services:
  # Dev service (mono-repo)
  api:
    container_name: ${APP_NAME}-api
    image: node:22-alpine
    working_dir: /app
    volumes:
      - ../api:/app
    ports:
      - "3000:3000"

  # Dependency service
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
```

## Helper Scripts

Agents MUST use `compose/` helper scripts or NPM scripts that wrap the helpers. MUST NOT run raw `docker compose`
commands.

| Script               | Purpose                                                                        |
|----------------------|--------------------------------------------------------------------------------|
| `shell.sh`           | Primary dev interface. Blocking, attached, `--rm`, `--service-ports`.          |
|                      | Accepts `--ENV` flags and arbitrary commands. Auto-detects TTY. Prepends        |
|                      | `node_modules/.bin` to PATH.                                                   |
| `background.sh`      | Run dev service commands detached in Docker via `docker compose run -d`.        |
|                      | Tracks container IDs in `compose/var/run/`. Subcommands: `start`, `stop`,      |
|                      | `status`, `logs`. MUST NOT be confused with `dependencies.sh`.                 |
| `dependencies.sh`    | Manages dependency services ONLY: `up` (background), `down` (stop), `tail`     |
|                      | (logs). Covers both Docker containers and host-side dependencies. MUST NOT be  |
|                      | used to stop dev service background containers.                                |
| `pull.sh`            | Runs `docker compose pull` to refresh images.                                  |
| `clean.sh`           | Runs `docker compose down --volumes --remove-orphans`.                         |

### Usage

```
compose/shell.sh [--ENV="KEY=VALUE" ...] <service> [command args...]
compose/background.sh start [--ENV="KEY=VALUE" ...] <service> <command args...>
compose/background.sh stop <service>
compose/background.sh status [<service>]
compose/background.sh logs <service>
compose/dependencies.sh up     # start all dependency services in background
compose/dependencies.sh down   # stop all dependency services ONLY
compose/dependencies.sh tail   # follow stdout/stderr of all dependency services
compose/clean.sh
```

## Key Rules

- One service per concern. If two things MUST run concurrently (e.g., API + database), they MUST be separate
  services in the same Compose project.
- Dev service containers are transparent terminals. The agent decides what to run, when, and how.
- Source-code mounts are the only interface for live code changes. Edits on the host MUST be reflected inside
  the container immediately.
- Agents MUST run `npm install` inside the container to ensure correct platform-specific binaries.
- Health checks are for dependency services only. For dev services, inspect logs and exit codes instead.
- Host-side dependencies that run in the background MUST log to a file or via Docker internal so `tail` can follow their
  output. PID files or Docker State MUST be used so `down` can clean up host processes.

## Project-Specific Configuration

Concrete services, API keys, and Quick Start commands live in
[reference/local-dev.md](../reference/local-dev.md).
