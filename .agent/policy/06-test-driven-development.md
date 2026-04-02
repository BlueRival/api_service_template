# Test-Driven Development

## Statement

Use test-driven development (TDD) as the default workflow. Write tests before or alongside implementation, not after.
Run tests frequently — after every meaningful change, not at the end of a phase.

Tests must have at least 90% code coverage in all categories for each file to pass. If a file can't get above 90%
coverage in any category, after 10 edits of the spec file or the code file, mark the file down in a TDD-blocker.md file.

## What This Means

TDD is not a suggestion for this project; it is a required workflow. The cycle is:

1. **Write a failing test** that describes the behavior you are about to implement.
2. **Write the minimum code** to make that test pass.
3. **Refactor** if needed, ensuring tests still pass.
4. **Run the full test suite** before moving to the next unit of work.

"Unit of work" means a single function, method, or behavioral change — not an entire module or phase. If you have
written more than ~50 lines of implementation code without running tests, you have waited too long.

## After Work and Unit Tests Are Done

Then proceed to ensure that E2E tests are written and passing. E2E tests should focus generally on happy paths, and
cover minium edge cases and error handling scenarios. E2E tests should prove the unit tests enforce APIs that match up
across boundaries, and that errors, and exception handling also wires up. E2E is not concerned with exhaustively
testing every possible input/output. That is for unit tests.

## Why This Matters

When tests are written after implementation, they tend to confirm what was built rather than challenge it. Bugs hide in
the gap between "what I intended" and "what I actually wrote." TDD closes that gap by forcing the intended behavior to
be stated before the code exists.

More practically: building an entire system and then writing tests at the end creates a compounding risk. If a
foundational assumption is wrong, you discover it only after everything downstream depends on it. TDD surfaces those
problems immediately, one function at a time.

## Rules

### Run Tests Constantly

- Run unit tests after every new test or implementation change: `npm run test:unit` in `api/`.
- Run the type checker frequently: `npx tsc --noEmit` in `api/`.
- If a test fails, fix it before writing more code. Do not accumulate broken tests.
- Do not move to the next module until the current module's tests all pass.

### Write Tests First When Possible

- For new services, write the spec file first with tests describing the expected behavior.
- For new utility functions, write test cases for edge cases before implementation.
- For complex logic (orchestrator, state machines, timing), write scenario tests that describe the expected event
  sequences before implementing the handler.

### Write Tests Alongside When TDD Is Impractical

- For NestJS modules, gateway wiring, and DI configuration, it is acceptable to write the structural code first and
  then immediately write tests that verify the wiring.
- For code that integrates with external services (ASR, LLM, TTS providers), write tests using mocks/stubs alongside
  the implementation.
- "Alongside" means in the same working session, not "later."

### Integration Tests

- Where possible, write integration tests that verify modules work together — not just in isolation.
- The WebSocket gateway, for example, should have tests that verify a client can connect, send a message, and receive
  a response through the actual NestJS test harness.
- Integration tests live in `test/e2e/` and use the `.e2e-spec.ts` suffix.

### No "We'll Test It Later"

- Every service file must have a corresponding `.spec.ts` file before the module is considered complete.
- A module without tests is not done. Update `reference/build_state.md` only when both implementation and tests pass.
- If you are tempted to skip tests to "move faster," you are about to create a problem that will slow you down more
  than the tests would have.

## Splitting Hairs

**Scenario 1: "I'll write all the code first, then add tests."**

**What seems right:** Writing all the implementation code for a module first and then adding tests afterward is faster
because you don't have to context-switch between test and implementation files.

**What is actually right:** You will write implementation code that is harder to test because it wasn't designed with
testability in mind. You will also miss edge cases that would have been obvious if you had written the test first. The
"faster" approach creates more rework, not less.

**Scenario 2: "The orchestrator is too complex for TDD."**

**What seems right:** The orchestrator has many interacting states and timing conditions. It's easier to build the
whole thing and then test it end-to-end.

**What is actually right:** The orchestrator is exactly the kind of code that benefits most from TDD. Each state
transition (e.g., "when user_speech_final arrives and silence exceeds 2s, commit preemptive tokens") is a discrete,
testable behavior. Write one test per transition. Build the state machine one transition at a time. The result is a
fully tested orchestrator instead of a fragile monolith that "works on my machine."

**Scenario 3: "Tests are passing but I haven't run them in a while."**

**What seems right:** I ran the tests 30 minutes ago and they passed. I've only made small changes since then.

**What is actually right:** "Small changes" accumulate. Run the tests. It takes seconds. The cost of running tests
too often is zero. The cost of discovering a broken test 30 minutes later is nonzero.
