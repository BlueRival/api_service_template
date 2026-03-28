# Boundaries Matter More Than Components

## Statement

Clear ownership boundaries are more important than internal implementation details.

## What This Means

Most system failures — outages, data inconsistencies, integration bugs, team conflicts — don't happen inside components.
They happen at the seams: the places where one team's service talks to another team's service, where one data domain
leaks into another, where one deployment's timing collides with another's assumption. A beautifully designed service
that shares a database with another team is more fragile than a messy service that communicates through a well-defined
API contract.

Highly coupled systems create a domino effect: a change in one service breaks several others, and a deployment in one
team requires coordination with multiple others. Governance rejects that state. The required operating model is clear
ownership boundaries strong enough that teams can change what they own without dragging unrelated teams into the work.

A boundary is any point where one unit of ownership ends and another begins. Between microservices, between teams,
between engineering and business units, between a service and a vendor. At every one of these points, the quality of the
boundary — how clear the contract is, how narrow the interface is, how independently each side can change — determines
the system's long-term health more than the quality of the code on either side.

**True autonomy requires true boundaries.** Engineering must have a reasonable amount of autonomy from the business
unit, and teams must have autonomy from each other. That autonomy is only possible when boundaries are respected. If the
business can reach into engineering's "interior" or if Team A can reach into Team B's "interior," autonomy vanishes and
the coupling grows.

Think of boundaries as the system's immune system. When boundaries are clean, problems are contained. A bug in Service A
stays in Service A. A schema change in Team B's database doesn't break Team C's queries. A vendor outage affects the
adapter layer, not the business logic. When boundaries are blurred, problems spread. Shared databases, shared code
libraries with behavioral coupling, implicit contracts encoded in message formats — these are holes in the immune system
that allow failures to metastasize.

## Splitting Hairs

**Scenario 1: Shared database "for efficiency."**

**What seems right:** Two teams own services that need overlapping user data. Sharing a database is faster than API
calls, eliminates data duplication, and enables transactions across both datasets.

**What is actually right:** The shared database means both teams are coupled to the same schema, the same migration
schedule, the same performance characteristics, and the same failure mode. When Team A needs to add a column, they must
coordinate with Team B. When the database has a performance issue, both services degrade. Each team must own its own
data store and communicate through APIs or events. Yes, some data is "duplicated" — that duplication is the boundary's
insulation, and it's far cheaper than the coordination cost of shared ownership.

**Scenario 2: Internal boundaries within a service.**

**What seems right:** "Boundaries" only applies to service-to-service communication. Within a single service owned by
one team, shortcuts like a controller querying the database directly are fine since there's no cross-team coordination
risk.

**What is actually right:** Within a single service, the separation between the HTTP controller, the business logic
layer, and the data access layer is a boundary. When a controller directly queries the database — skipping the service
layer — it violates an internal boundary. The controller now depends on the database schema, business rules get
scattered across layers, and changing the data model requires changing the HTTP layer. The principle applies fractally:
wherever there is an ownership distinction — even within one team's codebase — the boundary matters.

**Scenario 3: "But we're all one team, so boundaries don't matter."**

**What seems right:** Since one team owns all three microservices, strict API contracts between them are unnecessary
overhead. The team can share types, call internal methods, even share a database without coordination risk.

**What is actually right:** This works until the team grows and splits, or until one of the three services is handed to
a different team, or until the services need to deploy on different schedules. Boundaries designed for today's team
structure are fragile. Boundaries designed for *organizational change* are durable. The principle says: treat every
service boundary as if a different team might own the other side next year, because they might.

**Scenario 4: The BFF that crosses boundaries.**

**What seems right:** A BFF that queries Service B's database directly instead of using Service B's API is pragmatic —
it's faster, and the BFF's entire job is to aggregate data efficiently for the UI.

**What is actually right:** The BFF's job is orchestration at the boundary. If the BFF queries Service B's database
directly, it punctures the boundary — Service B can no longer change its schema without coordinating with the BFF team.
The BFF must use Service B's API, even if it's slower, because the API *is* the boundary and the boundary is what keeps
both teams independent.

**Scenario 5: Microservice with unified frontend.**

**What seems right:** Team A owns UI A1 (a unified legacy frontend). Team B builds microservice B1 with its own backend
API and self-contained frontend component. A new design blends elements of B1's component into multiple parts of A1's
UI. This seems like good UX integration — a cohesive experience that doesn't feel like separate systems stitched
together.

**What is actually right:** Blending B1's frontend logic across A1's codebase forces B1's component to be scattered
through A1's frontend — violating the boundary. Either B1's component is embedded as an isolated widget (iframe, web
component, micro-frontend) that A1 hosts but does not modify, or B1's team rebuilds the needed experience natively
within A1's codebase, accepting that A1's team now owns that code. What cannot happen is B1's logic living half inside
its own component and half scattered through A1's frontend — that's a boundary violation.
