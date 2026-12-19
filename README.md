> **No longer maintained.** BlueRival no longer works on this project. It stays here for reference: it gets no fixes, no security updates and no new releases. BlueRival's maintained open-source projects are at https://bluerival.com/oss.

# [Service Name]

[Service Description]

## Standardized Development Environment

To ensure consistency across all services, we STRONGLY encourage a **Standardized Development Environment**. This is to
say, executing code and tests the same way in all environments. The goal is to eliminate "works on my machine" issues
and all dev/prod parity issues.

We prioritize system-wide consistency over individual optimization. Regardless of the service's size or complexity, we
use the same containerized toolchain ("The Shell"). This ensures that every developer and CI process operates in an
identical context, eliminating "works on my machine" issues and simplifying operational overhead.

**IMPORTANT**: The Shell pattern does not inhibit using your favorite IDE or editor or AI tools. It mounts all code on
your host machine directly into the container in a real-time mount.

**IMPORTANT**: There are two Dockerfiles used: one for local-development and one for production builds. They should be
maintained in sync, but with one minor caveat. See the production & deployment section below for details on how to
maintain the two files in sync.

### 1. Enter the Shell

All local development commands must be run from inside the Docker dev shell. This shell mounts your local repository to
`/app` in the container, so file changes are reflected instantly. This means you can use your favorite IDE or editor to
develop locally AND execute all code inside a container shell that is exactly the same as production and every other
engineer.

```bash
npm run shell
```

### 2. Develop

Once inside the shell, you run your standard development commands:

```bash
# Install dependencies (if needed)
app@container:/app$ npm install

# Run local test in watch mode, so code changes are reflected instantly in test output, standard test-driven development optimization.
app@container:/app$ npm run test:watch

# Or, start the API in watch mode, to access the API on http://localhost:3000
app@container:/app$ npm run start:dev

# Or, start the API in production mode (exactly the same as `npm run start:dev`, but without watch mode to auto restart. No dev/prod parity here!)
app@container:/app$ npm run start
```

### 3. Test

Run tests from inside the shell to ensure they execute against the correct runtime environment:

```bash
# Run all unit tests
app@container:/app$ npm run test:unit

# Run all e2e tests
app@container:/app$ npm run test:e2e

# Run all tests
app@container:/app$ npm run test
```

For comprehensive testing guidance (env setup, overriding per-test config, mocking/log inspection, running specific
suites/files), see test/README.md.

### Shell Management

* `npm run shell:clean` - Stop and remove the dev shell containers.
* `npm run shell:clean:all` - Remove all shell resources (containers, images, volumes).

---

## Configuration

We use a layered configuration approach:

1. **Overrides**: Loaded via `env-bootstrap.mjs` from `.env` file (if present) before ANY other code (including DataDog
   agent) is loaded.
2. **Environment Variables**: These are loaded directly from process.env, and all values have had `.env` file (if
   present) overrides applied before any application code loads.
3. **Config Loader**: `src/lib/utils/config/loader.ts` is a TypeScript native (no Nest dependencies) config loader that
   parses and validates the process.env values AFTER the .env file overrides are applied (if .env is present). It is
   used for bootstrapping config and loading values needed outside of Nest, before Nest starts running.
4. **Config Service**: `src/config/services/config.service.ts` is a NestJS config service that uses the config loader
   internally. The exact same config values are available through identical interfaces from both config loader and this
   config service. The only difference is that the config loader is TypeScript native, and this service is a NestJS
   service.

The goals achieved by the above approach are:

1. Zero code differences between local development and production environments to access config.
2. Ability to set local config values for any development purpose without introducing any dev/prod parity or "works on
   my machine" issues.
3. Most importantly, conforms to a critical requirement of the 12-factor app standard.

### Config Object Structure and Schema Validation

The config loader makes one opinionated assumption about environment variables: `__` in the env variable name denotes a
nested object. For example, this env value:

`DATABASE__HOST = "cluster.some-domain.com"`

Is parsed by config loader into:

```json
{
  "DATABASE": {
    "HOST": "cluster.some-domain.com"
  }
}
```

The `get()` method on the config loader, and config service, require a config path and a Zod schema to validate the
config object. The `get()` method will also throw an error if the config is invalid relative to the Zod schema.

Examples:

```typescript
const DatabaseConfigSchema = z.object({
  HOST: z.string().default('localhost'),
  PORT: z.coerce.number().default(1234),
});


const config = configLoader.get('DATABASE', DatabaseConfigSchema);
```

For the case of only passing in `DATABASE__HOST` as above in an env variable, the resulting config object would be:

```json
{
  "DATABASE": {
    "HOST": "cluster.some-domain.com",
    "PORT": 1234
  }
}
```

The Zod schema set defaults where a corresponding env variable was not found. And, it typed the port, correctly even
though all env variables are natively strings.

Similarly, Zod schema will also cause an error to throw if the input values don't match expectations.

For example:

```typescript
const DatabaseConfigSchema = z.object({
  HOST: z.string().min(5),
  PORT: z.coerce.number().min(1).default(1234),
  POOL_SIZE: z.coerce.number().min(3).default(10),
}).strict();

const config = configLoader.get('DATABASE', DatabaseConfigSchema);
```

In the above schema, config loader will throw an error if:

