# Swagger generation utility

This utility generates an OpenAPI/Swagger JSON document for the service using the real NestJS application modules. The output is written to `dist/swagger.json`.

## How it works

- The script `utils/generate-swagger.ts` bootstraps the Nest app with `BaseModule` (which includes the REST layer and its dependencies) and then uses `@nestjs/swagger` to create the document.
- Because it uses the real modules, no mock providers are required. The document reflects whatever controllers are currently registered in the application.

## Generate the Swagger document

```bash
npm run build:swagger
```

This runs `tsx utils/generate-swagger.ts` and outputs `dist/swagger.json`.

## Updating when controllers are added/removed

- Add or remove controllers in the normal application modules (e.g., `src/rest/rest.module.ts`).
- As long as your controllers are registered in the app modules (and their dependencies are provided), they will automatically be included in the generated Swagger output. No changes to `utils/generate-swagger.ts` are required for typical controller additions/removals.

If you create new feature modules that declare controllers, make sure those modules are imported into the application via `RestModule` → `BaseModule` so the controllers are discoverable.

## Customizing the document metadata

Edit the `DocumentBuilder` in `utils/generate-swagger.ts` if you need to adjust:

- Title (default: package name)
- Description
- Version
- Security schemes (e.g., API key header `x-api-key`)

## Zod integration (validation + OpenAPI schemas)

This template uses Zod for runtime validation and to describe request/response shapes in the generated Swagger document.

- Validation: `ZodValidationPipe` is registered globally in `BaseModule`, so incoming payloads are validated against the Zod schemas you use in your controllers/services.
- OpenAPI schemas: Use `zodToOpenAPI` from `nestjs-zod` to turn a Zod schema into an OpenAPI schema inside your controller decorators.

Example (see `src/rest/controllers/v1.controller.ts`):

```typescript
import { zodToOpenAPI } from 'nestjs-zod';
import { ClinicianSearchParamsSchema } from '../../services/example/types.js';

@Post('/search')
@HttpCode(200)
@ApiOperation({ summary: 'Perform a search' })
@ApiBody({ schema: zodToOpenAPI(ClinicianSearchParamsSchema) })
async search(@Body() request: ClinicianSearchParams): Promise<ClinicianChoices> {
  return this.exampleService.search(request);
}
```

Tips when adding endpoints with Zod:

- Put your Zod schemas near your business types (e.g., in `src/services/<feature>/types.ts`).
- For request bodies, add `@ApiBody({ schema: zodToOpenAPI(MySchema) })` so the schema appears in Swagger.
- For responses, you can similarly describe the response: `@ApiResponse({ status: 200, schema: zodToOpenAPI(MyResponseSchema) })`.
- If you use query params or path params, consider small Zod schemas and map them via DTOs or manual parsing in the controller; use the same `zodToOpenAPI` pattern in `@ApiQuery`/`@ApiParam` as needed.

## Query parameters (with Zod + Swagger)

For query strings, you can document parameters in Swagger and validate them with Zod. There are two common approaches:

### Approach A: Per-parameter decorators + manual Zod parsing

```typescript
import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { z } from 'zod';
import { zodToOpenAPI } from 'nestjs-zod';
// import { BadRequestError } from '../../lib/errors.js';

const ClinicianSearchQuerySchema = z.object({
  name: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  includeInactive: z.coerce.boolean().default(false),
});

@Get('/v1/clinicians')
@ApiOperation({ summary: 'List clinicians' })
@ApiQuery({
  name: 'name',
  required: false,
  description: 'Filter by clinician name (substring match)',
  schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.name),
})
@ApiQuery({
  name: 'page',
  required: false,
  description: 'Page number (1-based, default 1)',
  schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.page),
})
@ApiQuery({
  name: 'pageSize',
  required: false,
  description: 'Items per page (min 1, max 100; default 25)',
  schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.pageSize),
})
@ApiQuery({
  name: 'includeInactive',
  required: false,
  description: 'Whether to include inactive clinicians (default false)',
  schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.includeInactive),
})
@ApiResponse({ status: 200, description: 'Paginated list of clinicians' })
async listClinicians(@Query() rawQuery: Record<string, unknown>) {
  const parsed = ClinicianSearchQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    // throw new BadRequestError('Invalid query parameters');
  }

  const { name, page, pageSize, includeInactive } = parsed.success
    ? parsed.data
    : { name: undefined, page: 1, pageSize: 25, includeInactive: false };

  // return this.exampleService.search({ name, page, pageSize, includeInactive });
}
```

### Approach B: Zod DTO + global `ZodValidationPipe`

