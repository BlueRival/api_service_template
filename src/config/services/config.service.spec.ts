import type { ConfigService as ConfigServiceType } from './config.service.js';
import { z } from 'zod';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getMockLoggerHistory, mockLogger } from '../../../test/utils/setup.js';
import { createTestConfig } from '../../../test/utils/config.js';
import { loadService } from '../../../test/utils/loader.js';

describe('ConfigService', () => {
  let service: ConfigServiceType;
  const testConfig = createTestConfig();

  beforeEach(async () => {
    testConfig.beforeEach();
    mockLogger();

    // Load the service using the test loader utility
    const { service: configService } = await loadService<ConfigServiceType>(
      () => import('./config.service.js'),
    );
    service = configService;
  });

  afterEach(() => {
    testConfig.afterEach();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should initialize the logger with the correct context in constructor', () => {
    // Verify that the logger's setContext was called with 'NestConfigService'
    const logHistory = getMockLoggerHistory();

    const contextCall = logHistory.find(
      (entry) =>
        entry.type === 'context' && entry.value.context === 'NestConfigService',
    );
    expect(contextCall).toBeDefined();
  });

  it('should initialize the ConfigLoader in constructor', () => {
    // Config is initialized synchronously in constructor (12-factor app pattern)
    // No onModuleInit needed - config is available immediately
    expect(service).toBeDefined();

    // Verify that config can be accessed immediately after construction
    const mockSchema = z.string().default('test');
    const result = service.get('IMMEDIATE_TEST', mockSchema);
    expect(typeof result).toBe('string');
  });

  it('should delegate the get method to ConfigLoader', () => {
    // Use a real config key from test/config.env or a key that will use defaults
    const mockSchema = z.string().default('defaultValue');
    const mockKey = 'TEST_KEY';

    // Call the get method - it will use real config or default
    const result = service.get(mockKey, mockSchema);

    // Verify that we got a string result (either from config or default)
    expect(typeof result).toBe('string');
  });

  it('should handle complex schema types in the get method', () => {
    // Create a complex schema with defaults
    const complexSchema = z
      .object({
        name: z.string(),
        age: z.number(),
        active: z.boolean(),
      })
      .optional()
      .default({ name: 'Test User', age: 30, active: true });

    const mockKey = 'COMPLEX_CONFIG';

    // Call the get method with the complex schema
    const result = service.get(mockKey, complexSchema);

    // Verify that the result matches the schema structure
    expect(result).toHaveProperty('name');
    expect(result).toHaveProperty('age');
    expect(result).toHaveProperty('active');
    expect(typeof result.name).toBe('string');
    expect(typeof result.age).toBe('number');
    expect(typeof result.active).toBe('boolean');
  });

  it('should properly infer the return type from the schema', () => {
    // Define a schema with a specific type and default
    const userSchema = z
      .object({
        id: z.string(),
        roles: z.array(z.string()),
      })
      .optional()
      .default({
        id: 'user-123',
        roles: ['admin', 'editor'],
      });

    const mockKey = 'USER_CONFIG';

    // Call the get method and explicitly type the result
    const result = service.get(mockKey, userSchema);

    // Verify the type and value
    expect(result).toHaveProperty('id');
    expect(result).toHaveProperty('roles');
    expect(Array.isArray(result.roles)).toBe(true);
  });
});