- DATABASE__HOST env variable is less than 5 characters long.
- DATABASE__POOL_SIZE env variable is less than 3, or not a number.
- DATABASE__PORT env variable is less than 1, or not a number.
- Any of the fields without a default are missing: DATABASE, HOST

The config service has the exact same interface as the config loader, but it works with NestJS services:

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/services/config.service.js';
import { SystemLogger } from '../../lib/utils/system.logger.js';

const ConfigSchema = z.object({
  SOME_VALUE: z.string().nullable(),
});
type MyConfig = z.infer<typeof ConfigSchema>;

@Injectable()
export class SomeBusinessLogicService implements OnModuleInit {
  protected readonly logger: SystemLogger = new SystemLogger();
  protected config: MyConfig;

  constructor(private readonly configService: ConfigService) {
    this.logger.setContext('SomeBusinessLogicService');

    this.config = this.configService.get('SOME_BUSINESS_LOGIC', ConfigSchema);

    if (config?.SOME_VALUE) {
      // a config value was set
    } else {
      // a config value was not set
    }
  }

  onModuleInit(): void {
    this.logger.log('service start');
  }
}
```

### Local Setup

Copy the example environment file to get started (IF you need to override any config defaults):

```bash
cp .env.example .env
```

The `env-bootstrap.mjs` script ensures that environment variables are loaded before the application or Datadog tracer
initializes.

**Bonus**: If all your Zod config schemas properly set defaults, including suitable values for local development, you
don't need to even copy the `.env.example` file to get sane local-dev config. In that case you can skip this local
setup.

## Production & Deployment

While local development uses the bind-mounted "Shell" in a local Docker image, production deployments use an immutable
Docker image. Local development is facilitated by `compose/Dockerfile` and production builds are defined in `Dockerfile`
at the project root. The ONLY difference between the two files should be how code is referenced.

In the compose Dockerfile, all code is mounted from the host machine into `/app` in the container with a real-time
mount.

In the production/build Dockerfile, code is copied into the `/app` directory in the container.

So in both cases the same code ends up in the same place in the container, but the build version is immutable, and
contained within the image, and the compose version for local development is a bind-mounted volume.

**Important**: If there are fundamental changes to the Dockerfile in dev or build, those changes should be reflected in
both files, while maintaining the same file mounting/copying behavior respective to each.

### Building

The root `Dockerfile` defines the production build:

```bash
npm run build:docker
```

* **Multi-stage build**: Compiles TypeScript and generates Swagger artifacts.
* **Runtime**: Uses a slimmed-down image with only production dependencies.

### Running in Production

The production image uses `NODE_OPTIONS` to preload the environment bootstrap and Datadog tracer. Configuration is
injected solely via environment variables (no `.env` files).

## Datadog Tracing

Datadog APM is integrated via `dd-trace` and enabled automatically if `DD_API_KEY` is present.

* **Enabled**: `npm run start` (Default)
* **Disabled**: `npm run start:no-trace` (Bypasses tracer loading even if DD_API_KEY is present)

## Architecture Reference

* **`src/main.ts`**: The bootstrap file for the entire application.
* **`src/base.module.ts`**: The bootstrap module for the entire NestJS application.
* **`src/auth/`**: An authentication service module suitable for use as REST route guards or for fine-grained access
  control through the system.
* **`src/config/`**: Configuration loading and validation NestJS service module.
* **`src/lib/`**: Shared utilities (Logging, Error handling). TypeScript native things that are not NestJS specific.
* **`src/rest/`**: HTTP transport layer (Controllers, Guards, Interceptors).
* **`src/services/`**: Business logic, isolated from the transport layer.
* **`src/storage/`**: All storage related service modules.
* **`src/providers/`**: All code that integrates with external providers, including vendors or other microservices
  within the same organization.

## API Documentation

OpenAPI/Swagger documentation is generated at build time:

```bash
npm run build:swagger
```

This produces `dist/swagger.json`. Note that we do not serve the Swagger UI at runtime in production to keep the
footprint minimal. If we want to publish this, we can expose the file via a new REST route, or have our CI/CD pipeline
copy it to a static web server where we organize all API docs.

Controller additions/removals are picked up automatically because the generator bootstraps the real application module
graph (via `BaseModule`). As long as your controllers are registered in the app modules and their dependencies are
provided, they will be included in the generated document. For details, see `utils/generate-swagger.md`.

## Health/Status

Quick smoke test to verify the service is running:

```bash
curl http://localhost:3000/status
```

## Runtime Model

The app is started via Daemonix (see `src/main.ts`). In `dev` it runs a single worker; in other environments it runs one
worker per CPU (minimum two). Daemonix manages worker restarts and calls `init`/`dinit` on `BootstrapApp` for clean
startup/shutdown. Logs from the cluster manager are funneled through the same `SystemLogger` for consistency.

## Prerequisites

- Docker Desktop (or compatible) for the dev shell
- Nothing else required on host; Node 22.x is pinned inside containers and in the `engines` field

## Code Quality

- `npm run lint` / `npm run lint:fix`
- `npm run format`

## Running the production image locally

```bash
npm run build:docker

docker run --rm \
  -e LISTEN_PORT=3000 \
  -p 3000:3000 \
  api_service_template:latest
```

## Testing Notes

- Tests disable Datadog tracing by default (`DD_TRACE_ENABLED=false` in `test/config.env`).
- For local runtime without tracing, use `npm run start:no-trace`.