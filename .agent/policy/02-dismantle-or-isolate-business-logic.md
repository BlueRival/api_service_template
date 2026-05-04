# Dismantle or Localize Business Logic

## Rule

Business rules MUST live in exactly one place -- the service/domain layer that owns that concern. Other layers
MUST receive the result of a business rule, not the ingredients to re-derive it. This rule MUST be enforced at
every level of granularity: module, service, class, function, statement.

## Definitions

- **Business logic:** Any rule encoding a decision about application behavior (e.g., "active subscription
  required for access," "standard session = 30 minutes").
- **Business logic leakage:** A non-domain layer contains conditionals that combine domain fields to determine
  behavior. Every layer that reconstructs a business rule must change when the rule changes, but lacks test
  coverage, domain context, and awareness that it implements a business rule.

## Where Business Logic MUST Live

Service/domain layer only. MUST NOT live in: controllers, route handlers, repositories, UI components, utility
functions, mapping/DTO layers, or factory construction logic (factories wire; they MUST NOT decide).

When business logic is found in the wrong layer, agents MUST move it inward toward the service/domain layer --
MUST NOT move it outward toward transport, UI, or data access.

## Enforcement at Every Level

1. **Module** -- Business logic MUST NOT leak from the business/domain module into transport, storage, agent,
   or config modules.
2. **Service** -- Each service MUST own its specific domain rules. One service MUST NOT reconstruct another
   service's business logic by inspecting raw data and re-deriving decisions.
3. **Class** -- A class that contains business logic MUST do one reasonable thing. If it accumulates rules from
   multiple concerns, it MUST be decomposed.
4. **Function** -- A function encoding a business rule MUST own that rule completely. Callers MUST NOT need to
   call multiple functions in a specific sequence and combine results to reconstruct a business decision.
5. **Statement** -- A single statement MUST NOT encode multiple business rules. Agents MUST decompose into named
   intermediates or extract each condition into a well-named helper.

## Decomposition Under Load

The more business logic a unit contains, the more it MUST be broken down:

- A service with many business rules MUST be split into focused sub-services behind interfaces, composed by a
  thin orchestrator.
- A class with many decision paths MUST be split into strategy or handler classes, wired by the parent.
- A function with many conditionals MUST extract each into a named predicate or decision function.
- Even when business logic cannot be fully isolated between methods of a class, that class MUST still do one
  reasonable thing -- statable in one short sentence without "and."

## Extraction Test

> Could this function/class be used by any feature without carrying feature-specific business decisions?

If no: it contains disguised business logic that MUST be moved to the appropriate service. This test applies to
internal code that claims to be generic: repository helpers, shared validators, event formatters, config
accessors with business defaults.

## Decision Rules

| Situation                                          | Correct Action                                                     |
|----------------------------------------------------|--------------------------------------------------------------------|
| Controller checks fields to derive eligibility     | Service MUST return computed result (e.g., `isBookingEligible()`)  |
| Route handler maps domain codes to categories      | Service MUST provide canonical category in response                |
| Helper requires callers to interpret enum values   | Service MUST expose decision method (e.g., `checkAccess(userId)`)  |
| Repository returns broad dataset for caller filter | Repository MUST provide targeted query; filtering in service layer |
| Template formats domain-specific data              | Service MUST provide display-ready values; UI does structural only |
| Function combines three domain conditions          | MUST extract each into named predicate; caller reads as sentence   |
| Class grows to own rules from two domains          | MUST split into two classes; compose via orchestrator              |
