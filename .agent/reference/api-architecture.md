# Chat Demo V1 -- Application Architecture

Implements the universal layered architecture in `.agent/policy/04-layered-architecture.md`.

---

## Top-Level NestJS Modules

Six modules. Every piece of code lives inside one. Code MUST NOT exist outside them.

### 1. ConfigModule

Reads environment variables, validates them, exposes typed configuration providers. All other modules depend on
it. Depends on nothing.

### 2. TransportModule

Owns all external-facing connections (HTTP/REST, WebSocket, etc.). Each protocol is at minimum its own service
or controller; may be its own sub-module when complex. Contains zero business logic. Deserializes, performs
protocol-level auth and validation, calls BusinessModule, serializes response. TransportModule MUST NOT touch
agents, factories, providers, or the AI gateway directly. It MUST only talk to BusinessModule.

### 3. BusinessModule

Owns domain rules and orchestration. Receives typed inputs from transport, returns typed outputs. Contains
two categories of orchestration:

- **Passthrough orchestration** -- Thin proxy for raw OpenAI-compatible routes (`/gateway/`). Applies
  cross-cutting concerns (logging, rate-limiting, request tracking) without adding business logic, then
  forwards to AiGatewayModule. Also handles agent-scoped routes (`/agents/{name}/gateway/`) by resolving
  the agent definition from StorageModule, extracting provider/model config, and forwarding to
  AiGatewayModule with the resolved configuration.
- **Realtime orchestration** -- Manages the sideband control plane for realtime voice sessions. Coordinates
  SDP negotiation, sideband WebSocket lifecycle, tool handler registration, greeting-first sequencing, and
  call state. For agent-scoped realtime (`/agents/{name}/real-time/`), resolves agent definition and extracts
  tools, instructions, voice, and model configuration before initiating the session.

MUST NOT import provider SDKs, MUST NOT know which AI model is running, and MUST NOT interact with storage
directly -- it MUST call StorageModule for persistence needs. BusinessModule MUST NOT modify request or
response payloads in flight. It assembles orchestration by passing typed interfaces (tool handlers, callbacks,
configuration objects) to AiGatewayModule and AgentFactory. It MUST NOT know about wire-level encoding
such as tool name prefixing -- that is AiGatewayModule's responsibility.

### 4. AiGatewayModule

Owns all direct communication with AI providers. Wraps Portkey and supplementary provider SDKs. Exposes
OpenAI-compatible service interfaces that other modules consume. Every service in this module accepts
OpenAI-shaped inputs and returns OpenAI-shaped outputs. Provider routing is resolved here: a provider string
maps to the correct Portkey configuration, API key, and upstream endpoint.

Contains:

- **Provider Registry sub-module** -- Maps provider name to Portkey config, API key from ConfigModule, and
  capability flags (which endpoints the provider supports). This is the single place that knows which providers
  exist and what they can do.
- **Completions sub-module** -- Proxies chat completion requests (sync and streaming) to the upstream provider
  via Portkey. Returns OpenAI-shaped responses and SSE streams.
- **Responses sub-module** -- Proxies Responses API requests to providers that support it. The Responses API
  is OpenAI's newer endpoint for reasoning models and structured outputs.
- **Audio sub-module** -- Proxies TTS (text-to-speech) and STT (speech-to-text) REST requests. TTS returns
  audio binary streams. STT accepts audio file uploads and returns transcription text. These are batch/REST
  operations only -- realtime audio travels directly between client and provider via WebRTC.
- **Embeddings sub-module** -- Proxies embedding requests.
- **Realtime sub-module** -- Manages the server-side of realtime voice sessions using the sideband model.
  Responsibilities: call OpenAI `POST /v1/realtime/calls` with client SDP offer and session config, extract
  `call_id` from response, open sideband WebSocket to `wss://api.openai.com/v1/realtime?call_id={call_id}`,
  handle sideband events (tool calls, transcripts, session lifecycle, errors), execute tool handlers, send
  tool results back via `conversation.item.create` + `response.create`. Audio NEVER passes through this
  module -- WebRTC carries audio directly between client and OpenAI.
- **Types sub-module** -- Contains all OpenAI-compatible Zod schemas. These are the single source of truth for
  request/response validation AND Swagger generation. All schemas live here; consumers import types only.

