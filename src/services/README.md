# Services

All business logic should be in a service module, or multiple service modules. Start with the existing single service
module, and expand to more if complexity justifies breaking up the modules. Typically creating multiple services within
the single service module is sufficient for a properly sized/scoped microservice.

There is an example service already with a mock search function.

## Organization

All service specific files must be contained in the corresponding service directory. That directory will have its own
service.ts, types,ts, etc. files. See example service for a clean demonstration of this pattern.