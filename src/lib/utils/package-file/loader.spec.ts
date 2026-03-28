import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PackageFileLoader as RawPackageFileLoader,
  PackageJsonSchema,
} from './loader.js';

// Use vi.hoisted to create a mock data container that's available during hoisting
const mockPackageData = vi.hoisted(() => ({
  current: {
    name: 'test-package',
    version: '1.0.0',
    description: 'Test package',
  },
}));

// Mock the package.json import using the hoisted data with a getter function
vi.mock('../../../../package.json', () => {
  return {
    get default() {
      return mockPackageData.current;
    },
  };
});

describe('PackageFileLoader', () => {
  // Import types at module level but import the class dynamically in tests
  let PackageFileLoader: typeof RawPackageFileLoader;

  beforeEach(async () => {
    // Reset to default values before each test
    mockPackageData.current = {
      name: 'test-package',
      version: '1.0.0',
      description: 'Test package',
    };

    // Clear module cache and reimport to get fresh instance with current mock data
    vi.resetModules();
    const module = await import('./loader.js');
    PackageFileLoader = module.PackageFileLoader;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should successfully load a valid package.json', () => {
    const loader = new PackageFileLoader();
    const packageInfo = loader.get();

    expect(packageInfo).toEqual({
      name: 'test-package',
      version: '1.0.0',
      description: 'Test package',
    });
  });

  it('should clone the package data to prevent mutation', () => {
    const loader = new PackageFileLoader();
    const packageInfo = loader.get();

    packageInfo.version = 'test';

    expect(packageInfo).not.toBe(loader['package']); // Private property access
    expect(packageInfo).not.toStrictEqual(loader['package']);
  });

  it('should handle package.json with all optional fields', () => {
    // Set up complex package data for this test
    const complexPackage = {
      name: 'complex-package',
      version: '2.0.0',
      description: 'Complex test package',
      main: 'dist/index.js',
      scripts: { test: 'vitest', build: 'tsc' },
      dependencies: { zod: '^3.24.1' },
      devDependencies: { vitest: '^3.0.5' },
      peerDependencies: { typescript: '^5.0.0' },
      optionalDependencies: { chalk: '^5.0.0' },
      author: {
        name: 'Test Author',
        email: 'test@example.com',
        url: 'https://example.com',
      },
      license: 'MIT',
      homepage: 'https://example.com',
      repository: {
        type: 'git',
        url: 'https://github.com/example/repo.git',
      },
      keywords: ['test', 'package'],
      bugs: {
        url: 'https://github.com/example/repo/issues',
        email: 'bugs@example.com',
      },
    };

    mockPackageData.current =
      complexPackage as unknown as typeof mockPackageData.current;

    const loader = new PackageFileLoader();
    const packageInfo = loader.get();

    expect(packageInfo).toEqual(complexPackage);
  });

  it('should handle author as a string', () => {
    mockPackageData.current = {
      name: 'string-author-package',
      version: '1.0.0',
      author: 'Test Author <test@example.com> (https://example.com)',
    } as unknown as typeof mockPackageData.current;

    const loader = new PackageFileLoader();
    const packageInfo = loader.get();

    expect(packageInfo.author).toBe(
      'Test Author <test@example.com> (https://example.com)',
    );
  });

  it('should handle repository as a string', () => {
    mockPackageData.current = {
      name: 'string-repo-package',
      version: '1.0.0',
      repository: 'github:example/repo',
    } as unknown as typeof mockPackageData.current;

    const loader = new PackageFileLoader();
    const packageInfo = loader.get();

    expect(packageInfo.repository).toBe('github:example/repo');
  });

  it('should handle bugs as a string', () => {
    mockPackageData.current = {
      name: 'string-bugs-package',
      version: '1.0.0',
      bugs: 'https://github.com/example/repo/issues',
    } as unknown as typeof mockPackageData.current;

    const loader = new PackageFileLoader();
    const packageInfo = loader.get();

    expect(packageInfo.bugs).toBe('https://github.com/example/repo/issues');
  });

  it('should throw an error when package.json is invalid (missing required fields)', () => {
    mockPackageData.current = {
      // Missing required name field
      version: '1.0.0',
    } as unknown as typeof mockPackageData.current;

    expect(() => new PackageFileLoader()).toThrow();
  });

  it('should throw an error when package.json has invalid field types', () => {
    mockPackageData.current = {
      name: 123, // Should be a string
      version: '1.0.0',
    } as unknown as typeof mockPackageData.current;

    expect(() => new PackageFileLoader()).toThrow();
  });

  it('should throw an error when package.json has invalid nested field types', () => {
    mockPackageData.current = {} as unknown as typeof mockPackageData.current;

    expect(() => new PackageFileLoader()).toThrow();
  });

  it('should validate PackageJsonSchema directly with various inputs', () => {
    // Test minimal valid package
    const minimalPackage = {
      name: 'minimal',
      version: '1.0.0',
    };
    const minimalResult = PackageJsonSchema.safeParse(minimalPackage);
    expect(minimalResult.success).toBe(true);

    // Test with invalid name (not string)
    const invalidNamePackage = {
      name: 123,
      version: '1.0.0',
    };
    const invalidNameResult = PackageJsonSchema.safeParse(invalidNamePackage);
    expect(invalidNameResult.success).toBe(false);

    // Test with invalid version (not string)
    const invalidVersionPackage = {
      name: 'test',
      version: 1.0,
    };
    const invalidVersionResult = PackageJsonSchema.safeParse(
      invalidVersionPackage,
    );
    expect(invalidVersionResult.success).toBe(false);

    // Test with invalid scripts (not record of strings)
    const invalidScriptsPackage = {
      name: 'test',
      version: '1.0.0',
      scripts: {
        test: 123,
      },
    };
    const invalidScriptsResult = PackageJsonSchema.safeParse(
      invalidScriptsPackage,
    );
    expect(invalidScriptsResult.success).toBe(false);

    // Test with invalid author object
    const invalidAuthorPackage = {
      name: 'test',
      version: '1.0.0',
      author: {
        name: 'Test Author',
        email: 123, // Should be string
      },
    };
    const invalidAuthorResult =
      PackageJsonSchema.safeParse(invalidAuthorPackage);
    expect(invalidAuthorResult.success).toBe(false);
  });
});
