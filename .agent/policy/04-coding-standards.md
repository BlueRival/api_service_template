# Coding Standards

## Purpose

Define the code-structure and readability floor for governed engineering work.

These standards exist so code stays understandable, bounded, and reviewable regardless of whether it was written by a
human, an AI assistant, or both together.

---

## The Hierarchy of Standards

The standards are listed in priority order. When two standards appear to conflict, the higher-priority standard wins.

### 1. 12-Factor App Standards

Some of these standards apply to hosting environment only, but where applicable we write code so that it can be deployed
and monitored in accordance with [12-Factor App Standards](../reference/12-factor-app.md).

### 2. Clarity and Minimal Complexity

- Code should make sense without comments.
- Comments, if added, must only explain WHY code exists, never WHAT it does.
- Readability of every statement is critical.
- Any function should be simple enough for anyone to understand what it does, with no comments, within 30–60 seconds.
- Functions should not be taller than the screen.
- Avoid nested object/array expanders.
- Avoid any object/array expanders if not runtime type-checked.
- Statements do no more than 1–2 things in addition to an assignment or return.
- Syntactic sugar that saves a few keystrokes at the expense of clarity is rejected — it is not clever or appreciated.
- Code is broken into as many clean functions as makes sense.

### 3. SOLID Principles

- **Single Responsibility Principle:** A class or module should have one, and only one, reason to change.
- **Open/Closed Principle:** Software entities should be open for extension, but closed for modification.
- **Liskov Substitution Principle:** Objects of a superclass should be replaceable with objects of its subclasses
  without affecting the correctness of the program.
- **Interface Segregation Principle:** No client should be forced to depend on methods it does not use.
- **Dependency Inversion Principle:** High-level modules should not depend on low-level modules. Both should depend on
  abstractions.

### 4. Clean Code (Robert C. Martin)

Follow Clean Code principles except for DRY (Don't Repeat Yourself). That priority is lower for our purposes — see
below.

### 5. Functional Programming

Use functional programming principles, except:

- Prefer loops and higher-order functions for iteration counts that are unbound or unknown at compile/editing time.
- Recursive logic should only be used when it makes understanding the code easier.
- Recursive logic should never be used if the recursion depth is unknown or unbound.

### 6. DRY (Don't Repeat Yourself)

Apply DRY only after all higher-priority standards are satisfied. Premature abstraction in the name of DRY often
violates Clarity, SOLID, and Clean Code.

---

## How These Standards Apply

These standards apply to all code equally:

- **Human-written code** — Engineers apply these standards as they write.
- **AI-generated code** — AI coding assistants must be provided these standards. AI-generated code is reviewed against
  them with the same rigor as human-written code.
- **Code review** — Reviewers check for these standards regardless of who or what authored the code.
- **Documentation** — README.md files in source and test directories may provide area-specific guidance. These coding
  standards always supersede README.md content in case of conflict.

Teams may layer domain-specific context on top of these shared standards. They may not override or replace the shared
standards with team-specific alternatives.
