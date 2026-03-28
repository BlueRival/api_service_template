import { Test, TestingModule } from '@nestjs/testing';
import type { Type } from '@nestjs/common';

/**
 * Type for a service import - can be a path string, import function, or class
 */
type ServiceImport<T = unknown> =
  | string
  | (() => Promise<Record<string, unknown>>)
  | Type<T>;

/**
 * Function to resolve a dependency class to an import path or import function.
 * Returns null if the dependency should be skipped (e.g., for primitives, mocks, etc.)
 */
export type DependencyResolver = (
  dependencyType: Type<unknown>,
  dependencyName: string,
) => ServiceImport | null;

/**
 * Type guard to check if something is an import function (not a class)
 */
function isImportFunction<T>(
  value: ServiceImport<T>,
): value is () => Promise<Record<string, unknown>> {
  if (typeof value !== 'function') {
    return false;
  }
  // Classes have prototype.constructor === themselves, import functions don't
  const fnValue: unknown = value;
  const prototype: unknown =
    typeof fnValue === 'function'
      ? (fnValue as { prototype?: unknown }).prototype
      : undefined;
  const hasConstructor =
    prototype !== undefined &&
    typeof prototype === 'object' &&
    prototype !== null &&
    'constructor' in prototype &&
    (prototype as { constructor?: unknown }).constructor === value;
  return !hasConstructor;
}

/**
 * Options for loading a service
 */
export interface LoadServiceOptions {
  /**
   * Dependencies to provide to the testing module.
   * Can be import paths, import functions, or classes.
   * If autoDiscoverDependencies is true, these are additional dependencies beyond discovered ones.
   */
  dependencies?: ServiceImport[];

  /**
   * Whether to automatically discover and load nested dependencies recursively.
   * Requires a dependencyResolver function to map dependency types to import paths.
   * Defaults to false.
   */
  autoDiscoverDependencies?: boolean;

  /**
   * Function to resolve dependency types to import paths.
   * Required if autoDiscoverDependencies is true.
   * Should return null for dependencies that should be skipped (primitives, mocks, etc.)
   */
  dependencyResolver?: DependencyResolver;

  /**
   * Whether to automatically call lifecycle hooks (onModuleInit, etc.)
   * Defaults to false. If true, will call onModuleInit if the service implements it.
   * If autoDiscoverDependencies is true, will also call lifecycle hooks on discovered dependencies.
   */
  callLifecycleHooks?: boolean;

  /**
   * Custom providers to add to the testing module (for mocks, etc.)
   */
  providers?: unknown[];
}

/**
 * Result of loading a service
 */
export interface LoadServiceResult<T> {
  /**
   * The service instance
   */
  service: T;

  /**
   * The NestJS testing module (useful for getting other services)
   */
  module: TestingModule;
}

/**
 * Interface for services that implement OnModuleInit
 */
interface OnModuleInitService {
  onModuleInit(): void | Promise<void>;
}

/**
 * Type guard to check if a service implements OnModuleInit
 */
function hasOnModuleInit(service: unknown): service is OnModuleInitService {
  return (
    typeof service === 'object' &&
    service !== null &&
    'onModuleInit' in service &&
    typeof (service as { onModuleInit?: unknown }).onModuleInit === 'function'
  );
}

/**
 * Gets constructor parameter types using NestJS's metadata system
 */
function getConstructorDependencies(target: Type<unknown>): Type<unknown>[] {
  // Use reflect-metadata to get constructor parameter types
  // This requires 'reflect-metadata' to be imported (NestJS does this automatically)
  const maybeParamTypes = (
    Reflect as { getMetadata?: (key: string, target: unknown) => unknown }
  ).getMetadata?.('design:paramtypes', target);

  const paramTypes = Array.isArray(maybeParamTypes) ? maybeParamTypes : [];

  return paramTypes.filter((type): type is Type<unknown> => {
    return (
      type !== null &&
      type !== undefined &&
      typeof type === 'function' &&
      type !== Object &&
      type !== String &&
      type !== Number &&
      type !== Boolean &&
      type !== Array
    );
  });
}

/**
 * Recursively discovers and loads all dependencies for a service
 */
async function discoverDependencies(
  serviceClass: Type<unknown>,
  dependencyResolver: DependencyResolver,
  discovered: Set<Type<unknown>> = new Set(),
): Promise<Type<unknown>[]> {
  // Avoid circular dependencies
  if (discovered.has(serviceClass)) {
    return [];
  }
  discovered.add(serviceClass);

  const dependencies: Type<unknown>[] = [];
  const constructorDeps = getConstructorDependencies(serviceClass);

  for (const depType of constructorDeps) {
    // Use resolver to get import path
    const dependencyName = depType.name || 'Unknown';
    const resolved = dependencyResolver(depType, dependencyName);

    if (resolved === null) {
      // Resolver says to skip this dependency (might be a mock or primitive)
      continue;
    }

    // Resolve the dependency import to a class
    const depClass = await resolveServiceImport(resolved);

    // Skip if already discovered (check after resolving to actual class)
    if (discovered.has(depClass)) {
      dependencies.push(depClass);
      continue;
    }

    dependencies.push(depClass);

    // Recursively discover nested dependencies
    const nestedDeps = await discoverDependencies(
      depClass,
      dependencyResolver,
      discovered,
    );
    dependencies.push(...nestedDeps);
  }

  return dependencies;
}

function safeGetProperty(obj: Record<string, unknown>, key: string): unknown {
  if (!Object.prototype.hasOwnProperty.call(obj, key)) {
    return undefined;
  }
  return Reflect.get(obj, key);
}

