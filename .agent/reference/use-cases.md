# Use Cases and Interface Support

This document defines every use case this API serves, the route group(s) that support it, and the expected
interfaces. Agents MUST consult this document when implementing or modifying any route, service, or module to
ensure the implementation satisfies the use case requirements.

---

## Use Case Categories

### Category A: Raw AI Provider Access

Direct access to AI provider capabilities with no agent orchestration. The client controls the model, prompt,
parameters, and tools. The API acts as a transparent proxy that adds cross-cutting concerns (logging, rate
limiting, request tracking) and normalizes provider access behind an OpenAI-compatible interface.

### Category B: Agent-Scoped AI Access

Same OpenAI-compatible interface as Category A, but the agent definition prescribes the provider, model, system
prompt, tools, and behavior. The client sends standard OpenAI-shaped requests; the agent configuration
overrides provider/model selection. Agent definitions are static JSON loaded from StorageModule -- there are
no public management endpoints for agents.

---

## Use Cases

### UC-01: Text Chat Completion (Raw)

**Category:** A
**Route:** `POST /gateway/{provider}/v1/chat/completions` (with `stream: false`)
**Interface:** OpenAI Chat Completions API (synchronous)
**Description:** Client sends a messages array and model name. API proxies to the specified provider and
returns a complete chat completion response.
**Data flow:** Transport -> Business (passthrough) -> AiGateway -> Portkey -> Provider.
**Response:** OpenAI `ChatCompletion` object.

### UC-02: Streaming Text Chat Completion (Raw)

**Category:** A
**Route:** `POST /gateway/{provider}/v1/chat/completions` (with `stream: true`)
**Interface:** OpenAI Chat Completions API (SSE streaming)
**Description:** Same as UC-01 but response is an SSE stream of `ChatCompletionChunk` objects. Stream
terminates with `data: [DONE]`.
**Data flow:** Transport (SSE) -> Business (async iterable passthrough) -> AiGateway (Portkey stream).
**Response:** `text/event-stream` with `data: {ChatCompletionChunk}\n\n` lines.

### UC-03: Model Response (Raw)

**Category:** A
**Route:** `POST /gateway/{provider}/v1/responses`
**Interface:** OpenAI Responses API (sync and streaming)
**Description:** Client sends input and model name. The Responses API is OpenAI's newer endpoint that
supports reasoning models, structured outputs, and tool use with a simpler interface than Chat Completions.
Streaming is supported via `stream: true`.
**Supported providers:** `openai`. Other providers that adopt the Responses API format will be added.
**Data flow:** Transport -> Business (passthrough) -> AiGateway -> Portkey -> Provider.
**Response:** OpenAI `Response` object (or SSE stream when streaming).

### UC-04: Text-to-Speech (Raw)

**Category:** A
**Route:** `POST /gateway/{provider}/v1/audio/speech`
**Interface:** OpenAI Audio Speech API
**Description:** Client sends text input, voice selection, and output format. API returns synthesized audio.
**Supported providers:** `openai`, `elevenlabs`. Other providers return 501.
**Data flow:** Transport -> Business (passthrough) -> AiGateway -> Portkey/Provider.
**Response:** Audio binary (`audio/mpeg`, `audio/opus`, `audio/wav`, etc. per `response_format`).

### UC-05: Speech-to-Text (Raw)

**Category:** A
**Route:** `POST /gateway/{provider}/v1/audio/transcriptions`
**Interface:** OpenAI Audio Transcriptions API
**Description:** Client uploads audio file. API returns transcription text.
**Supported providers:** `openai`, `deepgram`. Other providers return 501.
**Data flow:** Transport -> Business (passthrough) -> AiGateway -> Portkey/Provider.
**Response:** Transcription JSON or plain text (per `response_format`).

### UC-06: Embeddings (Raw)

**Category:** A
**Route:** `POST /gateway/{provider}/v1/embeddings`
**Interface:** OpenAI Embeddings API
**Description:** Client sends text input. API returns embedding vectors.
**Supported providers:** `openai`, `google`. Other providers return 501.
**Data flow:** Transport -> Business (passthrough) -> AiGateway -> Portkey/Provider.
**Response:** OpenAI `Embedding` object with vector array.

### UC-07: Realtime Voice Session (Raw, Sideband Model)

