# Test-Driven Development

## Rule

TDD is the default workflow. Tests MUST be written before or alongside implementation, never after. Tests MUST
run after every meaningful change. All files MUST have at least 90% code coverage. If a file cannot reach 90%
after 10 edits, record it in `TDD-blocker.md`.

## TDD Cycle

Agent MUST:

1. Write a failing test describing the behavior.
2. Write minimum code to pass.
3. Refactor if needed; ensure tests still pass.
4. Run full test suite before moving to the next unit of work.

**Unit of work** = a single function, method, or behavioral change. MUST NOT write more than ~50 lines of
implementation without running tests.

## Requirements

### Unit Tests

- Agents MUST run unit tests after every new test or implementation change.
- If a test fails, agents MUST fix it before writing more code. MUST NOT accumulate broken tests.
- MUST NOT move to next module until current module's tests pass.
- Every service file MUST have a corresponding `.spec.ts` file before the module is considered complete.

### Test-First (Default)

- New services: agents MUST write the spec file first with tests describing expected behavior.
- New utility functions: agents MUST write test cases for edge cases before implementation.
- Complex logic (orchestrator, state machines, timing): agents MUST write scenario tests describing expected
  event sequences before implementing.

### Test-Alongside (When TDD Is Impractical)

- NestJS modules, gateway wiring, DI config: agents MUST write structural code first, then immediately write
  wiring tests.
- External service integrations (ASR, LLM, TTS): agents MUST write tests using mocks/stubs alongside
  implementation.
- Agents MUST interpret "alongside" as the same working session, not later.

### E2E Tests (After Unit Tests Pass)

- E2E tests MUST focus on happy paths with minimal edge cases.
- E2E tests MUST prove that unit-tested APIs match across boundaries and that error handling wires up.
- E2E tests MUST NOT be used for exhaustive input/output testing (that is for unit tests).
- E2E tests MUST live in `test/e2e/` with `.e2e-spec.ts` suffix.

### Negative Cases

Unit tests MUST include negative cases that verify error handling for each public method or endpoint. Negative
cases MUST cover: invalid or missing required inputs, unauthorized or forbidden access where applicable, and
malformed payloads or arguments. Agents MUST NOT write exhaustive negative permutations -- one representative
case per error category is sufficient. The goal is confirming that rejection paths execute and return the
correct error type or status, not enumerating every possible bad input.

### Integration Tests

- Agents MUST write integration tests verifying modules work together.
- WebSocket gateway MUST have tests verifying: client connect, send message, receive response through the
  NestJS test harness.
- Integration tests MUST live in `test/e2e/` with `.e2e-spec.ts` suffix.

## Prohibitions

- MUST NOT update build-state tracker until both implementation and tests pass.
- MUST NOT defer testing. MUST NOT consider a module done without tests.
- MUST NOT skip tests for any code. The determination of what is "trivial" or "too simple to test" is itself a
  judgment call that agents are not authorized to make unilaterally. If an agent believes a file cannot be
  meaningfully tested, it MUST raise the question with the user rather than silently skipping.
