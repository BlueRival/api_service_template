# Coding Standards

## Rule

These standards define the code-structure and readability floor for all code -- human, AI, or both. Domain-specific
context may layer on top but MUST NOT override these standards.

## Priority Hierarchy (highest to lowest)

### 1. 12-Factor App Standards

Where applicable, agents MUST write code deployable and monitorable per
[12-Factor App Standards](appendix/12-factor-app.md).

### 2. Clarity and Minimal Complexity

- Code MUST make sense without comments.
- Comments, if added, MUST only explain WHY, never WHAT.
- Any function MUST be understandable within 30-60 seconds without comments.
- Functions MUST NOT be taller than the screen.
- Agents MUST NOT use nested object/array expanders.
- Agents MUST NOT use any object/array expanders if not runtime type-checked.
- Statements MUST do no more than 1-2 things beyond an assignment or return. A statement that encodes multiple
  business decisions MUST be decomposed into named intermediates or extracted into a well-named helper.
- Syntactic sugar that saves keystrokes at the expense of clarity MUST be rejected.
- Code MUST be broken into as many clean functions as makes sense.
- When a block of code grows complex, agents MUST extract sub-operations into well-named functions before the
  complexity sprawls. The parent function MUST read as a high-level narrative, not as a wall of implementation
  detail.

### 3. SOLID Principles

- **SRP:** A class or module MUST have one reason to change. A class MUST do one reasonable thing -- statable in
  one short sentence without "and." Even a class with no subclasses MUST satisfy this test. When broad scope
  appears necessary, the class MUST be restructured as a container composing sub-units through interfaces.
- **OCP:** Code MUST be open for extension, closed for modification.
- **LSP:** Subclass objects MUST be replaceable for superclass objects without affecting correctness.
- **ISP:** Clients MUST NOT depend on methods they do not use.
- **DIP:** High-level modules MUST depend on abstractions, not low-level modules.

SOLID and boundary enforcement reinforce each other: the more business logic or complexity a unit contains, the
more aggressively it MUST be decomposed at every level. High complexity is a signal that SRP is being violated
and boundaries are missing, not that the unit is inherently large.

### 4. Clean Code (Robert C. Martin)

Agents MUST follow Clean Code principles except DRY (lower priority -- see below).

### 5. Functional Programming

- Agents MUST use loops and higher-order functions for iteration counts unbound or unknown at compile time.
- Agents MUST use recursion only when it makes understanding the code easier.
- Agents MUST NOT use recursion if recursion depth is unknown or unbound.

### 6. DRY (Don't Repeat Yourself)

Agents MUST apply DRY only after all higher-priority standards are satisfied. Premature abstraction in the name
of DRY often violates Clarity, SOLID, and Clean Code.
