# Dismantle or Localize Business Logic

## Statement

Business rules must live in explicit, well-defined boundaries and must not be inferred or reconstructed by consumers.

## What This Means

Business logic is any rule that encodes a decision about how the business operates. "A user must have an active
subscription to access the service" is business logic. "If the session type is 'standard,' the duration is
30 minutes" is business logic. These rules must live in exactly one place — the service or module that owns that domain
— and consumers must receive the *result* of the rule, not the ingredients to re-derive it.

The danger is subtle. A downstream service receives an event payload with fields like `session_type`,
`subscription_status`, and `user_category`. If that downstream service contains an `if` statement that combines those
fields to determine behavior, it has reconstructed business logic. It doesn't matter that the downstream team thinks of
it as "just data routing." The moment their code must understand the *meaning* of field combinations — not just their
types and values — business logic has leaked across the boundary.

This leakage creates a specific, measurable problem: when the business rule changes, every service that has
reconstructed it must also change. But unlike the owning service, those downstream services have no test coverage for
the rule, no domain expert reviewing the change, and often no awareness that they're implementing a business rule at
all. The result is inconsistent behavior across the system, discovered in production, debugged across team boundaries,
and fixed with patches that make the leakage worse.

Big Data was partly an example of dismantling business logic — it emerged when the cost to decide whether to keep data
exceeded the cost to just keep everything forever. The decision logic (business logic about what was valuable) was
dismantled and moved to query time. This is instructive: sometimes isolation means the logic doesn't disappear, it
migrates to a different point in the pipeline where it can be applied with more context.

### Open-Source Litmus Test

For low-level utilities, reusable packages, shared libraries, transport adapters, data-store abstractions, shared
catalogs, message-bus layers, and other broadly reusable technical components, use this litmus test:

> **Could we open-source this today, exactly as it is, without leaking business logic about the organization?**

If the honest answer is no, then the component probably contains organization-specific business rules, domain decisions, or
policy behavior that should not be living in a broadly reusable technical layer.

This is not a universal test for every application or service. Many product and domain systems are inherently specific
to the organization. The test is for the places that *look* generic or reusable. If a thing claims to be generic but cannot be
open-sourced without exposing organization-specific decision logic, then it is not actually generic. It is business logic in
disguise.

This includes low-level shared surfaces that teams often misclassify as "just infrastructure," such as:

- shared data-store abstractions
- shared data catalogs or canonical lookup packages
- message-bus channel definitions or event taxonomies
- shared transport adapters

If those layers encode organization-specific decisions about what data means, which messages matter, which states are
valid, or how a downstream consumer should behave, they are no longer just infrastructure. They are carrying business
logic and should be treated that way.

### Depth Heuristic For When This Test Applies

One practical way to judge when this litmus test matters is **distance from the nearest human-facing or public-facing
interface**.

Use the **shortest path**, not the average path.

In large systems, especially event-driven ones, a component may sit on multiple paths at once. The relevant question is:

> **What is the shortest path from this thing to a UI, API, or other human/public-facing interface?**

The closer a component is to the surface, the more likely it is to contain legitimate business-specific "secret sauce."
The deeper it is, the more generic it must become.

Practical rule of thumb:

- **0-2 levels deep:** Usually too close to the surface for the litmus test to be decisive on its own. Business-specific
  behavior is often still expected here.
- **3-4 levels deep:** The open-source question starts to matter strongly. The component may still carry some domain
  fit,
  but it should be getting noticeably more generic.
- **5+ levels deep:** The component should generally meet an open-source standard. At that depth, hidden
  organization-specific
  business logic is a strong sign that the architecture is pushing the wrong meaning into the wrong layer.

In plain language:

- if it is deep enough, make it open-sourceable
- if it is used in parallel broadly enough, make it open-sourceable
- if it absolutely needs business logic, move that logic back toward the edge of the onion, closer to the human-facing
  or
  public-facing boundary where that business meaning actually belongs

Example vertical stack:

- UI
- BFF
- API
- Database Connector
- Database

In a stack like that, the database schema or connector may already be far enough from the surface that they should look
generic enough to survive the open-source question.

Example horizontal spread:

- UI1, UI2, UI3
- BFF
- API1, API2, API3
- Database Package, Log Package, Config Package
- Database, Log Collector, Config Service

When a lower layer is consumed this broadly, the standard rises quickly. Even if one path is shorter than another, wide
horizontal reuse is a signal that the shared lower layer should be extremely generic and should not carry
organization-specific
decision logic.

If you do **not** want a low-level thing to meet an open-source standard, there are only a few honest options:

- move it closer to the surface by removing layers above it
- reduce its horizontal reuse so it is no longer a broadly shared technical layer
- move the real business decision back toward the edge and leave the lower layer generic

What you should **not** do is leave it deep and widely shared while also letting it carry hidden organization-specific
business meaning.

This heuristic does not replace the core rule: at boundaries, business logic must never leak. The litmus test is about
how generic the internals of a low-level shared thing must be.

## Splitting Hairs

**Scenario 1: "We're just passing through the data."**

**What seems right:** A reporting service receives session events and writes them to an analytics database. The team
says they're not implementing business logic — they're just storing data. Their ETL pipeline maps `session_type`
values to human-readable categories for dashboards, which is just data formatting.

**What is actually right:** That mapping *is* business logic. If the source service adds a new session type, the
reporting pipeline silently drops it into an "Unknown" bucket until someone notices and updates the mapping. The source
service should emit the canonical category as part of the event payload. The reporting service should never need to
interpret or map domain-specific codes.

**Scenario 2: Data transformation vs. business rule interpretation.**

**What seems right:** A BFF receives a user record and transforms it for a mobile UI — renaming fields, flattening
nested objects, converting timestamps, and checking `subscription_status` and `session_date` to decide whether to show
a "Book Now" button. This all feels like the BFF doing its job of adapting data for the frontend.

**What is actually right:** Renaming fields, flattening objects, and converting timestamps is data *transformation* —
structural changes that don't require understanding domain rules. But checking `subscription_status` and `session_date`
to derive booking eligibility crosses into business rule interpretation. The API that serves user data should
include a computed field like `booking_eligible: true/false`. The BFF displays it; it doesn't derive it.

**Scenario 3: Shared enums that encode hidden rules.**

**What seems right:** Sharing a `SubscriptionType` enum with values like `PREMIUM`, `BASIC`, `TRIAL`, `FREE`
across services is just sharing a data type. It's clean, strongly typed, and promotes consistency.

**What is actually right:** If consumers need to know that `PREMIUM` and `TRIAL` require different access
checks, and that `FREE` skips certain features entirely, then the enum is a carrier of business rules disguised as a data
type. The service that owns subscription logic should expose operations like `checkAccess(userId)` that return
results — not raw enum values that consumers must interpret.

**Open-source lens:** If this enum package were published publicly, would it still read like a generic data type, or
would it obviously encode organization-specific business decisions? If it encodes the business decisions, it belongs closer
to
the owning domain.

**Scenario 4: "But it's more efficient to let consumers filter."**

**What seems right:** Publishing a firehose of events and telling consumers "just filter for what you need" is efficient
and flexible. Producers don't need to anticipate every consumer's needs, and consumers can evolve independently.

**What is actually right:** Filtering by event type is structural and fine. But if consumers must filter by combinations
of fields that encode domain meaning (e.g., "only process events where `status` is `ACTIVE` and `source` is
`INTERNAL`"), they are now dependent on the producer's domain model. The producer should publish targeted event types
that already encode the domain decision — emit `UserActivated` instead of a generic event that consumers must
decode.
