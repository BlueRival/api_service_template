import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import fs from 'fs';
import { BaseModule } from '../src/base.module.js';
import pkg from '../package.json' with { type: 'json' };

// We generate Swagger using the real application modules so DI is accurate
// and no unrelated mock providers are required.

export async function generateSwaggerDocument() {
  const app = await NestFactory.create(BaseModule);

  const config = new DocumentBuilder()
    .setTitle(pkg.name ?? 'API Service')
    .setDescription('API service template specification')
    .setVersion('1.0')
    .addApiKey(
      { type: 'apiKey', name: 'x-api-key', in: 'header' },
      'api-key',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  if (!fs.existsSync('./dist')) {
    fs.mkdirSync('./dist', { recursive: true });
  }

  fs.writeFileSync('./dist/swagger.json', JSON.stringify(document, null, 2));

  await app.close();
}

// Only run the bootstrap function if this file is run directly
if (
  import.meta.url === new URL('./generate-swagger.ts', import.meta.url).href
) {
  generateSwaggerDocument()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error('error generating swagger document:', e);
      process.exit(1);
    });
}