If you prefer automatic validation/coercion (no manual parsing), convert your Zod schema to a DTO class using `createZodDto` and rely on the globally-registered `ZodValidationPipe` (already configured in `BaseModule`). You can still use `@ApiQuery` to document each parameter.

```typescript
import { createZodDto, zodToOpenAPI } from 'nestjs-zod';
import { z } from 'zod';

const ClinicianSearchQuerySchema = z.object({
  name: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  includeInactive: z.coerce.boolean().default(false),
});

class ClinicianSearchQueryDto extends createZodDto(ClinicianSearchQuerySchema) {}

@Get('/v1/clinicians')
@ApiOperation({ summary: 'List clinicians' })
@ApiQuery({ name: 'name', required: false, schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.name) })
@ApiQuery({ name: 'page', required: false, schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.page) })
@ApiQuery({ name: 'pageSize', required: false, schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.pageSize) })
@ApiQuery({ name: 'includeInactive', required: false, schema: zodToOpenAPI(ClinicianSearchQuerySchema.shape.includeInactive) })
async listClinicians(@Query() query: ClinicianSearchQueryDto) {
  // `query` is already validated and coerced per the schema
  // return this.exampleService.search(query);
}
```

Notes:
- `@ApiQuery` documents each parameter; the generator picks these up automatically.
- If you adopt the optional `patchNestJsSwagger` integration from `nestjs-zod`, you can also drive parameter schemas directly from Zod DTOs. This template keeps it explicit via `@ApiQuery` for clarity.

## Path parameters (with Zod + Swagger)

Use `@ApiParam` to document each path segment, and either validate manually with Zod or via a Zod DTO bound to `@Param()`.

```typescript
import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam } from '@nestjs/swagger';
import { z } from 'zod';
import { zodToOpenAPI, createZodDto } from 'nestjs-zod';

const ClinicianIdParamsSchema = z.object({
  id: z.string().uuid(),
});

// Manual validation example
@Get('/v1/clinicians/:id')
@ApiOperation({ summary: 'Get clinician by ID' })
@ApiParam({
  name: 'id',
  description: 'Clinician ID (UUID)',
  schema: zodToOpenAPI(ClinicianIdParamsSchema.shape.id),
})
async getClinicianManual(@Param('id') id: string) {
  const parsed = ClinicianIdParamsSchema.safeParse({ id });
  if (!parsed.success) {
    // throw new BadRequestError('Invalid path parameter');
  }
  const { id: clinicianId } = parsed.success ? parsed.data : { id };
  // return this.exampleService.getById(clinicianId);
}

// Zod DTO + Param binding example
class ClinicianIdParamsDto extends createZodDto(ClinicianIdParamsSchema) {}

@Get('/v1/clinicians/:id')
@ApiOperation({ summary: 'Get clinician by ID' })
@ApiParam({ name: 'id', schema: zodToOpenAPI(ClinicianIdParamsSchema.shape.id) })
async getClinician(@Param() params: ClinicianIdParamsDto) {
  const { id } = params; // already validated as UUID
  // return this.exampleService.getById(id);
}
```

## Arrays, enums, and advanced query shapes

```typescript
import { ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';
import { zodToOpenAPI } from 'nestjs-zod';

const ListQuerySchema = z.object({
  tags: z.array(z.string()).default([]),
  status: z.enum(['active', 'inactive']).optional(),
});

@ApiQuery({
  name: 'tags',
  required: false,
  isArray: true,
  style: 'form',
  explode: true, // tags=a&tags=b
  schema: zodToOpenAPI(z.array(z.string())),
})
@ApiQuery({
  name: 'status',
  required: false,
  schema: zodToOpenAPI(ListQuerySchema.shape.status), // enum in Swagger
})
```

Tips:
- Use `z.coerce.number().min(1)` for numeric/boolean query params to accept string inputs (e.g., `page=1`).
- Consider defaults in Zod schemas so your handlers can assume values are present.
- For array parameters, choose between `explode: true` (`tag=a&tag=b`) and `explode: false` with comma-separated values (`tag=a,b`).
- Keep parameter docs in sync with Zod schemas; re-run `npm run build:swagger` to update `dist/swagger.json`.

## Troubleshooting

- If the Swagger build fails with dependency injection errors, ensure the module graph includes any providers required by your controllers and that they do not depend on runtime-only state. Since we bootstrap the real app modules, missing providers must be resolved in the modules themselves.
- The script does not start an HTTP server; it only constructs the Nest application context to introspect controllers and generate the OpenAPI document.
- If your Zod schemas are not showing up in the generated document, ensure you are using `zodToOpenAPI(MySchema)` inside the relevant Swagger decorators (`@ApiBody`, `@ApiResponse`, etc.). Also verify the controller method is reachable (registered in a module that is imported by `RestModule` → `BaseModule`).
