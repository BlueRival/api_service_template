# Testing Overview

This service uses [Vitest](https://vitest.dev/) for both unit and end-to-end (E2E) tests.

- **Unit tests** live under `src/**\/*.spec.ts`
- **E2E tests** live under `test/e2e/**\/*.e2e-spec.ts`
- **Shared test utilities** live under `test/utils`

All tests are configured to use the same environment bootstrap pattern as the application (`env-bootstrap.mjs`), with a
test-specific config file.

## Why Vitest?

We chose Vitest over Jest, Mocha, and other testing frameworks for several compelling reasons:

1. **Performance: 10-20x faster than Jest**
    - Vitest leverages Vite's lightning-fast ES module transformation and hot module replacement (HMR)
    - Tests start in milliseconds instead of seconds, dramatically improving developer feedback loops
    - Parallel test execution is optimized at the worker level, not just the suite level
    - Watch mode is nearly instantaneous, making TDD workflows friction-free

2. **Native ESM and TypeScript support**
    - No transpilation configuration needed—Vitest uses esbuild under the hood for instant TypeScript transformation
    - True ES module support without the `require`/`import` gymnastics that plague Jest
    - No need for `ts-jest`, `babel-jest`, or complex transform configurations
    - Works seamlessly with `import.meta` and modern Node.js features

3. **Unified tooling with the application runtime**
    - Since this project uses Vite-compatible patterns, using Vitest means one less build tool to configure and maintain
    - Shared configuration between dev/build and test environments reduces cognitive overhead
    - The same module resolution, path aliasing, and transformation rules apply everywhere
    - **Common objection**: "But we're not using Vite for the app!" True—we use NestJS with standard Node tooling, but
      Vitest works perfectly with any TypeScript/ESM setup. The Vite connection is optional, not required.

4. **Jest-compatible API with better defaults**
    - Drop-in replacement for Jest's `describe`/`it`/`expect` API—minimal learning curve for teams familiar with Jest
    - Better out-of-the-box coverage reporting with c8 (faster than Jest's Istanbul integration)
    - Cleaner mocking API with `vi.mock()` that respects ES module semantics
    - **Common objection**: "Jest has more ecosystem support and plugins!" While Jest has a larger ecosystem, Vitest
      covers 95% of common use cases natively, and its performance gains far outweigh the rare edge case where a
      Jest-specific plugin is needed. Most popular testing libraries (Testing Library, MSW, etc.) work identically with
      both.

**Addressing the maturity argument**: Some engineers argue Jest or Mocha are "more mature" or "battle-tested." While
true in terms of age, a testing framework in itself doesn't actually need to be mature for you to know it is working.
The only risk to a testing framework that wouldn't be immediately obvious is if a test failed and the framework reported
it as passing. There is zero history of this in Vitest's 4+ year enterprise history. More than enough time to prove the
one possible undetectable bug in a test framework.

## Running tests

Use the provided npm scripts:

```bash
# Run full test suite (unit + e2e) with coverage
npm run test

# Run only unit tests with coverage
npm run test:unit

# Run only E2E tests with coverage
npm run test:e2e

# Run unit tests in watch mode with no coverage, because this is designed for rapid iteration, and coverage slows that down.
npm run test:watch

# Run a specific unit spec file with coverage
npm run test:unit -- src/path/to/some-suite.spec.ts

# Run a specific E2E spec file with coverage
npm run test:e2e -- test/e2e/path/to/some-suite.e2e-spec.ts
```

These scripts do the following:

- Set `APP_ENV_FILE=test/config.env`
- Configure `NODE_OPTIONS='--import ./env-bootstrap.mjs'`
- Set `TARGET_TESTS` to the correct pattern for Vitest

This ensures that:

- **All tests use the same env-bootstrap mechanism as the runtime app**
- **A committed default test config (`test/config.env`) is always loaded**
- You do **not** need to create a `.env.test`, or similar, file just to run tests after checkout.

## Test environment configuration

### Default test config: `test/config.env`

The file `test/config.env` is the best default configuration for the entire system and is committed to the repo. Only
change values here if you are intentionally updating the default setup for ALL tests that do not override config. It
contains sane defaults for running tests locally and in CI:

- `NODE_LOG_LEVEL=info`
- Logging configured for verbose but predictable output, but is mocked for inspection and keeping stdout/stderr clean
  with just test framework output.
- Datadog tracing explicitly disabled (tests do not need tracing)

When you run any of the npm test scripts, `APP_ENV_FILE` is set to `test/config.env`, and `env-bootstrap.mjs` loads that
file into `process.env` before Vitest starts for all tests by default. Learn how to override config for specific tests
in next section.

### Overriding config values per test case

For most tests, `test/config.env` should be sufficient. When a suite needs overrides, manage them with
`test/utils/config.ts` rather than writing to `process.env` directly:

```ts
import { beforeEach, afterEach, describe, it, expect } from 'vitest';
import { createTestConfig } from './utils/config.js'; // path relative to the test file

const testConfig = createTestConfig();

describe('example', () => {
  beforeEach(() => {
    testConfig.beforeEach(); // snapshots process.env
    testConfig.set({ MY_FEATURE__ENABLED: 'true' }); // suite-wide override
  });

  afterEach(() => {
    testConfig.afterEach(); // restores process.env
  });

  it('does something', () => {
    testConfig.set({ MY_FEATURE__ENABLED: 'false' }); // per-test override
    expect(process.env.MY_FEATURE__ENABLED).toBe('false');
  });
});
```

Notes:

- Call `beforeEach`/`afterEach` once per suite to snapshot/restore `process.env`.
- Use `set` for per-test overrides; avoid direct `process.env` mutation.
- Application code should read config through `ConfigService` (Nest) or `ConfigLoader` (bootstrap/non-Nest); these will
  see the overrides applied by `createTestConfig`.

Avoid calling `dotenv.config()` directly inside tests; rely on `env-bootstrap.mjs` plus `createTestConfig` to keep the
configuration story consistent.

## E2E tests

E2E tests live in `test/e2e` and are designed to be **100% real**:

- They make real HTTP calls against a running Nest application
- They may use real integrations (databases, other APIs, etc.) configured via `test/config.env`
    - Make sure you document clearly, in probably many places, if your E2E tests hit external endpoints outside of the
      testing environment.
- They validate that the service is wired correctly for happy-path scenarios
- They do NOT aim to test every possible edge case in terms of data structures and parameter/config variations, but they
  may test every possible path through the code in terms of modules/routes/local-dependencies/etc.

To run them:

```bash
npm run test:e2e
```

E2E tests share the same env loading as other tests:

- `APP_ENV_FILE=test/config.env`
- `env-bootstrap.mjs` runs first via `NODE_OPTIONS`

### E2E requirements

To run the E2E tests with real API calls and integrations, ensure your `test/config.env` (or override file) points to
valid test instances of dependencies (databases, external APIs, etc.). However, see the mocking or un-mocking decision
section below before you implement un-mocked tests of any kind, E2E or unit.

### Adding new E2E tests

1. Create `<route>.e2e-spec.ts` under `test/e2e/`.
2. Import helpers from `test/utils/setup.ts` (e.g., `createTestApp`).
3. Write happy-path scenarios to verify wiring. In contrast, use unit tests for exhaustive edge cases.
4. If certain secrets or external services are unavailable, mock the dependency appropriately.

### E2E best practices

- Close the Nest app in `afterAll` to avoid open handles.
- Use descriptive test names.
- Validate response status codes and body shape using Zod schemas.
- Be strategic with mocking external services. See the notes on mocking and un-mocking below.
- The logger is mocked centrally to capture logs.
- See the status route (`test/e2e/status.e2e-spec.ts`) for the most minimal example of a clean, E2E test suite.

## Unit vs E2E: one toolkit, different focus

Both Unit and E2E tests use the same tooling for:

- Loading config (env-bootstrap + `test/config.env`)
- Overriding per-test config via `createTestConfig` (which manages `process.env`)
- Mocking the system logger and inspecting captured logs

Differences in focus and coverage:

- Unit tests
    - Scope: specific files/modules and their functionality
    - Coverage: deep and wide, including complex edge cases and errors
    - Count: expect 10x–100x more unit tests than E2E
    - Mocking: It is VERY difficult to justify a unit test making real calls into any external system: REST APIs,
      filesystem (unless it's loading a file that is committed in the repo), even a dedicated database instance should
      be mocked. See the notes on mocking and un-mocking below.

- E2E tests
    - Scope: happy-path verification that modules and dependencies are wired correctly end-to-end
    - App: instantiate a Nest web interface and make real HTTP/API calls
    - Coverage: minimal happy-path; do not duplicate exhaustive unit coverage
    - Mocking: While it is slightly less difficult to justify un-mocked tests in E2E, it still should be a decision made
      carefully. See the notes on mocking and un-mocking below.

## To mock or un-mock, that is the question

If we absolutely must have a test (unit or E2E) that must interact with something outside of the process in an
un-mocked fashion, here are strict rules for making the decision.

**Important: Even the local filesystem is considered an external system, since concurrently running tests on the same
system see the same files in the same state at the same time. Vitest runs test suites in parallel by default. Tests
within a single suite will run linearly, but suites run concurrently by default even on the same system.**

Un-mocking *might* be OK if *ALL* the following are true:

1. We need to test the real integration. The integration is fragile in some way, poorly understood, etc.
2. We understand if there are costs associated, and are OK with that for testing at scale from CI/CD.
3. Multiple tests can run concurrently, from the same system, or from a variety of systems: CI/CD, local dev from
   multiple engineers, etc. Vitest runs test suites in parallel by default. Tests within a single suite will run
   linearly, but suites run concurrently by default even on the same system. Obviously multiple engineers or systems
   running tests on their respective machines will be concurrent.
4. Back-to-back runs even in the same environment are isolated from each other. For example, external data created
   from one run of an un-mocked test doesn't change the outcome of another test.

## Test utilities and logger mocking

The shared test utilities are in `test/utils`:

- `test/utils/config.ts`:
    - `createTestConfig` snapshots/restores `process.env` and provides `set` for per-test overrides
    - Use this helper for all test env mutations; do not write to `process.env` directly
- `test/utils/setup.ts`:
    - Verifies that `APP_ENV_FILE` is set before tests run (to avoid accidentally using the application's `.env` file)
    - Provides a mocked `SystemLogger` implementation and a log history buffer
    - Exposes helpers to inspect and clear log history
- `test/utils/loader.ts`:
    - `loadService` loads a Nest service with optional dependency auto-discovery, lifecycle hook invocation, and default
      logger mocking; useful for concise, focused unit tests on Nest providers

### Logger helpers

- **`mockLogger()`**:
    - Mocks all known import paths for the system logger (`SystemLogger`)
    - Forces `NODE_LOG_LEVEL` to `DEBUG` so that all log messages are captured
- **`getMockLoggerHistory()`**:
    - Returns an array of log entries captured during the test
- **`clearMockLoggerHistory()`**:
    - Clears the in-memory log history; typically called in `beforeEach`

E2E tests (for example `test/e2e/status.e2e-spec.ts`) use `createTestApp` from `test/utils/setup.ts` to:

- Create a Nest application wired with the mocked logger
- Use the same configuration and bootstrap patterns as the real app

When writing new tests:

- Reuse `mockLogger` and `createTestApp` instead of building your own logger mocks
- Keep configuration overrides localized to the specific test file as described above
- See the status route suite (`test/e2e/status.e2e-spec.ts`) for the most minimal example of a clean E2E test suite.

