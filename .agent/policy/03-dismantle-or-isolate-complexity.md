# Dismantle or Localize Complexity

**Policy Class:** Required

## Statement

When complexity is unavoidable, contain it locally rather than distributing it across the system. This applies at every
layer: organization-wide architecture, internal service design, data pipelines, individual codebases, UX/UI Design, and even
within a single function in code.

## What This Means

Every system has complexity. The question is never "can we eliminate complexity?" but "where does this complexity live?"

When complexity is local — contained within a single service, module, or team boundary — it can be understood by the
people who own it, tested in isolation, and replaced without coordinating across the organization. When complexity is
global — spread across services, shared libraries, or cross-team contracts — it becomes a tax that every team pays
whether they realize it or not.

The instinct to centralize is strong because it *looks* like simplification. "If we build this once and everyone uses
it, we've reduced duplication." That's true in theory. In practice, centralization creates a dependency that every
consuming team must now understand, track changes to, and coordinate around. The centralized component becomes a
bottleneck for releases, a single point of failure, and a source of "spooky action at a distance" when a change in one
consumer's use case forces changes that ripple to every other consumer.

Local complexity means each team carries a slightly heavier load within their own boundary, but they carry it on their
own terms and on their own schedule. A team that owns its own configuration loading, its own retry logic, its own data
transformation — that team can move independently. The cost of local duplication is linear: each team pays once. The
cost of global coupling is combinatorial: each new consumer multiplies the coordination cost for every other consumer.

## Splitting Hairs

**Scenario 1: "If we centralize this utility, every team benefits."**

**What seems right:** A platform team builds a shared HTTP client library with retries, timeouts, and circuit breakers
baked in. Every service team implements its own version with varying quality, so the centralized library appears to
raise the floor.

**What is actually right:** Every service now depends on the library's release cycle. When Service A needs a custom
timeout for a slow downstream dependency, they either fork the library, request a feature, or work around it. The
principle says: unless that shared library is so stable and so narrowly scoped that teams never think about it, keep the
implementations local. Provide a *reference implementation* teams can copy and adapt — not a dependency they must
consume.

**Open-source lens:** If this utility really is generic infrastructure help, we must be able to imagine open-sourcing
it without exposing organization-specific business decisions. If we cannot, then the library is probably carrying hidden
domain behavior and creating both business-logic bleed and global complexity at the same time. The same test applies to
other "shared technical" layers such as low-level data-store wrappers, shared data catalogs, and message-bus helper
packages that claim to be generic while quietly encoding organization-specific meaning.

**Depth lens:** The deeper and wider a shared technical layer sits beneath human-facing or public-facing interfaces, the
less acceptable it is for that layer to carry organization-specific behavior. Use the shortest path to a UI, API, or other
public surface as the practical measure. By the time a shared layer is several hops below the surface and consumed
across
many services or interfaces, its complexity must be generic enough that the open-source question has a strong chance of
passing. If it does not, then both the business logic and the complexity are living too deep in the stack.

**Scenario 2: Shared database views across teams.**

**What seems right:** Two teams need the same user data, so a shared database view eliminates "duplication" of the
query logic and ensures both teams always see consistent results.

**What is actually right:** Both teams are now coupled to the same schema, the same database instance, and the same
performance characteristics. When Team A needs a new column, they must coordinate with Team B. When the underlying table
schema changes, both teams break simultaneously. Each team must have its own read model, populated by events or API
calls, even if the data looks identical today. The duplication is the insulation.

**Scenario 3: Centralized feature flags vs. per-service flags.**

**What seems right:** A centralized feature flag service allows organization-wide coordination — flip one flag and every
service responds. That's powerful for launches and enables instant rollbacks across the system.

**What is actually right:** Every service now has a runtime dependency on the flag service. If the flag service goes
down, what happens? If a flag evaluation is slow, every service slows down. Feature flags must be fetched and cached
locally at startup or on a polling interval, not evaluated via synchronous calls at request time. The central system is
the source of truth, but the local cache is the runtime dependency.

**Scenario 4: Centralized config service replacing environment variables.**

**What seems right:** A centralized config service replaces env var injection — apps pull config from a single service
at startup, using env vars only to locate the config service. This creates a single source of truth for all
configuration, making it easier to audit, update, and enforce consistency.

**What is actually right:** This replaces one simple mechanism (env vars injected at deploy time) with a complex one
(network dependency at startup, authentication, caching, failure modes if the config service is down). Env vars are
already local, already isolated, already decoupled. Replacing them with a service call adds global complexity for
marginal benefit. The principle says: env vars are already localized complexity done right — each service reads its own
configuration at its own boundary without depending on another system being available.

**Scenario 5: When centralization IS the right call.**

**What seems right:** Any form of centralization violates this principle and should be avoided, even for infrastructure
primitives like messaging.

**What is actually right:** A well-designed message bus is an example of centralization that works. The abstraction is
stable, the interface is narrow (publish/subscribe), and consumers don't need to understand the bus's internals. The bus
doesn't leak implementation details. Teams interact with it through a contract that almost never changes. This is the
bar for acceptable centralization: the abstraction must be so stable that consuming teams effectively forget it exists.
If teams have to "keep up" with the centralized component, it has failed. Furthermore, a well-abstracted message bus
allows producers and consumers to publish their own channels and message schemas, further enabling autonomy while also
preserving the operational benefits of a unified messaging infrastructure.

**Open-source lens:** If the message-bus layer, shared event taxonomy, or catalog package cannot be open-sourced without
revealing organization-specific decision logic, then the abstraction is not as generic as it claims to be. In that case,
the organization is centralizing hidden business meaning, not just shared infrastructure.

## Values This Principle Reflects

- **Stability** — Local complexity limits blast radius. A failure or change in one team's local implementation doesn't
  cascade to others.
- **Ownership** — When complexity is local, the owning team has full authority and full responsibility. There is no
  ambiguity about who fixes it.
- **Clarity** — Local complexity is visible to the people who need to see it and invisible to everyone else. Global
  complexity forces everyone to carry cognitive load they didn't ask for.
- **Long-Term Sustainability Over Short-Term Optics** — Centralizing looks clean on an architecture diagram today.
  Local ownership keeps the system maintainable for years.
- **User Impact Over Ego** — The desire to build "the one library to rule them all" often serves the builder's
  ego more than it serves user-facing stability.
