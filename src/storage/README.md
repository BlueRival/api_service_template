# Storage

All storage modules should go in this directory. We should separate storage types with their own module: Mongo, Redis,
ElasticSearch, Postgres, etc.

We should implement storage services, similar to how we have business services in the services module. Each storage
service can decide how it saves things, where it saves things, etc. No business logic can be in storage services.

Reusable patterns should be implemented in abstract classes, and then extended by specific storage services.