Portkey usage MUST be contained entirely within this module for REST endpoints. For realtime, AiGatewayModule
calls OpenAI's Realtime API directly (Portkey does not proxy WebRTC SDP negotiation or sideband WebSockets).
No other module MUST reference Portkey, the `portkey-ai` npm package, or any provider SDK. Provider API keys
are read from ConfigModule.

AiGatewayModule also owns all wire-level protocol mechanics that are invisible to callers. This includes
reassembling streamed tool call chunks into discrete tool call events, the `external:` prefix
encoding/decoding for tool name namespacing (see Tool Routing Pattern section), and sideband WebSocket event
parsing/dispatch for realtime sessions. Callers interact with clean TypeScript interfaces and never see
wire-level details.

### 5. AgentModule

Owns agent assembly, execution, and agent-level orchestration. Depends on AiGatewayModule for all provider
communication. Contains:

- **AgentFactory** -- Takes agent definition, assembles AgentInstance by wiring AiGatewayModule services,
  tools/MCP, behavior settings.
- **AgentInstance** -- Exposes capability interface (`complete()`, `stream()`, `speak()`, `listen()`,
  `dispose()`). Tool-call loop (AI emits call -> agent routes to tool provider -> result feeds back to AI) is
  entirely internal. Business logic treats it as an opaque box.
- **Tools/MCP sub-module** -- Manages tool definitions, execution, and MCP connections.
- **Prompt sub-module** -- Prompt builders, system prompt assembly, context injection.

AgentModule MUST NOT reference Portkey or any provider SDK. It uses AiGatewayModule's exported services
exclusively for all provider communication. Business logic provides tool/MCP definitions as part of the agent
definition handed to the factory -- the AgentModule MUST NOT fetch tool definitions on its own.

### 6. StorageModule

Owns all data persistence and retrieval. Agent definitions are static JSON files loaded at startup. No public
management endpoints -- agents are configured by developers, not by API consumers. StorageModule also owns
session/call state persistence, transcript storage, and any future data needs. All other modules MUST access
persisted data through StorageModule's exported services. Modules MUST NOT read files or databases directly.

---

## Module Dependency DAG

Formal adjacency list. Each entry lists the module and its allowed imports. An agent can validate any
`@Module({ imports: [...] })` decorator against this list. Any import not listed here is a violation.

```yaml
ConfigModule: []
StorageModule: [ConfigModule]
AiGatewayModule: [ConfigModule]
AgentModule: [AiGatewayModule, StorageModule, ConfigModule]
BusinessModule: [AgentModule, AiGatewayModule, StorageModule, ConfigModule]
TransportModule: [BusinessModule, ConfigModule]
```

Topological order (leaves first): ConfigModule, StorageModule, AiGatewayModule, AgentModule, BusinessModule,
TransportModule. No circular dependencies.

Forbidden edges (any of these would be a violation):

- TransportModule MUST NOT import AgentModule, AiGatewayModule, or StorageModule.
- BusinessModule MUST NOT import TransportModule.
- AgentModule MUST NOT import BusinessModule or TransportModule.
- AiGatewayModule MUST NOT import StorageModule, AgentModule, BusinessModule, or TransportModule.
- StorageModule MUST NOT import AiGatewayModule, AgentModule, BusinessModule, or TransportModule.

---

## Sub-Module Decomposition

Each module MUST decompose further. Agents MUST bias toward more sub-module separation rather than less.

```yaml
TransportModule:
  - http/gateway:     [completions.controller, responses.controller, audio.controller, embeddings.controller, models.controller]
  - http/real-time:   [realtime.controller]
  - http/agents:      [agent-gateway.controller, agent-realtime.controller]

BusinessModule:
  - passthrough:      [passthrough.service]           # /gateway/ thin proxy
  - agent-proxy:      [agent-proxy.service]           # /agents/{name}/gateway/ resolution
  - realtime:         [realtime-session.service]      # sideband session lifecycle + tool coordination

AiGatewayModule:
  - types:            [common, chat-completion, response, audio-speech, audio-transcription, embedding, realtime-session]
  - provider-registry:[provider-registry.service]
  - completions:      [completions.service]
  - responses:        [responses.service]
  - audio:            [tts.service, stt.service]
  - embeddings:       [embeddings.service]
  - realtime:         [realtime.service]

AgentModule:
  - factory:          [agent-factory.service, agent-instance]
  - tools:            [tools.service]
  - prompt:           [prompt-builder.service]

StorageModule:
  - agent-definitions:[agent-definitions.service]     # static JSON, no public CRUD
  - session:          [session.service]
```

---

## Route Groups

