// this must be first import for mocking to work
import { clearMockLoggerHistory, createTestApp } from '../utils/setup.js';

import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, it, vi } from 'vitest';
import { z } from 'zod';

describe('Status API (e2e)', () => {
  let app: INestApplication;

  beforeEach(() => {
    vi.clearAllMocks();
    clearMockLoggerHistory();
  });

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should return 200 OK with status information', async () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const response = await request(app.getHttpServer())
      .get('/status')
      .expect(200);

    const statusSchema = z.object({
      version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Invalid version format'),
    });

    statusSchema.parse(response.body);
  });
});
