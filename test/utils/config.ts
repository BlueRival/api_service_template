import process from 'process';

const PROTOTYPE_POLLUTION_KEYS = new Set([
  '__proto__',
  'prototype',
  'constructor',
]);

const hasOwn = (obj: object, key: PropertyKey): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

function isSafeKey(key: string): boolean {
  return !PROTOTYPE_POLLUTION_KEYS.has(key);
}

type EnvRecord = Record<string, string | undefined>;

function safeDeleteProperty(obj: EnvRecord, key: string): void {
  if (!isSafeKey(key) || !hasOwn(obj, key)) {
    return;
  }
  Reflect.deleteProperty(obj, key);
}

function safeSetProperty(
  obj: EnvRecord,
  key: string,
  value: string | undefined,
): void {
  if (!isSafeKey(key)) {
    return;
  }
  if (value === undefined) {
    Reflect.deleteProperty(obj, key);
  } else {
    Reflect.set(obj, key, value);
  }
}

/**
 * Utility function that makes object2 look exactly like object1.
 * Deletes all fields in object2, then copies all fields from object1 into object2.
 * Modifies object2 in place without creating a new object.
 */
function synchronizeObjects(source: EnvRecord, target: EnvRecord): void {
  // Delete all fields in target
  Object.keys(target).forEach((key) => {
    safeDeleteProperty(target, key);
  });

  // Copy all fields from source into target
  Object.entries(source).forEach(([key, value]) => {
    if (hasOwn(source, key)) {
      safeSetProperty(target, key, value);
    }
  });
}

class TestConfig {
  private inTest: boolean = false;
  private savedEnv: EnvRecord = {};

  /**
   * Call this in the beforeEach() handler of a test suite.
   * Saves a copy of process.env for later restoration.
   * Can be called when out of test (either new instance or after afterEach()).
   */
  beforeEach(): void {
    if (this.inTest) {
      throw new Error(
        'beforeEach() called while already in test. ' +
          'Call afterEach() first before calling beforeEach() again.',
      );
    }

    // Save a copy of process.env using synchronizeObjects
    synchronizeObjects(process.env, this.savedEnv);
    this.inTest = true;
  }

  /**
   * Call this in the afterEach() handler of a test suite.
   * Restores process.env to the state saved in beforeEach().
   * Can only be called when in test (after beforeEach() has been called).
   */
  afterEach(): void {
    if (!this.inTest) {
      throw new Error(
        'afterEach() called while out of test. ' +
          'Call beforeEach() first before calling afterEach().',
      );
    }

    // Restore process.env from saved state using synchronizeObjects
    synchronizeObjects(this.savedEnv, process.env);
    this.inTest = false;
  }

  /**
   * Call this in tests to set process.env fields.
   * Can only be called when in test (after beforeEach() has been called and before afterEach()).
   */
  set(env: EnvRecord): void {
    if (!this.inTest) {
      throw new Error(
        'set() called while out of test. ' +
          'Call beforeEach() first before calling set().',
      );
    }

    // Set the provided env vars
    Object.entries(env).forEach(([key, value]) => {
      if (!hasOwn(env, key)) {
        return;
      }
      safeSetProperty(process.env, key, value);
    });
  }
}

/**
 * Factory function that returns a new instance of TestConfig.
 * Use this to create a test config manager for your test suite.
 *
 * @example
 * ```ts
 * const testConfig = createTestConfig();
 *
 * beforeEach(() => {
 *   testConfig.beforeEach();
 * });
 *
 * afterEach(() => {
 *   testConfig.afterEach();
 * });
 *
 * it('should test something', () => {
 *   testConfig.set({ MY_VAR: 'value' });
 *   // ... test code
 * });
 * ```
 */
export function createTestConfig(): TestConfig {
  return new TestConfig();
}
