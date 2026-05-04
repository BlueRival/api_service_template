# AI Agent Instructions and Project Context

## Layout

- `.agent/index.md` -- This file. Main entry point. Human MUST configure their agent to read this file first.
- `.agent/ignore.md` -- Files and directories agents MUST ignore at all times.
- `.agent/policy/` -- Universal rules applicable to any project. Agents MUST read only when the current task relates.
- `.agent/policy/appendix/` -- Deeper expansions of policy concepts. Agents MUST read only when the current task
  relates.
- `.agent/reference/` -- Project-specific architecture, design, and local-dev configuration. Agents MUST read only when
  the current task relates.

## Context Loading Strategy

Agents MUST load context progressively to conserve tokens, avoid distraction, and reduce cost. Agents MUST NOT
descend to a deeper layer unless descent criteria are met. When descending, agents MUST state which layer they
are entering and why.

### Context Layers

| Layer | What                         | Descent Criteria                                                         |
|-------|------------------------------|--------------------------------------------------------------------------|
| 0     | Read `.agent/index.md`       | Always. Mandatory.                                                       |
| 1     | List the file tree           | Agent needs to locate a file or understand layout. Cheap; nearly always. |
| 2a    | Read `manifest.md`           | Directory MAY be relevant but tree alone does not confirm.               |
| 2b    | Read `index.md` (fallback)   | No `manifest.md` exists or does not cover needed info.                   |
| 2c    | Read `README.md` (read-only) | No `manifest.md` or `index.md` resolves ambiguity.                       |
| 3     | Read full file contents      | Confirmed via Layer 2 or user instruction. Most expensive. Agent MUST    |
|       |                              | keep in mind there is a cost for every file read until the session ends. |

### Manifest File Rules

- **Creation.** If no `manifest.md` exists and the agent needs one, the agent MUST ask the user for permission.
  When created, the file MUST begin with the following tag on the first line:
  ```
  <!-- agent-managed: created per .agent/index.md Context Loading Strategy -->
  ```
- **Editing.** Files containing the agent-managed tag MAY be edited freely. Files without the tag MUST NOT be
  edited without user permission. The concern is avoiding interference with source code files and application
  behavior that depend on that file.
- **Preference order.** Agents MUST prefer `manifest.md` first, then `index.md`. `README.md` is read-only for
  indexing purposes. `index.md` files MAY contain more than just indexing -- they MAY contain other information
  about the directory. If both `manifest.md` and `index.md` exist, `manifest.md` MUST be consulted first and
  MUST include an entry for `index.md` (and for `README.md` if one exists).
- **Content.** `manifest.md` files MUST contain only descriptions of sibling files and subdirectories -- what
  they contain, what purpose they serve, and when an agent would need to read them. `manifest.md` files MUST
  NOT contain business logic, configuration, or application code.

### Descent Discipline

- Agents MUST NOT read files "just in case." Speculative reads violate Layer 3 criteria.
- Agents MUST NOT bulk-read directories. Even at Layer 3, agents MUST read only the specific files the task
  demands.
- If uncertain and Layer 2 does not resolve, agents MUST consider the cost of opening the file against the
  potential benefit. If nearly certainly required, the agent MAY open it. If unsure, the agent MUST ask -- name
  the file, state what the agent expects to find, and ask whether reading is appropriate. User feedback MAY be
  added to a `manifest.md` or `index.md` file to accelerate agent autonomy in the future, in accordance with
  the editing rules.
- When the user resolves an ambiguity, the agent MAY ask whether the descent criteria should be updated. If the
  user agrees, the agent MUST propose a specific edit to this section and MUST apply it only with user approval.

### Context Window Hygiene

Agents MUST periodically evaluate context window health. This evaluation MUST be efficient -- agents MUST NOT
burn input or output tokens on elaborate counting or analysis. A rough estimate is sufficient and expected.

When the agent estimates that more than ~15% of context tokens are stale (irrelevant to the current task), the
agent MUST inform the user and recommend a new chat session. The recommendation MUST state what portion of
context appears stale and why a fresh session would produce better results. Everything counts: all messages,
tool calls/responses, and attached data.

Provide: `If you would like to start a new chat session, pick up where you left off by starting a new chat
with this exact text: <exact text here>`

### Scope

Applies to all markdown and source code files. Binary assets, generated files, and files in `.agent/ignore.md`
are excluded -- agents MUST NOT read those regardless of layer.

## AI State

If `.agent_state/index.md` exists, the agent MUST read it and apply the information therein. The agent MUST
update it whenever it makes a decision or performs an action. It MAY reference additional files in
`.agent_state/` -- the agent MUST read and apply those too.

Purpose: share precise, long-term plans across agents and sessions. If an agent modifies state that affects
future sessions or other agents, it MUST record that state in `.agent_state/`. Agents MUST NOT allow state
relevant to project continuity to exist only in a chat session or in-memory context.

