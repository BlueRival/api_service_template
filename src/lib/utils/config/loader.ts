import process from 'process';
import { SystemLogger } from '../system.logger.js';
import { caughtError } from '../../errors.js';
import { z } from 'zod';
import { Schema, Types } from 'schemary';

interface NestedEnv {
  [key: string]: string | NestedEnv;
}

function hasOwn(obj: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

const PROTOTYPE_POLLUTION_KEYS = new Set([
  '__proto__',
  'prototype',
  'constructor',
]);

function isSafeKey(key: string): boolean {
  return !PROTOTYPE_POLLUTION_KEYS.has(key);
}

// Safe property accessors that use Object.create(null) for prototype-free objects
function safeGet(obj: NestedEnv, key: string): string | NestedEnv | undefined {
  if (!isSafeKey(key) || !hasOwn(obj, key)) {
    return undefined;
  }
  return Reflect.get(obj, key) as string | NestedEnv | undefined;
}

function safeSet(obj: NestedEnv, key: string, value: string | NestedEnv): void {
  if (!isSafeKey(key)) {
    return;
  }
  Reflect.set(obj, key, value);
}

function createSafeObject(): NestedEnv {
  return Object.create(null) as NestedEnv;
}

// Safely nest the flat ENV object
function nestEnvObject(flatEnv: Record<string, unknown>): Types.Object {
  const nestedEnv: NestedEnv = createSafeObject();
  for (const [key, value] of Object.entries(flatEnv)) {
    if (typeof value !== 'string' || !isSafeKey(key)) {
      continue;
    }

    const parts = key.split('__').filter((part) => {
      return Boolean(part);
    });
    if (parts.length === 0) {
      continue;
    }

    let current: NestedEnv = nestedEnv;
    let skipAssignment = false;
    const intermediateParts = parts.slice(0, -1);
    for (const part of intermediateParts) {
      if (!isSafeKey(part)) {
        skipAssignment = true;
        break;
      }

      const existing = safeGet(current, part);
      if (existing === undefined || typeof existing !== 'object') {
        const newObj = createSafeObject();
        safeSet(current, part, newObj);
        current = newObj;
      } else {
        current = existing;
      }
    }

    const leafKey = parts.at(-1);
    if (!skipAssignment && leafKey && isSafeKey(leafKey)) {
      safeSet(current, leafKey, value);
    }
  }
  return nestedEnv;
}

/**
 * This class should only be used directly outside of Nest.js components/controllers/etc. Such as, in the main.mts file.
 * All code that can access the ConfigModule/ConfigService, should load config through that service.
 *
 * The ConfigLoader class is responsible for loading, validating, and managing environment
 * variables for the application. It provides utilities to load environment variables from
 * multiple sources, validate them against a predefined schema, and access them in a type-safe manner.
 */
export class ConfigLoader {
  private env!: Types.Object;
  private readonly logger: SystemLogger = new SystemLogger();

  constructor(context: string = 'ConfigUtility') {
    this.logger.setContext(context);
  }

  init(): void {
    const mergedEnv = process.env as Record<string, string>;

    this.logger.log('Using process.env for configuration');
    this.logger.debug(
      'effective environment variables: ' + JSON.stringify(mergedEnv),
    );

    // Nest variables before validation
    this.env = nestEnvObject(mergedEnv);

    this.logger.debug(
      'Parsed environment variables: ' + JSON.stringify(this.env),
    );
  }

  /**
   * Retrieves a configuration value for a given key and validates it using the provided Zod schema.
   * The return type is inferred from the schema.
   *
   * @param key - The key to retrieve from the configuration.
   * @param schema - The Zod schema to validate the configuration value.
   * @returns The validated configuration value, typed as the inferred type from the schema.
   * @throws Error if the configuration value fails validation.
   */
  get<T extends z.ZodType<unknown, any, unknown>>(
    key: string,
    schema: T,
  ): z.infer<typeof schema> {
    try {
      return Schema.extract(this.env, key, schema);
    } catch (error) {
      // Improve the error message to specify this is a configuration error
      const e = caughtError(error);
      throw new Error(`Configuration Error at Key: ${key}: ${e.message}`);
    }
  }
}
