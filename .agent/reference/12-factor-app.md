# The 12-Factor App

The 12-Factor App methodology is a methodology for building software-as-a-service apps that:

-   Use **declarative** formats for setup automation, to minimize time and cost for new developers joining the project;
-   Have a **clean contract** with the underlying operating system, offering **maximum portability** between execution
    environments;
-   Are suitable for **deployment** on modern **cloud platforms**, obviating the need for servers and systems
    administration;
-   **Minimize divergence** between development and production, enabling **continuous deployment** for maximum agility;
-   And can **scale up** without significant changes to tooling, architecture, or development practices.

Source: [https://12factor.net/](https://12factor.net/)

The twelve factors:

### I. Codebase
**One codebase tracked in revision control, many deploys**
There is only one codebase (e.g., a Git repo) for a 12-factor app. If there are multiple codebases, it’s not an app;
it is a distributed system, and each component in the system is an app that can individually comply with 12-factor.
Multiple apps sharing the same code is a violation of twelve-factor. The solution is to factor shared code into
libraries which can be included through the dependency manager. There will be many deploys of the app (e.g., dev,
staging, production), but each deploy is a running instance of the same codebase, even if different versions are
active in different environments.

### II. Dependencies
**Explicitly declare and isolate dependencies**
A 12-factor app never relies on the implicit existence of system-wide packages. It declares all dependencies,
completely and exactly, via a dependency declaration manifest (e.g., `package.json` for Node, `Gemfile` for Ruby).
Furthermore, it uses a dependency isolation tool during execution to ensure that no implicit dependencies "leak in" from
the surrounding system (e.g., `virtualenv` for Python, `npm install` into a local `node_modules`). This isolation
guarantees that the app behaves identically regardless of the host it’s running on.

### III. Config
**Store config in the environment**
Anything that is likely to vary between deploys (staging, production, developer environments) is configuration. This
includes database handles, credentials for external services, and per-deploy values like the canonical hostname.
12-factor apps store configuration in environment variables. Unlike configuration files (e.g., `config.json`,
`settings.yml`), environment variables are easy to change between deploys without changing code and are less
likely to be accidentally checked into the code repository. The app should not group these into "environments"
(e.g., "staging," "production"); instead, each variable should be managed independently.

### IV. Backing services
**Treat backing services as attached resources**
A backing service is any service the app consumes over the network as part of its normal operation, such as databases
(MySQL, CouchDB), messaging/queueing systems (RabbitMQ, Beanstalkd), SMTP services (Postfix), and caching systems
(Memcached). The 12-factor app treats these as attached resources, accessed via a URL or other locator/credentials
stored in the config. The app should be able to swap a local MySQL database for one managed by a third party (like
Amazon RDS) without any changes to the app’s code — only the config needs to change.

### V. Build, release, run
**Strictly separate build and run stages**
A codebase is transformed into a (non-development) deploy through three stages:
1.  **Build:** Converts a code repo into an executable bundle known as a build (e.g., compiling binaries, bundling
    assets).
2.  **Release:** Takes the build and combines it with the current deploy’s configuration. The resulting release
    contains both the build and the config and is ready for immediate execution in the execution environment.
3.  **Run:** Starts the app in the execution environment by running one or more processes against a specific release.
Releases are immutable; any change must create a new release with a new version number, enabling easy rollbacks.

### VI. Processes
**Execute the app as one or more stateless processes**
The app is executed in the execution environment as one or more processes. 12-factor processes are stateless and
share-nothing. Any data that needs to persist must be stored in a stateful backing service, typically a database. The
memory space or filesystem of the process can be used as a brief, single-transaction cache, but the app should never
assume that anything cached in memory or on disk will be available on a future request. This enables the app to scale
horizontally by adding more processes without worry of data loss or inconsistency.

### VII. Port binding
**Export services via port binding**
The 12-factor app is completely self-contained and does not rely on runtime injection of a webserver (like Apache or
Tomcat) into the execution environment to create a web-facing service. The web app exports HTTP as a service by binding
to a port, and listening to requests coming in on that port. In development, the developer visits a service URL like
`http://localhost:5000/`. In production, a routing layer handles routing requests from a public-facing hostname to the
port-bound web processes. This means one app can become the backing service for another app by providing the URL to the
backing app in the config of the consuming app.

### VIII. Concurrency
**Scale out via the process model**
In the 12-factor app, processes are a first-class citizen. 12-factor apps rely on the process model to scale out.
Because processes are stateless and share-nothing, scaling is as simple as adding more processes. Developers can
assign different workloads to different process types (e.g., HTTP requests are handled by a web process, long-running
background tasks are handled by a worker process). This allows the app to handle diverse workloads and scale each
independently based on demand.

### IX. Disposability
**Maximize robustness with fast startup and graceful shutdown**
Processes are disposable, meaning they can be started or stopped at a moment’s notice. This facilitates fast elastic
scaling and rapid deployment of code or config changes. Processes should strive to minimize startup time, ideally
taking only a few seconds from the time the launch command is executed until the process is ready to receive requests.
Processes should shut down gracefully when they receive a `SIGTERM` signal, ceasing to accept new requests, finishing
current work, and then exiting. This makes the system robust against sudden crashes or hardware failures.

### X. Dev/prod parity
**Keep development, staging, and production as similar as possible**
The 12-factor app is designed for continuous deployment by keeping the gap between development and production small.
This gap manifests in three areas:
1.  **Time gap:** A developer may work on code that takes weeks to go into production. In 12-factor, code is deployed
    hours or even minutes after being written.
2.  **Personnel gap:** Developers write code, ops engineers deploy it. In 12-factor, developers are closely involved
    in the deployment and monitoring of their code.
3.  **Tools gap:** Developers use Nginx/SQLite while production uses Apache/PostgreSQL. 12-factor insists on using
    the same backing services in all environments to avoid subtle bugs that only appear in production.

### XI. Logs
**Treat logs as event streams**
Logs provide visibility into the behavior of a running app. A 12-factor app does not concern itself with routing or
storage of its output stream. It should not attempt to write to or manage logfiles. Instead, each running process
writes its event stream, unbuffered, to `stdout`. During local development, the developer will view this stream in the
foreground of their terminal. In staging or production, the execution environment captures these streams and routes
them to one or more final destinations for viewing and long-term retention (e.g., Splunk, ELK stack).

### XII. Admin processes
**Run admin/management tasks as one-off processes**
One-off admin processes (e.g., database migrations, running a console, one-time scripts) should be run in an identical
environment as the regular long-running processes of the app. They run against a release, using the same codebase and
config as any process run against that release. Admin code must ship with the application code to avoid drift. In
languages with a REPL, the REPL should be used for administrative tasks, ensuring that the same environment (and
libraries) used for the main app is also used for management.
