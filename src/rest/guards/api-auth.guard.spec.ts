import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { loadService } from '../../../test/utils/loader.js';
import type { ApiAuthGuard as ApiAuthGuardType } from './api-auth.guard.js';
import { mockLogger } from '../../../test/utils/setup.js';

// Mock @nestjs/common before importing anything that uses it
vi.mock('@nestjs/common', async () => {
  const actual = await vi.importActual('@nestjs/common');
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return {
    ...(actual as any),
    SetMetadata: vi.fn().mockReturnValue('SetMetadata result'),
    UseGuards: vi.fn().mockReturnValue('UseGuards result'),
    applyDecorators: vi.fn((...decorators: unknown[]) => decorators),
  };
});

let guard: ApiAuthGuardType;
let RequireApiAuth: () => unknown[];
import { SetMetadata, UseGuards } from '@nestjs/common';
import type { AuthService } from '../../auth/services/auth.service.js';

describe('ApiAuthGuard', () => {
  let authService: AuthService;
  let mockExecutionContext: ExecutionContext;

  // Helper function to reduce duplicate code
  const setupMockRequest = (apiKey?: string) => {
    const mockRequest = {
      headers: apiKey ? { 'x-api-key': apiKey } : {},
    };
    vi.spyOn(mockExecutionContext.switchToHttp(), 'getRequest').mockReturnValue(
      mockRequest,
    );
    return mockRequest;
  };

  beforeEach(async () => {
    mockLogger();
    // Explicitly import the guard class and pass it to the loader to avoid picking the decorator factory
    const { ApiAuthGuard: ApiAuthGuardClass } =
      await import('./api-auth.guard.js');

    // Load the guard class with its dependencies via the shared loader
    const { service, module } = await loadService<ApiAuthGuardType>(
      ApiAuthGuardClass,
      {
        dependencies: [
          () => import('../../auth/services/auth.service.js'),
          () => import('../../config/services/config.service.js'),
        ],
      },
    );
    guard = service;

    // Also grab the decorator factory from the same module for its tests
    const mod = await import('./api-auth.guard.js');
    RequireApiAuth = mod.RequireApiAuth as unknown as () => unknown[];

    // Get dependency instances from the module for spying
    const { AuthService: AuthServiceClass } =
      await import('../../auth/services/auth.service.js');
    authService = module.get(AuthServiceClass);

    mockExecutionContext = {
      switchToHttp: vi.fn().mockReturnValue({
        getRequest: vi.fn(),
      }),
    } as unknown as ExecutionContext;
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should allow access for valid API key', () => {
    // Arrange
    setupMockRequest('valid-api-key');
    const validateTokenSpy = vi
      .spyOn(authService, 'validateToken')
      .mockReturnValue(true);

    // Act
    const result = guard.canActivate(mockExecutionContext);

    // Assert
    expect(result).toBe(true);
    expect(validateTokenSpy).toHaveBeenCalledWith('valid-api-key');
  });

  it('should throw UnauthorizedException for missing API key', () => {
    // Arrange
    setupMockRequest();

    // Act & Assert
    expect(() => guard.canActivate(mockExecutionContext)).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(mockExecutionContext)).toThrow(
      'Authorization is required',
    );
  });

  it('should throw UnauthorizedException for invalid API key', () => {
    // Arrange
    setupMockRequest('invalid-api-key');
    const validateTokenSpy = vi
      .spyOn(authService, 'validateToken')
      .mockReturnValue(false);

    // Act & Assert
    expect(() => guard.canActivate(mockExecutionContext)).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(mockExecutionContext)).toThrow(
      'Invalid API key',
    );
    expect(validateTokenSpy).toHaveBeenCalledWith('invalid-api-key');
  });

  it('should trim API key before validation', () => {
    // Arrange
    setupMockRequest('  valid-api-key  ');
    const validateTokenSpy = vi
      .spyOn(authService, 'validateToken')
      .mockReturnValue(true);

    // Act
    const result = guard.canActivate(mockExecutionContext);

    // Assert
    expect(result).toBe(true);
    expect(validateTokenSpy).toHaveBeenCalledWith('valid-api-key');
  });
});

describe('RequireApiAuth', () => {
  beforeEach(async () => {
    mockLogger();
    // Ensure the module is imported and get the decorator factory
    const mod = await import('./api-auth.guard.js');
    RequireApiAuth = mod.RequireApiAuth as unknown as () => unknown[];
  });
  it('should apply SetMetadata and UseGuards decorators', () => {
    // Act
    const result = RequireApiAuth();

    // Assert
    expect(SetMetadata).toHaveBeenCalledWith('requiresApiAuth', true);
    expect(UseGuards).toHaveBeenCalled();
    // Make sure the array contains the expected results
    expect(result).toContain('SetMetadata result');
    expect(result).toContain('UseGuards result');
  });
});