Two route groups define the public interface of the API. Both are available raw (by provider) and agent-scoped
(by agent name). There are no public management or metadata endpoints -- agent definitions are internal.

### 1. `/gateway/{provider}/v1/...` -- OpenAI-Compatible REST Access

Every route under this prefix is 100% identical in schema and semantics to the corresponding OpenAI REST API
endpoint. External systems designed to work with real OpenAI can point their base URL at this API (e.g.,
`http://localhost:3000/gateway/openai`) and function without modification.

The `{provider}` path segment identifies which upstream AI provider to route to. The `model` field in the
request payload passes through to the provider.

Supported providers: `openai`, `anthropic`, `google`, `deepgram`, `elevenlabs`. The provider registry in
AiGatewayModule is the authoritative source for supported providers and their capabilities.

```yaml
# Chat Completions (OpenAI Chat Completions API)
- POST /gateway/{provider}/v1/chat/completions         # sync + streaming (SSE when stream=true)

# Responses (OpenAI Responses API -- newer endpoint for reasoning models)
- POST /gateway/{provider}/v1/responses                # create a model response

# Audio
- POST /gateway/{provider}/v1/audio/speech             # TTS, returns audio binary
- POST /gateway/{provider}/v1/audio/transcriptions     # STT, accepts audio file upload

# Embeddings
- POST /gateway/{provider}/v1/embeddings               # embedding vectors

# Models
- GET  /gateway/{provider}/v1/models                   # list available models for provider
```

Agent-scoped variant: `/agents/{name}/gateway/v1/...` mirrors every route above. The agent definition
prescribes provider, model, instructions, tools, and behavior. Override headers:
`x-agent-override-{field}: {actual-value}`.

Not all providers support all endpoints. Unsupported endpoints MUST return HTTP 501 (Not Implemented)
with an OpenAI-shaped error response.

Data flow (raw): `Transport -> Business(passthrough) -> AiGateway -> Portkey -> Provider`
Data flow (agent-scoped): `Transport -> Business(agent-proxy -> resolve agent) -> AiGateway -> Portkey -> Provider`

### 2. `/real-time/{provider}/...` -- Realtime Voice (Sideband Model)

Realtime full-duplex voice sessions using the WebRTC + sideband architecture. Audio travels directly between
the client browser and the AI provider over WebRTC. The server handles session negotiation, sideband control,
and tool execution only. Audio NEVER passes through the server.

```yaml
- POST /real-time/{provider}/session                  # SDP offer in, SDP answer out + call_id
- POST /real-time/{provider}/client-ready             # browser confirms playback ready
- POST /real-time/{provider}/hangup                   # terminate session
```

Agent-scoped variant: `/agents/{name}/real-time/...` mirrors every route above. The agent definition
prescribes provider, model, tools, instructions, and voice.

**Session endpoint** (`POST /real-time/{provider}/session`):
- Request: `Content-Type: application/sdp`, body is raw SDP offer string from browser
- Server calls provider's realtime call creation endpoint with SDP + session config
- Server extracts `call_id`, opens sideband WebSocket, sends `session.update` with tools
- Server waits for sideband to be ready before returning
- Response: `Content-Type: application/sdp`, body is SDP answer, headers include `X-Call-Id` and
  `X-Session-Id`

**Client-ready endpoint** (`POST /real-time/{provider}/client-ready`):
- Request: JSON with `{ sessionId, callId }`
- Server marks browser as ready. If greeting-first is enabled, triggers `response.create` on sideband

**Hangup endpoint** (`POST /real-time/{provider}/hangup`):
- Request: JSON with `{ sessionId, callId }`
- Server closes sideband, releases call state, persists final logs/transcripts

Supported providers: `openai` only for v1 (only OpenAI offers the Realtime API with WebRTC + sideband).
Other providers return 501.

Data flow (raw): `Transport -> Business(realtime-session) -> AiGateway(realtime) -> OpenAI Realtime API`
Data flow (agent-scoped): `Transport -> Business(realtime-session -> resolve agent) -> AiGateway(realtime) -> OpenAI`

---

## Request Data Flow

Each route pattern has a defined call chain. An agent can validate that any service call in the codebase
follows one of these paths.

