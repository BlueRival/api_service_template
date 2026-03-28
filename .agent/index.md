# AI Agent Instructions and Project Context

The instructions and context for this project are organized into policy files located in the
`.agent/policy/` directory.

## Policy Manifest

The following policies are listed in order of precedence (highest to lowest). Agents must adhere to these policies
when contributing to the project. Policies propagate recursively — they apply to the standard, its
documentation, its syntax, the architectures it governs, and the systems that consume those architectures. **The
manifest must be updated whenever a policy file is added, removed, or updated.**

1. [Boundaries Matter More Than Components](policy/01-boundaries-over-internals.md) - Boundary correctness takes
   precedence over component internals in all architecture decisions.
2. [Dismantle or Localize Business Logic](policy/02-dismantle-or-isolate-business-logic.md) - Business rules must live in
   explicit, well-defined boundaries and must not be inferred or reconstructed by consumers.
3. [Dismantle or Localize Complexity](policy/03-dismantle-or-isolate-complexity.md) - When complexity is unavoidable,
   contain it locally rather than distributing it across the system.
4. [Coding Standards](policy/04-coding-standards.md) - Define the code-structure and readability floor for governed
   engineering work.
5. [Markdown File Format](policy/05-markdown-file-format.md) - Define the line-wrapping, legibility, and smart
   formatting floor for project documentation.
6. [AI Ignore List](ignore.md) - Define the files and directories that should be ignored by
   AI agents.