**Category:** A
**Routes:**
- `POST /real-time/{provider}/session` -- SDP offer in, SDP answer out
- `POST /real-time/{provider}/client-ready` -- browser confirms playback ready
- `POST /real-time/{provider}/hangup` -- terminate session
**Interface:** Proprietary (SDP exchange + lifecycle). Audio travels directly between browser and provider
via WebRTC. Server handles sideband control only.
**Description:** Client creates WebRTC peer connection, sends SDP offer to server. Server negotiates with
provider, opens sideband WebSocket, returns SDP answer. Browser connects directly to provider for audio.
Audio NEVER passes through the server.
**Supported providers:** `openai` (gpt-realtime) for v1. Other providers return 501.
**Data flow:**
- Setup: `Transport -> Business(realtime-session) -> AiGateway(realtime) -> OpenAI Realtime API`
- Audio: `Browser <--WebRTC--> OpenAI (direct, server not involved)`
- Tools: `OpenAI --sideband WS--> AiGateway -> ToolHandler.execute() -> sideband WS --> OpenAI`

### UC-08: List Models (Raw)

**Category:** A
**Route:** `GET /gateway/{provider}/v1/models`
**Interface:** OpenAI Models API
**Description:** Lists models available for the specified provider.
**Data flow:** Transport -> Business (passthrough) -> AiGateway -> Portkey/Provider.
**Response:** OpenAI `ModelList` object.

### UC-09: Agent-Scoped Chat Completion

**Category:** B
**Route:** `POST /agents/{name}/gateway/v1/chat/completions`
**Interface:** OpenAI Chat Completions API (synchronous and streaming)
**Description:** Same as UC-01/UC-02, but agent prescribes provider, model, system prompt. Override headers
indicate what was changed.
**Data flow:** Transport -> Business (agent-proxy: resolve agent) -> AiGateway -> Portkey -> Provider.

### UC-10: Agent-Scoped Response

**Category:** B
**Route:** `POST /agents/{name}/gateway/v1/responses`
**Interface:** OpenAI Responses API
**Description:** Same as UC-03, but agent prescribes provider, model, instructions.
**Data flow:** Transport -> Business (agent-proxy) -> AiGateway -> Portkey -> Provider.

### UC-11: Agent-Scoped TTS

**Category:** B
**Route:** `POST /agents/{name}/gateway/v1/audio/speech`
**Interface:** OpenAI Audio Speech API
**Description:** Same as UC-04, but agent prescribes TTS provider, model, and voice.
**Data flow:** Transport -> Business (agent-proxy) -> AiGateway -> Provider.

### UC-12: Agent-Scoped STT

**Category:** B
**Route:** `POST /agents/{name}/gateway/v1/audio/transcriptions`
**Interface:** OpenAI Audio Transcriptions API
**Description:** Same as UC-05, but agent prescribes STT provider and model.
**Data flow:** Transport -> Business (agent-proxy) -> AiGateway -> Provider.

### UC-13: Agent-Scoped Embeddings

**Category:** B
**Route:** `POST /agents/{name}/gateway/v1/embeddings`
**Interface:** OpenAI Embeddings API
**Description:** Same as UC-06, but agent prescribes provider and model.
**Data flow:** Transport -> Business (agent-proxy) -> AiGateway -> Provider.

### UC-14: Agent-Scoped Realtime Voice Session (Sideband Model)

**Category:** B
**Routes:**
- `POST /agents/{name}/real-time/session`
- `POST /agents/{name}/real-time/client-ready`
- `POST /agents/{name}/real-time/hangup`
**Interface:** Same as UC-07, but agent prescribes provider, model, tools, instructions, and voice.
**Description:** Same sideband architecture as UC-07. BusinessModule resolves agent definition and passes
tool handlers, instructions, voice, and model to AiGatewayModule.
**Data flow:** Same as UC-07 with agent resolution step in BusinessModule.

---

## Provider Capability Matrix

Not all providers support all endpoint types. The provider registry in AiGatewayModule is the authoritative
source. This table provides a reference for planning.

| Provider     | Chat Completions | Responses | TTS | STT | Embeddings | Realtime (Sideband) |
|--------------|------------------|-----------|-----|-----|------------|---------------------|
| `openai`     | Yes              | Yes       | Yes | Yes | Yes        | Yes                 |
| `anthropic`  | Yes              | No        | No  | No  | No         | No                  |
| `google`     | Yes              | No        | No  | No  | Yes        | No                  |
| `deepgram`   | No               | No        | No  | Yes | No         | No                  |
| `elevenlabs` | No               | No        | Yes | No  | No         | No                  |

Unsupported combinations MUST return HTTP 501 (Not Implemented) with an OpenAI-shaped error response body:
`{ "error": { "message": "...", "type": "not_implemented", "code": "501" } }`.

---

## Override Header Convention

When agent-scoped routes override client-provided values, the response MUST include headers indicating what
was overridden and what value was actually used.

Header format: `x-agent-override-{field-name}: {actual-value}`

Override headers are additive. If the agent does not override a field, no header is emitted for that field.
