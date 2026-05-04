# Boundaries Over Internals

## Rule

Clear boundaries between units of responsibility MUST take precedence over internal implementation details at
every level. Boundary quality -- contract clarity, interface narrowness, independent changeability -- determines
long-term codebase health more than code quality on either side.

## Definitions

- **Boundary:** Where one unit of responsibility ends and another begins. Boundaries exist at every level:
  application, module, service/component, class, function, statement.
- **Boundary violation:** Direct access to another unit's internals, shared mutable state, or implicit
  contracts encoded in data structures.

## Boundary Levels

Boundaries MUST be enforced fractally -- at every level, not just module or service.

### Firm Boundaries (business logic and complexity MUST NOT bleed across)

1. **Application** -- Each app MUST own its domain entirely. No application MUST reach into another's internals,
   databases, or internal APIs.
2. **Module** -- Each module MUST own its internal state and MUST communicate through explicit interfaces only.
   No module MUST access another module's internal services, types, or data structures directly.
3. **Service/component** -- Each service MUST encapsulate one area of concern. No service MUST reach into
   another's private methods, internal state, or implementation details.
4. **Class** -- Each class MUST do one reasonable thing (see policy 05 SRP definition). No class MUST combine
   unrelated concerns even when those concerns are part of the same feature.

### Soft Boundaries (MUST minimize bleed-through)

5. **Function** -- Each function MUST do one thing. Business logic MUST NOT be split across functions that
   require specific call sequences. The orchestrating function MUST own the decision; it delegates only
   mechanical subtasks.
6. **Statement** -- Each statement MUST encode at most 1-2 decisions. Complex lines MUST be decomposed into
   named intermediates or extracted into well-named helpers.

## Requirements

1. Each module MUST own its internal state. Modules MUST communicate through explicit interfaces only.
2. Agents MUST prefer data duplication across module boundaries over shared mutable state. The coordination cost
   of shared internals always exceeds the cost of duplicated data.
3. Boundaries MUST apply fractally: app, module, service, class, function, and statement levels. A controller
   MUST NOT query the database directly, bypassing the service layer. A function MUST NOT encode three business
   rules in a single ternary expression.
4. Agents MUST treat every boundary as if a different person or agent will own the other side next month.
5. Orchestration layers MUST use a module's public interface, never its internals.
6. The more business logic or complexity a unit contains, the more aggressively it MUST be decomposed. High
   complexity is a signal that boundaries are missing, not that the unit is inherently large.
7. When a unit does too much, it MUST be restructured as a container composing smaller units through interfaces.

## Decision Rules

| Situation                               | Correct Action                                                         |
|-----------------------------------------|------------------------------------------------------------------------|
| Two modules need overlapping data       | Each MUST own its copy; communicate through interfaces                 |
| Controller needs DB data                | Controller -> service -> data access; no layer skipping                |
| Orchestrator needs module internals     | MUST use public interface only                                         |
| Class does two unrelated things         | MUST split into two classes, each behind its own interface             |
| Function encodes three business rules   | MUST extract each into named function; caller orchestrates             |
| Single line is hard to read             | MUST decompose into named intermediates or extract a descriptive helper |
| Service is growing large                | MUST extract sub-concerns into classes behind interfaces; original     |
|                                         | becomes thin coordinator                                               |
