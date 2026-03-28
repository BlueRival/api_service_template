# Providers

If we have external integrations, they should go in the providers module folder. Providers are translators between
internal business logic and the semantics of external systems we interface with. `src/services` must be able to "think"
100% in terms of our internal data structures, business logic, etc. If that internal "language" must be translated into
something specific for a specific external service, then that translation MUST go into a provider service module.

The provider module MUST:

- Be the only place where any external dependency–specific knowledge is held.
- This includes API semantics, authentication, error handling, schema validation, etc.
- Absolutely under no circumstances MUST provider-specific semantics be propagated up to the services layer where
  internal business logic lives.

Furthermore, in the event that there are multiple providers for a specific function. For example, there are multiple
vendors that provide AI analysis of text, all of those provider modules MUST implement the same TypeScript interface,
such that they can be used interchangeably by any of the services modules. This is a key tenet of SOLID.

**Important:** These providers are not to be confused with NestJS providers as defined in a NestJS module. In both
cases, the concept of "providers" does refer to an external thing that provides a service to an internal thing. But in
the context of this directory, providers are things external to the codebase that provide services to the codebase,
whereas NestJS providers are just different modules within the codebase that provide a service to another module in the
same codebase. So, we can think of this providers directory as a collection of a very specific class of NestJS
providers. These providers in this directory happen to reach out to external systems, as opposed to other NestJS
providers that just get their work done within the code. The reason for the distinction manifesting in this dedicated
directory is that external providers need the translation described earlier in this file. Putting this code in a
dedicated directory makes a clear delineation for engineers that all of this code is "border" code that needs to be
carefully considered as it is potentially fragile integration points.