```yaml
# Raw gateway REST
/gateway/{provider}/v1/...:
  transport: gateway-*.controller
  business:  passthrough.service
  core:      ai-gateway/*.service
  external:  portkey -> provider

# Agent-scoped gateway REST
/agents/{name}/gateway/v1/...:
  transport: agent-gateway.controller
  business:  agent-proxy.service -> resolves agent definition from storage
  core:      ai-gateway/*.service (with agent-prescribed provider/model)
  external:  portkey -> provider

# Raw realtime voice
/real-time/{provider}/*:
  transport: realtime.controller
  business:  realtime-session.service (sideband lifecycle, tool coordination)
  core:      ai-gateway/realtime.service (SDP negotiation, sideband WS, tool execution)
  external:  OpenAI Realtime API (direct, not via Portkey)
  client:    browser <-> OpenAI via WebRTC (audio never touches server)

# Agent-scoped realtime voice
/agents/{name}/real-time/*:
  transport: agent-realtime.controller
  business:  realtime-session.service (resolves agent -> tools/instructions/voice/model)
  core:      ai-gateway/realtime.service
  external:  OpenAI Realtime API (direct)
  client:    browser <-> OpenAI via WebRTC
```

---

## Realtime Voice Architecture (Sideband Model)

Realtime full-duplex voice uses the WebRTC + sideband pattern. This is fundamentally different from REST
endpoints: audio never touches the server.

### Topology

```yaml
audio_path:    browser <--WebRTC--> OpenAI Realtime (direct, low-latency)
control_path:  server  <--sideband WS--> OpenAI Realtime (tools, transcripts, session control)
setup_path:    browser --> server --> OpenAI (SDP negotiation, then server returns SDP answer to browser)
```

### Session lifecycle

```yaml
1. browser:  create RTCPeerConnection, add mic track, create SDP offer
2. browser:  POST /real-time/{provider}/session with raw SDP offer
3. server:   call OpenAI POST /v1/realtime/calls with SDP + session config
4. server:   extract call_id from Location header
5. server:   open sideband WS to wss://api.openai.com/v1/realtime?call_id={call_id}
6. server:   wait for sideband open, send session.update (tools, instructions, voice)
7. server:   store call state, return SDP answer to browser
8. browser:  set remote description, attach remote audio track to playback element
9. browser:  POST /real-time/{provider}/client-ready
10. server:  if greeting-first enabled, send response.create on sideband
11. (live conversation over WebRTC, tools handled over sideband)
12. browser:  POST /real-time/{provider}/hangup  (or sideband disconnect triggers cleanup)
```

### Sideband event handling

```yaml
required_handlers:
  - session.created
  - session.updated
  - response.function_call_arguments.done
  - response.done
  - conversation.item.input_audio_transcription.delta
  - conversation.item.input_audio_transcription.completed
  - response.output_audio_transcript.done
  - conversation.item.truncated
  - error

ignored_in_v1:
  - partial function argument deltas
  - MCP lifecycle events
  - audio delta events on sideband
```

### Tool execution over sideband

Tool calls arrive as `response.function_call_arguments.done` events on the sideband WebSocket. The tool
execution flow is IDENTICAL to the REST/streaming flow (see Tool Routing Pattern section):

1. AiGateway validates args against handler's Zod `parameters` schema
2. Validation failure: send structured error as `function_call_output`
3. Validation success: call `handler.execute(validatedArgs)`
4. Validate return against handler's Zod `returns` schema
5. Send `conversation.item.create` with `function_call_output`
6. Send `response.create` to resume assistant response

The ToolHandler interface is shared across all use cases (batch, streaming, realtime sideband).
BusinessModule passes `ToolHandler[]` the same way regardless of transport.

---

## OpenAI-Compatible Type System

All request and response types for OpenAI-compatible REST routes are defined as Zod schemas in
`AiGatewayModule/types/`. These schemas serve three purposes simultaneously:

1. **Runtime validation** -- ZodValidationPipe validates incoming requests.
2. **TypeScript types** -- `z.infer<typeof Schema>` produces compile-time types.
3. **Swagger generation** -- `zodV3ToOpenAPI(Schema)` generates OpenAPI 3.x schemas.

Types are defined once, inferred everywhere. No manual DTO classes, no duplicate type definitions.

The schemas MUST faithfully replicate OpenAI's published API specification, including both the Chat
Completions API and the Responses API. Model-dependent field variations (e.g., `modalities` and `audio`
config for audio-capable models, `reasoning` config for reasoning models) are replicated as-is.

---

## Portkey Integration (Airgapped Gateway)