/**
 * Resolves a service import to a class
 */
async function resolveServiceImport<T>(
  importSpec: ServiceImport<T>,
): Promise<Type<T>> {
  const loadModule = async (
    importer: () => Promise<Record<string, unknown>>,
  ): Promise<Type<T>> => {
    const imported = await importer();
    const importedModule: Record<string, unknown> = imported;

    // Try default export first
    if ('default' in importedModule) {
      const maybeDefault = safeGetProperty(importedModule, 'default');
      if (typeof maybeDefault === 'function') {
        return maybeDefault as Type<T>;
      }
    }

    // Then look for a key ending with Service
    const serviceKey = Object.keys(importedModule).find((key) =>
      /Service$/i.test(key),
    );
    if (serviceKey) {
      const candidate = safeGetProperty(importedModule, serviceKey);
      if (typeof candidate === 'function') {
        return candidate as Type<T>;
      }
    }

    // Fallback: first export that looks like a class (has prototype)
    const firstClass = Object.values(importedModule).find(
      (exp): exp is Type<T> =>
        typeof exp === 'function' &&
        'prototype' in exp &&
        (exp as { prototype?: unknown }).prototype !== undefined,
    );
    if (firstClass) {
      return firstClass;
    }

    throw new Error(
      `Could not find service class in import. ` +
        `Expected a default export, a class ending in "Service", or a class export. ` +
        `Available exports: ${Object.keys(importedModule).join(', ')}`,
    );
  };

  if (typeof importSpec === 'string') {
    // It's a path string - dynamically import it
    // Note: String paths are resolved relative to the loader file location.
    // For relative paths from test files, use import functions instead.
    return loadModule(() => import(importSpec));
  } else if (isImportFunction(importSpec)) {
    return loadModule(importSpec);
  } else {
    // It's already a class (Type<T> is a constructor function)
    return importSpec;
  }
}

/**
 * Loads a NestJS service for testing with automatic dependency injection.
 *
 * This utility handles:
 * - Dynamic imports (after mocks are set up)
 * - Creating a NestJS TestingModule
 * - Dependency injection
 * - Optional lifecycle hook execution
 *
 * @param serviceImport - The service to load. Can be:
 *   - A string path (resolved relative to this file - prefer import functions for relative paths from test files)
 *   - An import function (e.g., () => import('./auth.service.js') - resolves relative to caller)
 *   - A class (if already imported)
 * @param options - Configuration options
 * @returns The service instance and testing module
 *
 * @example
 * ```typescript
 * // Recommended: Use import functions for relative paths
 * const { service } = await loadService<AuthService>(
 *   () => import('./auth.service.js'),
 *   {
 *     dependencies: [() => import('../../config/services/config.service.js')]
 *   }
 * );
 *
 * // With auto-discovery of nested dependencies
 * const { service } = await loadService<AuthService>(
 *   () => import('./auth.service.js'),
 *   {
 *     autoDiscoverDependencies: true,
 *     dependencyResolver: (depType, depName) => {
 *       if (depName === 'ConfigService') {
 *         return () => import('../../config/services/config.service.js');
 *       }
 *       return null;
 *     }
 *   }
 * );
 *
 * // With lifecycle hooks
 * const { service } = await loadService<ConfigService>(
 *   () => import('./config.service.js'),
 *   {
 *     callLifecycleHooks: true
 *   }
 * );
 * ```
 */
export async function loadService<T>(
  serviceImport: ServiceImport<T>,
  options: LoadServiceOptions = {},
): Promise<LoadServiceResult<T>> {
  const {
    dependencies = [],
    autoDiscoverDependencies = false,
    dependencyResolver,
    callLifecycleHooks = false,
    providers = [],
  } = options;

  // Validate options
  if (autoDiscoverDependencies && !dependencyResolver) {
    throw new Error(
      'dependencyResolver is required when autoDiscoverDependencies is true',
    );
  }

  // Resolve the main service import
  const serviceClass = await resolveServiceImport<T>(serviceImport);

  // Collect all dependencies
  const allDependencyClasses: Type<unknown>[] = [];

  // Resolve explicitly provided dependencies
  const explicitDeps = await Promise.all(
    dependencies.map((dep) => resolveServiceImport(dep)),
  );
  allDependencyClasses.push(...explicitDeps);

  // Auto-discover nested dependencies if requested
  if (autoDiscoverDependencies && dependencyResolver) {
    const discoveredDeps = await discoverDependencies(
      serviceClass,
      dependencyResolver,
    );
    // Add discovered dependencies that aren't already in the list
    const existingTypes = new Set([
      serviceClass,
      ...allDependencyClasses,
      ...explicitDeps,
    ]);
    for (const dep of discoveredDeps) {
      if (!existingTypes.has(dep)) {
        allDependencyClasses.push(dep);
        existingTypes.add(dep);
      }
    }
  }

  // Create the testing module
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      serviceClass,
      ...allDependencyClasses,
      ...providers,
    ] as Type<unknown>[],
  }).compile();

  // Get the service instance
  const service = module.get<T>(serviceClass);

  // Call lifecycle hooks if requested
  if (callLifecycleHooks) {
    // Call lifecycle hooks on all services (main service + dependencies)
    const allServices: unknown[] = [
      service,
      ...allDependencyClasses.map((cls) => module.get(cls)),
    ];
    for (const svc of allServices) {
      if (hasOnModuleInit(svc)) {
        await svc.onModuleInit();
      }
    }
  }

  return { service, module };
}
