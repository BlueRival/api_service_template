import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  StatusController as StatusControllerOriginal,
  StatusResponse,
} from './status.controller.js';
import { PackageFileLoader } from '../../lib/utils/package-file/loader.js';
import { getMockLoggerHistory, mockLogger } from '../../../test/utils/setup.js';

// Mock the PackageFileLoader
vi.mock('../../lib/utils/package-file/loader.js', () => {
  const mockPackageData = {
    name: 'api-service-template',
    version: '1.2.3-test',
    description: 'Test package',
  };

  return {
    PackageFileLoader: class MockPackageFileLoader {
      get() {
        return mockPackageData;
      }
    },
  };
});

describe('StatusController', () => {
  let statusController: StatusControllerOriginal;

  beforeEach(async () => {
    // Reset mock counters and last logger call
    vi.clearAllMocks();
    mockLogger();
    vi.resetModules();

    const { StatusController } = await import('./status.controller.js');
    // Create the controller instance
    statusController = new StatusController();
  });

  it('should be defined', () => {
    expect(statusController).toBeDefined();
  });

  it('should load package information on construction', async () => {
    // Create a spy on the PackageFileLoader
    const packageLoaderSpy = vi.spyOn(PackageFileLoader.prototype, 'get');

    const { StatusController } = await import('./status.controller.js');

    // Create a new instance to trigger the constructor
    const controller = new StatusController();

    // Verify the package loader was called
    expect(packageLoaderSpy).toHaveBeenCalled();
    expect(controller).toBeDefined();
  });

  describe('status', () => {
    it('should return the correct data from package.json', async () => {
      // Call the status endpoint
      const response: StatusResponse = await statusController.status();

      // Check that the response contains the expected version
      expect(response).toBeDefined();
      expect(response.version).toBe('1.2.3-test');
      expect(response.name).toBe('api-service-template');
    });

    it('should log debug information when handling a status request', async () => {
      // Create a spy on the logger.ifSync method
      const loggerSpy = vi.spyOn(statusController['logger'], 'ifSync');

      // Call the status endpoint
      await statusController.status();

      // Check that the logger.ifSync method was called
      expect(loggerSpy).toHaveBeenCalled();
    });

    it('should execute the debug handler and log the status request', async () => {
      // Call the status endpoint
      await statusController.status();

      const logHistory = getMockLoggerHistory();

      expect(logHistory).toMatchObject([
        { type: 'context', value: { context: 'GlobalExceptionFilter' } },
        { type: 'context', value: { context: 'StatusController' } },
        { type: 'debug', value: { message: 'Received status request' } },
      ]);

      // Verify the logger call details
      // expect(logHistory).not.toBeNull();
      // expect(logHistory?.type).toBe('debug');
      // expect(logHistory?.message).toBe('Received status request');
    });
  });
});
