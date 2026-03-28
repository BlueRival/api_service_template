import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { V1Controller as V1ControllerType } from './v1.controller.js';
import type { ExampleService as ExampleServiceType } from '../../services/example/service.js';
import { mockLogger } from '../../../test/utils/setup.js';
import {
  ClinicianChoices,
  ClinicianSearchParams,
} from '../../services/example/types.js';
import { BadRequestError } from '../../lib/errors.js';

// Mock the ExampleService
vi.mock('../../services/example/service.js', () => {
  return {
    ExampleService: class MockExampleService {
      search(params: ClinicianSearchParams): Promise<ClinicianChoices> {
        // Mock implementation that validates at least one param is required
        if (Object.keys(params).length < 1) {
          throw new BadRequestError(
            'At least one search parameter is required',
          );
        }

        return Promise.resolve({
          choices: [
            {
              id: 'abc',
              name: 'John',
            },
            {
              id: 'xyz',
              name: 'Sally',
            },
          ],
        });
      }
    },
  };
});

describe('V1Controller', () => {
  let v1Controller: V1ControllerType;
  let exampleService: ExampleServiceType;

  beforeEach(async () => {
    // Reset mock counters and last logger call
    vi.clearAllMocks();
    mockLogger();
    vi.resetModules();

    const [{ V1Controller }, { ExampleService }, { ConfigService }] =
      await Promise.all([
        import('./v1.controller.js'),
        import('../../services/example/service.js'),
        import('../../config/services/config.service.js'),
      ]);

    // Create service instance
    exampleService = new ExampleService(new ConfigService());

    // Create the controller instance with the mocked service
    v1Controller = new V1Controller(exampleService);
  });

  it('should be defined', () => {
    expect(v1Controller).toBeDefined();
  });

  describe('search', () => {
    it('should return the correct search results', async () => {
      // Prepare test parameters
      const searchParams: ClinicianSearchParams = {
        name: 'John',
      };

      // Create a spy on the exampleService.search method
      const searchSpy = vi.spyOn(exampleService, 'search');

      // Call the search endpoint
      const response: ClinicianChoices =
        await v1Controller.search(searchParams);

      // Check that the exampleService.search method was called with the correct parameters
      expect(searchSpy).toHaveBeenCalledWith(searchParams);

      // Check that the response is defined and has choices
      expect(response).toBeDefined();
      expect(response.choices).toHaveLength(2);
      expect(response.choices[0].name).toBe('John');
    });

    it('should throw an error when no search parameters are provided', async () => {
      // Prepare empty search parameters
      const searchParams: ClinicianSearchParams = {};

      // Call the search endpoint and expect it to throw
      await expect(v1Controller.search(searchParams)).rejects.toThrow(
        'At least one search parameter is required',
      );
    });
  });

  describe('searchSecure', () => {
    it('should return the correct search results from secured endpoint', async () => {
      // Prepare test parameters
      const searchParams: ClinicianSearchParams = {
        id: 'abc',
      };

      // Create a spy on the exampleService.search method
      const searchSpy = vi.spyOn(exampleService, 'search');

      // Call the searchSecure endpoint
      const response: ClinicianChoices =
        await v1Controller.searchSecure(searchParams);

      // Check that the exampleService.search method was called with the correct parameters
      expect(searchSpy).toHaveBeenCalledWith(searchParams);

      // Check that the response is defined and has choices
      expect(response).toBeDefined();
      expect(response.choices).toHaveLength(2);
      expect(response.choices[0].id).toBe('abc');
    });

    it('should throw an error when no search parameters are provided to secure endpoint', async () => {
      // Prepare empty search parameters
      const searchParams: ClinicianSearchParams = {};

      // Call the searchSecure endpoint and expect it to throw
      await expect(v1Controller.searchSecure(searchParams)).rejects.toThrow(
        'At least one search parameter is required',
      );
    });
  });
});
