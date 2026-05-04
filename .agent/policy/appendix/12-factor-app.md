# The 12-Factor App

Source: [https://12factor.net/](https://12factor.net/)

A methodology for building SaaS apps with declarative setup, clean OS contracts, maximum portability, dev/prod
parity, and horizontal scalability.

## The Twelve Factors

1. **Codebase** -- One codebase in version control, many deploys. Multiple codebases = distributed system.
2. **Dependencies** -- Explicitly declare and isolate all dependencies via manifest (e.g., `package.json`).
   Never rely on implicit system-wide packages.
3. **Config** -- Store config (credentials, per-deploy values) in environment variables. Not in code or config
   files grouped by environment name.
4. **Backing Services** -- Treat databases, caches, queues, SMTP, etc. as attached resources accessed via
   URL/credentials in config. Swappable without code changes.
5. **Build, Release, Run** -- Strictly separate stages. Build = executable bundle. Release = build + config.
   Run = launch processes against a release. Releases are immutable.
6. **Processes** -- Execute as stateless, share-nothing processes. Persistent data in backing services only.
7. **Port Binding** -- Export services by binding to a port. App is self-contained; no runtime webserver
   injection.
8. **Concurrency** -- Scale out via the process model. Different process types for different workloads.
9. **Disposability** -- Fast startup, graceful shutdown on SIGTERM. Processes are disposable.
10. **Dev/Prod Parity** -- Minimize gaps in time, personnel, and tools between dev and production.
11. **Logs** -- Treat logs as event streams written to stdout. Do not manage log files.
12. **Admin Processes** -- Run admin tasks (migrations, consoles) as one-off processes in the same environment
    and release as the app.