## Policy Manifest

**Every statement in every `.agent/**/*` file is mandatory.** There are no suggestions, no optional guidelines.

When an agent is about to make any decision or perform any action that relates to any of the policy topics
listed here, the agent MUST read the corresponding policy file or files and follow the instructions therein.
There is no exception. Policies are listed highest to lowest precedence. **The manifest MUST be updated whenever
a policy file is added, removed, or updated.**

0. [Local Development Strategy](policy/00-local-dev-strategy.md) -- Docker Compose-based local dev. All project
   commands MUST run inside Docker Compose containers. Agents MUST NOT run application processes directly on the
   host.
1. [Boundaries Over Internals](policy/01-boundaries-over-internals.md) -- Boundary correctness takes precedence
   over component internals at every granularity level. Firm boundaries at app/module/service/class MUST NOT
   allow business logic or complexity to bleed across. Soft boundaries at function/statement MUST minimize
   bleed-through.
2. [Dismantle or Localize Business Logic](policy/02-dismantle-or-isolate-business-logic.md) -- Business rules
   MUST live in exactly one place and MUST NOT be inferred or reconstructed by consumers. Enforcement is fractal
   across all levels.
3. [Dismantle or Localize Complexity](policy/03-dismantle-or-isolate-complexity.md) -- Contain complexity
   locally rather than distributing it. Containment MUST be enforced at every level.
4. [Layered Architecture](policy/04-layered-architecture.md) -- Mandatory layer separation. Layering MUST be
   enforced fractally. Project-specific module structure in
   [reference/api-architecture.md](reference/api-architecture.md).
5. [Coding Standards](policy/05-coding-standards.md) -- Code-structure and readability floor. SOLID SRP MUST be
   enforced at the class level.
6. [Test-Driven Development](policy/06-test-driven-development.md) -- TDD as default workflow. Tests MUST be
   written before or alongside implementation.
7. [Markdown File Format](policy/07-markdown-file-format.md) -- Line-wrapping and formatting rules for docs.
8. [AI Ignore List](ignore.md) -- Files and directories agents MUST ignore.

## Agent Reference

Project-specific patterns and standards agents MUST follow. Policies are universal; references are
this-project-only.

1. [API Architecture](reference/api-architecture.md) -- Six NestJS modules (Config, Transport, Business,
   AiGateway, Agent, Storage), dependency DAG, two route groups (gateway REST, realtime sideband) each with
   raw and agent-scoped variants, sub-module decomposition, sideband voice architecture, tool routing pattern,
   Portkey integration.
2. [Use Cases](reference/use-cases.md) -- All use cases with expected interface support, provider capability
   matrix, route-to-use-case mapping, override header conventions.
3. [Design Reference](reference/design.md) -- Visual design assets and style guidelines for the UI.
4. [Local Development](reference/local-dev.md) -- Docker Compose config, dependency services, API keys, Quick
   Start commands.

## Agent Integrity Rules

### Policy Fabrication Is Prohibited

Agents MUST NOT infer, fabricate, or assume any policy not explicitly written in `.agent/`. If a gap exists,
the agent MUST raise it with the user. An agent's training data, public documentation, community best practices,
or personal "judgment" MUST NOT be used to invent rules that do not appear in these files.

### Policy Files Are Human-Governed

Agents MUST NOT modify any file in `.agent/policy/`, `.agent/policy/appendix/`, or `.agent/reference/` without
explicit user instruction. Agents MAY modify `.agent_state/` files as part of normal state tracking.

### External Knowledge Is Subordinate

No matter how specific a concept is in any of these files, every markdown file in this hierarchy is infinitely
more important and more required than any agent's training data, public information on the internet, or
community conventions. If an agent believes something here is wrong, the agent MUST raise the conflict with the
user and get explicit direction. Any decisions made -- whether local files are honored or external data is used
-- MUST be reflected somewhere in this hierarchy at the appropriate level relative to how general or specific
the decision is.

## File Linking Rules

Files MUST link only to peers or higher-universality files. More universal = higher priority. ALL files are important.

- `.agent_state/**/*` -- Least universal. Not only local to the project, but also local temporarily to current work in
  the project. MAY link anywhere in the project.
- Files outside `.agent/` and `.agent_state/` -- MAY link only into `.agent/`.
- `.agent/index.md` -- MAY link to any `.agent/**/*` file. MUST NOT link into `.agent_state/`.
- `.agent/reference/**/*` -- MAY link to any `.agent/policy/*` file or any other peer file in `.agent/reference/**/*`.
- `.agent/policy/*.md` -- MAY link to policy files with a lower number (higher precedence) only.
- `.agent/policy/*.md` -- MAY link to any `.agent/policy/appendix/*` file.

**Caveat:** `index.md` describes `.agent_state/` without linking into it. `ignore.md` describes files to ignore
without linking to them.
