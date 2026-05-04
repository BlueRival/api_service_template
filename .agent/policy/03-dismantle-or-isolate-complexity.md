# Dismantle or Localize Complexity

## Rule

When complexity is unavoidable, contain it locally rather than distributing it. This MUST be enforced at every
level: application, module, service, class, function, statement.

## Core Principle

- Local complexity (one module/function) can be understood, tested, and replaced independently.
- Global complexity (shared utilities, cross-cutting concerns) forces combinatorial coordination cost.
- Local duplication cost is linear. Global coupling cost is combinatorial.

## Containment at Every Level

Complexity MUST be contained at the narrowest possible scope.

### Firm (complexity MUST NOT bleed across)

1. **Application** -- Each app MUST own its internal complexity entirely. No application MUST require another to
   understand its internal state machines, retry logic, or data transformations.
2. **Module** -- Each module MUST own its own complexity. Complexity inside one module MUST be invisible to every
   other module.
3. **Service** -- Each service MUST encapsulate its own complexity. When internal complexity grows, it MUST be
   decomposed into sub-services -- not exposed to callers.
4. **Class** -- Each class MUST contain complexity for one concern. When a class accumulates complexity from
   multiple concerns, it MUST be split. Even a class with no subclasses MUST do one reasonable thing --
   "reasonable" means statable in one short sentence without "and." A container class MUST NOT contain the
   complexity itself; it MUST only wire the pieces together.

### Soft (minimize bleed-through)

5. **Function** -- Agents MUST extract sub-concerns into well-named helpers. Callers MUST NOT need to understand
   internals. The parent function MUST read as a high-level narrative, not a wall of implementation detail.
6. **Statement** -- Statements requiring mental simulation of multiple operations MUST be decomposed.

## Decomposition Under Load

The more complex a unit, the more aggressively it MUST be decomposed: modules into sub-modules, services into
sub-services behind interfaces, classes into smaller classes wired by a container, functions into well-named
helpers, statements into named intermediates.

## Requirements

1. Each module MUST own config loading, retry logic, and data transformation locally.
2. Each module MUST have its own internal data representation, even if shapes look identical today.
3. Config values MUST be read and owned locally by each module at initialization, not accessed via shared
   mutable state at runtime. Central config is the source of truth; local copies are the runtime dependency.
4. Local error handling MUST be preserved -- replacing per-module error handling with a centralized handler adds
   global complexity for marginal benefit.
5. Agents MUST provide reference implementations that modules copy and adapt over shared dependencies they must
   consume.

## Centralization Bar

Centralization is acceptable ONLY when ALL conditions are met: stable interface, narrow contract, consumers need
not understand internals, no implementation details leak, consumers effectively forget the component exists.
Example pass: database connection pool. Example fail: shared utility with custom timeout logic consumers must
work around.

## Extraction Test

If a shared utility, data access layer, or infrastructure module cannot be extracted into a standalone library
without revealing application-specific decision logic, then it is centralizing hidden business meaning, not
shared infrastructure. Apply policy 02 (business logic localization).

## Decision Rules

| Situation                                  | Correct Action                                                  |
|--------------------------------------------|-----------------------------------------------------------------|
| Shared utility benefits all modules        | Keep local; provide reference implementation to copy/adapt      |
| Two modules need same data shape           | Each owns its own representation                                |
| Central config for feature toggles         | Central source of truth; each module reads a local copy at init |
| Per-module error handling seems redundant  | Keep it -- already localized correctly                          |
| Shared component consumers must "keep up"  | Centralization failed; localize instead                         |
| Class growing complex                      | Split into sub-classes behind interfaces; compose via container |
| Function has deep nesting or many branches | Extract each branch into named handler; parent dispatches       |
| Single line requires mental simulation     | Decompose into named intermediates                              |
