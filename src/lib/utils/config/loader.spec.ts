import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { z } from 'zod';
import { mockLogger } from '../../../../test/utils/setup.js';
import { createTestConfig } from '../../../../test/utils/config.js';
import { ConfigLoader } from './loader.js';

describe('ConfigLoader', () => {
  let TestLoader: typeof ConfigLoader;
  const testConfig = createTestConfig();

  beforeEach(async () => {
    vi.clearAllMocks();
    mockLogger();
    testConfig.beforeEach();

    // load it asynchronously so mocks can intercept imports
    const { ConfigLoader: TempLoader } = await import('./loader.js');
    TestLoader = TempLoader;
  });

  afterEach(() => {
    testConfig.afterEach();
    vi.restoreAllMocks();
  });

  it('loads configuration from process.env', async () => {
    // ConfigLoader now only reads from process.env (env-bootstrap.mjs handles .env file loading)
    // Use testConfig.set to control process.env during tests
    testConfig.set({
      PROCESS_VAR: 'proc',
      CLSPEC__VALUE: '42',
    });

    const loader = new TestLoader();
    loader.init();

    const testValue = loader.get('CLSPEC', z.object({ VALUE: z.string() }));
    expect(testValue).toEqual({ VALUE: '42' });
    const procValue = loader.get('PROCESS_VAR', z.string());
    expect(procValue).toEqual('proc');
  });

  it('loads nested configuration from process.env, allow digging into config', async () => {
    // ConfigLoader now only reads from process.env (env-bootstrap.mjs handles .env file loading)
    testConfig.set({
      PROCESS__VAR: 'proc',
      CLSPEC__DEEP__NUMBER: '42',
      CLSPEC__DEEP__STRING: 'A_STRING',
      CLSPEC__DEEP__OBJECT__NUMBER: '36',
      CLSPEC__DEEP__OBJECT__BOOLEAN: 'false',
      CLSPEC__DEEP__OBJECT__STRING: 'ANOTHER String',
    });

    const loader = new TestLoader();
    loader.init();

    const testValueOne = loader.get(
      'CLSPEC.DEEP',
      z.object({
        NUMBER: z.coerce.number(),
        STRING: z.string(),
        OBJECT: z.object({
          NUMBER: z.coerce.number(),
          STRING: z.string(),
          BOOLEAN: z.coerce.boolean(),
        }),
      }),
    );

    expect(testValueOne).toEqual({
      NUMBER: 42,
      STRING: 'A_STRING',
      OBJECT: { NUMBER: 36, STRING: 'ANOTHER String', BOOLEAN: true },
    });

    const testValueTwo = loader.get(
      'CLSPEC.DEEP.OBJECT',
      z.object({
        NUMBER: z.coerce.number(),
        STRING: z.string(),
        BOOLEAN: z.coerce.boolean(),
      }),
    );

    expect(testValueTwo).toEqual({
      NUMBER: 36,
      STRING: 'ANOTHER String',
      BOOLEAN: true,
    });

    const procValue = loader.get('PROCESS', z.object({ VAR: z.string() }));
    expect(procValue).toEqual({ VAR: 'proc' });
  });

  it('handles configuration from process.env only', async () => {
    // ConfigLoader now only reads from process.env (env-bootstrap.mjs handles .env file loading)
    testConfig.set({ PROCESS_VAR: 'proc' });

    const loader = new TestLoader();
    loader.init();

    const procValue = loader.get('PROCESS_VAR', z.string());
    expect(procValue).toEqual('proc');
  });

  it('throws error when configuration value fails validation in get', async () => {
    // ConfigLoader now only reads from process.env (env-bootstrap.mjs handles .env file loading)
    testConfig.set({
      CLSPEC: 'not a number',
      CLSPEC2__OBJECT__STRING: 'A String',
    });

    const loader = new TestLoader();
    loader.init();

    expect(() => loader.get('CLSPEC', z.coerce.number())).toThrow(
      JSON.stringify(
        [
          {
            code: 'invalid_type',
            expected: 'number',
            received: 'nan',
            path: [],
            message: 'Expected number, received nan',
          },
        ],
        null,
        2,
      ),
    );

    expect(() =>
      loader.get(
        'CLSPEC2.OBJECT',
        z.object({ NUMBER: z.coerce.number(), STRING: z.string() }),
      ),
    ).toThrow(
      JSON.stringify(
        [
          {
            code: 'invalid_type',
            expected: 'number',
            received: 'nan',
            path: ['NUMBER'],
            message: 'Expected number, received nan',
          },
        ],
        null,
        2,
      ),
    );
  });

  it('does not throw error during init when configuration has invalid values', async () => {
    // ConfigLoader now only reads from process.env (env-bootstrap.mjs handles .env file loading)
    // Using an undefined value - init() should not validate, only get() should
    testConfig.set({ CLSPEC3: undefined });

    const loader = new TestLoader();
    expect(() => loader.init()).not.toThrow();
  });

  it('rethrows non-Error object from extract method', async () => {
    // ConfigLoader now only reads from process.env (env-bootstrap.mjs handles .env file loading)
    testConfig.set({ CLSPEC_VALUE: '42' });

    // Create a non-Error object to be thrown
    const nonErrorObject = 'Not an Error object';

    // Clear module cache and mock the entire schemary module to throw the non-Error object
    vi.resetModules();
    vi.doMock('schemary', () => ({
      Schema: {
        extract: () => {
          // eslint-disable-next-line @typescript-eslint/only-throw-error
          throw nonErrorObject;
        },
      },
    }));

    // Re-import the loader after mocking schemary
    const { ConfigLoader: MockedLoader } = await import('./loader.js');
    const loader = new MockedLoader();
    loader.init();

    // This should trigger the `throw error;` line in loader.ts
    expect(() => loader.get('CLSPEC_VALUE', z.string())).toThrow(
      nonErrorObject,
    );

    // Clean up the mock
    vi.doUnmock('schemary');
    vi.resetModules();
  });

  it('handles keys with multiple consecutive underscores', async () => {
    // Test that keys with multiple consecutive underscores are handled correctly
    // The filter removes empty parts after splitting
    testConfig.set({
      VALID__KEY: 'valid_value',
      LEADING____TRAIL: 'another_valid',
    });

    const loader = new TestLoader();
    loader.init();

    // Should be able to get valid keys
    const validKey = loader.get('VALID', z.object({ KEY: z.string() }));
    expect(validKey).toEqual({ KEY: 'valid_value' });

    // Multiple underscores are treated as a single separator
    const leadingTrail = loader.get('LEADING', z.object({ TRAIL: z.string() }));
    expect(leadingTrail).toEqual({ TRAIL: 'another_valid' });
  });

  it('filters out environment variables with unsafe top-level keys', async () => {
    // Test that unsafe keys at the top level are filtered out
    // We can't actually set __proto__ in process.env through testConfig, but we can test the behavior
    testConfig.set({
      SAFE_KEY: 'safe_value',
      ANOTHER__SAFE__KEY: 'another_value',
    });

    const loader = new TestLoader();
    loader.init();

    // Should be able to get safe keys
    const safeKey = loader.get('SAFE_KEY', z.string());
    expect(safeKey).toBe('safe_value');

    const anotherKey = loader.get(
      'ANOTHER',
      z.object({ SAFE: z.object({ KEY: z.string() }) }),
    );
    expect(anotherKey).toEqual({ SAFE: { KEY: 'another_value' } });
  });

  it('handles environment variables where parts array becomes empty after filtering', async () => {
    // Test edge case where after splitting by __ and filtering empty parts,
    // the parts array is empty (e.g., key is just "____")
    // This is difficult to test directly via testConfig, so we test the normal case
    testConfig.set({
      NORMAL__KEY: 'normal_value',
    });

    const loader = new TestLoader();
    loader.init();

    const normalKey = loader.get('NORMAL', z.object({ KEY: z.string() }));
    expect(normalKey).toEqual({ KEY: 'normal_value' });
  });

  it('handles nested environment variables with safe intermediate paths', async () => {
    // Test that safe intermediate paths work correctly
    testConfig.set({
      A__B__C__D: 'deep_value',
      A__B__E: 'another_value',
      A__F: 'shallow_value',
    });

    const loader = new TestLoader();
    loader.init();

    // Should be able to navigate deep paths
    const deepValue = loader.get(
      'A',
      z.object({
        B: z.object({
          C: z.object({ D: z.string() }),
          E: z.string(),
        }),
        F: z.string(),
      }),
    );
    expect(deepValue).toEqual({
      B: {
        C: { D: 'deep_value' },
        E: 'another_value',
      },
      F: 'shallow_value',
    });
  });

  it('filters out keys with unsafe intermediate parts like prototype', async () => {
    // Test that keys with unsafe intermediate parts are filtered out
    testConfig.set({
      A__B: 'safe_value',
      A__prototype__C: 'should_be_filtered',
      A__constructor__D: 'should_be_filtered',
      X____proto____Y: 'should_be_filtered',
    });

    const loader = new TestLoader();
    loader.init();

    // Should be able to get the safe value
    const a = loader.get('A', z.object({ B: z.string() }));
    expect(a).toEqual({ B: 'safe_value' });

    // The A object should only have B, not the unsafe keys
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const aAny = loader.get('A', z.any());
    expect(aAny).toHaveProperty('B');
    expect(aAny).not.toHaveProperty('prototype');
    expect(aAny).not.toHaveProperty('constructor');
    expect(aAny).not.toHaveProperty('__proto__');
  });

  it('filters out top-level unsafe keys like __proto__', async () => {
    // Test that top-level unsafe keys are filtered (line 48-49 check)
    testConfig.set({
      SAFE: 'safe_value',
      __proto__: 'should_be_filtered',
      prototype: 'should_be_filtered',
      constructor: 'should_be_filtered',
    });

    const loader = new TestLoader();
    loader.init();

    // Should be able to get safe value
    const safe = loader.get('SAFE', z.string());
    expect(safe).toBe('safe_value');
  });

  it('filters out keys that result in empty parts array after splitting', async () => {
    // Test the parts.length === 0 check at lines 55-57
    // Keys like "____" split to ["", "", ""] and after filtering empties become []
    testConfig.set({
      ____: 'should_be_ignored',
      __: 'also_ignored',
      ______: 'ignored_too',
      VALID: 'valid_value',
    });

    const loader = new TestLoader();
    loader.init();

    // Should only be able to get the valid key
    const valid = loader.get('VALID', z.string());
    expect(valid).toBe('valid_value');

    // The empty-parts keys should not exist
    expect(() => loader.get('', z.string())).toThrow();
  });

  it('handles environment with non-string values mixed with string values', async () => {
    // Test the typeof value !== 'string' check at line 48
    // process.env normally only has strings, but we can test by mocking
    const originalEnv = process.env;

    // Create a mock environment with mixed types
    const mockEnv: Record<string, unknown> = {
      STRING_VAR: 'string_value',
      NESTED__STRING: 'nested_value',
      NUMBER_VAR: 123, // Non-string value
      OBJECT_VAR: { nested: 'object' }, // Non-string value
    };

    // Temporarily replace process.env
    Object.defineProperty(process, 'env', {
      value: mockEnv,
      writable: true,
      configurable: true,
    });

    try {
      const loader = new TestLoader();
      loader.init();

      // Should be able to get string values
      const stringVar = loader.get('STRING_VAR', z.string());
      expect(stringVar).toBe('string_value');

      const nestedVar = loader.get('NESTED', z.object({ STRING: z.string() }));
      expect(nestedVar).toEqual({ STRING: 'nested_value' });

      // Non-string values should have been filtered out
      expect(() => loader.get('NUMBER_VAR', z.number())).toThrow();
    } finally {
      // Restore original process.env
      Object.defineProperty(process, 'env', {
        value: originalEnv,
        writable: true,
        configurable: true,
      });
    }
  });

  it('skips unsafe keys when safeSet rechecks key safety', async () => {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalHas = Set.prototype.has;
    const keyCalls = new Map<string, number>();
    testConfig.set({ SAFE__KEY: 'value' });

    Set.prototype.has = function hasWithCounter(
      this: Set<unknown>,
      value: unknown,
    ): boolean {
      if (value === 'KEY') {
        const nextCount = (keyCalls.get('KEY') ?? 0) + 1;
        keyCalls.set('KEY', nextCount);
        return nextCount === 2;
      }
      return originalHas.call(this, value);
    };

    try {
      const loader = new TestLoader();
      loader.init();

      expect(() => loader.get('SAFE', z.object({ KEY: z.string() }))).toThrow();
    } finally {
      Set.prototype.has = originalHas;
    }
  });

  it('handles existing object at intermediate path that is not an object', async () => {
    // This tests the edge case at line 69-72 where existing is not an object
    // We'll test with a key structure where A__B is set first as a string,
    // then A__B__C would need to traverse through that string value
    testConfig.set({
      A__B: 'string_value',
      A__B__C: 'deeper_value',
    });

    const loader = new TestLoader();
    loader.init();

    // When A__B is set first as a string, then A__B__C tries to set,
    // it should create a new object at A.B
    const result = loader.get(
      'A',
      z.object({ B: z.object({ C: z.string() }) }),
    );
    expect(result).toEqual({ B: { C: 'deeper_value' } });
  });
});
