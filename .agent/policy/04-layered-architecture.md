# Layered Architecture

## Rule

All code MUST be organized into clearly separated layers. Each layer has a single responsibility and communicates
with adjacent layers through narrow interfaces. Layers MUST NOT bypass another to reach a non-adjacent layer.
Layering MUST be enforced fractally -- within each layer, sub-layers and internal boundaries follow the same rules.

## Required Layers (Minimum)

This is a floor, not a ceiling. As complexity grows within any layer, decompose into sub-layers or sub-modules.

## Minimum Layers

The minimum layers that EVERY system MUST have:

Transport: The layer that handles how outside information comes in and triggers action within the system. This could be
HTTP service, a timer layer that triggers scheduled tasks, network socket, etc. Transport layer handles authentication.
The transport layer may expose middleware framework to the business logic to facilitate intermediate business logic via
middleware hooks. In this sense, the transport layer is unwrapping parts of the transport at a time, and handing that
off to the business logic piece by piece. For example, transport unwraps security tokens and exchanges those for
identity object with business logic middleware. Transport then unwraps action and hands that to business logic for
authorization. Transport then hands off actual request/event/trigger/etc to business logic if authorization passed.
Transport MUST contain zero business logic. Transport MUST NOT know where data is stored or which external provider
fulfills a capability.

Business Logic: This is the layer that connects the transport. The transport unwraps transport specifics, and hands off
the stream, event, payload, etc. to the business logic. Business logic performs all routing and applies other assembly
work and decisioning around business logic only. Business logic MUST NOT know which transport delivered the request or
whether a response is streamed or buffered. For streaming, business logic MUST work with async iterables/observables
without knowing transport, source, or destination.

Storage/Providers/Transformations/etc: At least one additional layer for actually handling the last mile of processing
of the business logic's work. Business logic uses another layer to interface with storage, make requests into external
service providers, consume or publish to message bus, etc. Each integration MUST be behind an interface (port).
Business layer MUST depend on the abstraction, not the implementation.

Config: Config is its own layer. Every bit of code can access config layer directly. The smallest unit of code that
makes sense to pull its own config is any class that has internal state AND methods. Pure container classes MUST NOT
pull state. Pure method classes MUST NOT pull config. Any abstraction that uses a class for encapsulating internal
state AND action via methods can pull and store config internally. Functions, objects (that aren't classes that can pull
config), etc. MUST all have their config injected by an approved class.

## Mapping / DTO Boundaries

No layer MUST force its data shape onto another. When data crosses a layer boundary, mappers MUST translate
between layer-specific shapes. Mappers live at boundaries and are the only code that knows both shapes.

## Fractal Decomposition Within Layers

Each layer MUST enforce internal boundaries with the same rigor as cross-layer boundaries:

- A service accumulating rules from multiple sub-domains MUST be split into focused sub-services behind
  interfaces.
- A class doing more than one reasonable thing MUST be restructured as a container composing smaller classes.
- A complex function MUST extract sub-operations into well-named helpers. The parent function MUST read as a
  high-level narrative.
