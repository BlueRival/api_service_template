import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { AuthService as AuthServiceType } from './auth.service.js';
import type { ConfigService as ConfigServiceType } from '../../config/services/config.service.js';
import { loadService } from '../../../test/utils/loader.js';
import { createTestConfig } from '../../../test/utils/config.js';
import { mockLogger } from '../../../test/utils/setup.js';

describe('AuthService', () => {
  let service: AuthServiceType;
  let configService: ConfigServiceType;
  const testConfig = createTestConfig();

  beforeEach(async () => {
    testConfig.beforeEach();
    mockLogger();
    testConfig.set({ AUTH__API_TOKENS: 'token1,token2, token3' });

    // Load the service with its dependency
    // Use import functions so paths resolve relative to this file
    const { service: authService, module } = await loadService<AuthServiceType>(
      () => import('./auth.service.js'),
      {
        dependencies: [() => import('../../config/services/config.service.js')],
      },
    );

    service = authService;

    // Get ConfigService from the module
    const { ConfigService: ConfigServiceClass } =
      await import('../../config/services/config.service.js');
    configService = module.get(ConfigServiceClass);
  });

  afterEach(() => {
    testConfig.afterEach();
  });

  describe('onModuleInit', () => {
    it('should load API tokens from config on initialization', async () => {
      // Act
      service.onModuleInit();

      // Assert
      expect(service.validateToken('token1')).toBe(true);
      expect(service.validateToken('token2')).toBe(true);
      expect(service.validateToken('token3')).toBe(true);
    });

    it('should throw an error if API tokens are not configured', () => {
      // Arrange
      vi.spyOn(configService, 'get').mockReturnValue({ API_TOKENS: '' } as any);

      // Act & Assert
      expect(() => service.onModuleInit()).toThrow(
        'Authentication tokens not found',
      );
    });

    it('should throw an error if API_TOKENS is not in config', () => {
      // Arrange
      vi.spyOn(configService, 'get').mockReturnValue({} as any);

      // Act & Assert
      expect(() => service.onModuleInit()).toThrow(
        'Authentication tokens not found',
      );
    });
  });

  describe('validateToken', () => {
    it('should return true for valid token', () => {
      // Arrange
      vi.spyOn(configService, 'get').mockReturnValue({
        API_TOKENS: 'valid-token',
      } as any);
      service.onModuleInit();

      // Act
      const result = service.validateToken('valid-token');

      // Assert
      expect(result).toBe(true);
    });

    it('should return false for invalid token', () => {
      // Arrange
      vi.spyOn(configService, 'get').mockReturnValue({
        API_TOKENS: 'valid-token',
      } as any);
      service.onModuleInit();

      // Act
      const result = service.validateToken('invalid-token');

      // Assert
      expect(result).toBe(false);
    });

    it('should return false before initialization (empty token list)', () => {
      // Act
      const result = service.validateToken('any-token');

      // Assert
      expect(result).toBe(false);
    });
  });
});