Portkey runs as a local, airgapped Docker container (`portkeyai/gateway:latest`). The `portkey-ai` npm package
connects to `PORTKEY__GATEWAY_URL` (default `http://portkey-gateway:8787`). No traffic to Portkey's cloud.

Portkey is used for REST endpoints only: chat completions, responses, audio (TTS/STT), and embeddings.
Realtime voice (SDP negotiation, sideband WebSocket) goes directly to OpenAI's Realtime API -- Portkey does
not proxy WebRTC or sideband connections.

Portkey usage MUST be contained entirely within AiGatewayModule. All other modules MUST NOT reference Portkey.
Provider API keys are read from ConfigModule.

---

## Streaming Architecture

Streaming is supported at two levels:

1. **Chat completions / responses streaming** -- When `stream: true`, the response is an SSE stream. Each
   event matches OpenAI's chunked format. BusinessModule works with async iterables/observables without
   knowing the transport mechanism.

2. **Audio streaming** -- TTS responses may be streamed as chunked audio. STT with streaming-capable models
   uses SSE for incremental transcription results.

Realtime voice audio does NOT stream through the server. It travels over WebRTC directly between client and
provider. The server only handles the sideband control channel.

BusinessModule MUST work with async iterables or observables. It MUST NOT know whether the output is buffered
or streamed at the transport level.

---

## Tool Routing Pattern

When a completion or response request includes tools, some tools are provided by the external client and some
may be internal (server-side). AiGatewayModule owns the wire-level mechanics of distinguishing between them.
BusinessModule owns the orchestration decision of which internal tool handlers to attach.

This pattern is IDENTICAL across all use cases: batch completions, streaming completions, responses, and
realtime sideband. BusinessModule always passes `ToolHandler[]` the same way.

### Interfaces

```yaml
ToolHandler (discriminated union on 'kind'):

  ValueToolHandler<TArgs: ZodType, TReturn: ZodType>:
    kind: 'value'
    name: string
    description: string
    parameters: TArgs
    returns: TReturn
    execute: (args: infer<TArgs>) -> Promise<infer<TReturn>>

  StreamToolHandler<TArgs: ZodType, TChunk: ZodType>:
    kind: 'stream'
    name: string
    description: string
    parameters: TArgs
    chunkSchema: TChunk
    execute: (args: infer<TArgs>) -> AsyncIterable<infer<TChunk>>

CompletionOptions:
  request: ChatCompletionRequest | ResponseRequest   # opaque client payload
  provider: string
  internalToolHandlers: ToolHandler[]

RealtimeSessionOptions:
  provider: string
  model: string
  instructions: string
  voice: string
  internalToolHandlers: ToolHandler[]
  sdpOffer: string
```

### Validation and Error Handling (AiGatewayModule responsibility)

```yaml
Tool call execution flow (identical for REST, streaming, and sideband):
  1. LLM emits tool_call
  2. AiGateway: JSON.parse(argsString) -- parse fails: feed error back as tool result
  3. AiGateway: handler.parameters.safeParse(parsed) -- fails: feed ZodError as tool result
  4. AiGateway: handler.execute(validatedArgs)
  5. AiGateway: handler.returns.safeParse(result) -- fails: feed error as tool result
  6. Feed validated result back to provider (REST: follow-up request, sideband: WS events)
```

Callers never see validation errors. The entire loop is internal to AiGatewayModule.

### Encoding/Decoding (AiGatewayModule responsibility)

On request: client tools prefixed with `external:`, internal tools added unprefixed. Double-wrap if client
sends `external:` prefix. No internal tool name MAY start with `external:`.

On response: `external:`-prefixed tool calls stripped and returned to caller. Unprefixed tool calls routed to
internal handlers. For streaming, tool call name chunks are reassembled into discrete events before routing.
For sideband, tool calls arrive complete (no reassembly needed).

### Boundary responsibilities

```yaml
BusinessModule:
  - Decides WHICH internal tool handlers to attach
  - Passes handlers as ToolHandler[] interface
  - MUST NOT modify payloads or know about 'external:' prefix encoding

AiGatewayModule:
  - Owns prefix encoding/decoding
  - Owns stream reassembly
  - Owns sideband event parsing and dispatch
  - Owns tool call execution loop (validate, execute, validate return, feed back)
  - Exposes clean, discrete events to callers

AgentFactory / AgentInstance:
  - Receives tool handlers from BusinessModule as part of agent definition
  - Passes them through to AiGatewayModule
  - MUST NOT perform wrapping/unwrapping or tool call routing
```
