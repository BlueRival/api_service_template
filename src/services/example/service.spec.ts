import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { ExampleService as ExampleServiceType } from './service.js';
import { ClinicianSearchParams } from './types.js';
import { BadRequestError } from '../../lib/errors.js';
import { loadService } from '../../../test/utils/loader.js';
import { mockLogger } from '../../../test/utils/setup.js';

describe('ExampleService', () => {
  let exampleService: ExampleServiceType;

  beforeEach(async () => {
    // Reset mocks
    vi.clearAllMocks();
    mockLogger();

    // Load the service and its dependency via the shared loader
    const { service } = await loadService<ExampleServiceType>(
      () => import('./service.js'),
      {
        dependencies: [() => import('../../config/services/config.service.js')],
      },
    );

    exampleService = service;
  });

  it('should be defined', () => {
    expect(exampleService).toBeDefined();
  });

  describe('search', () => {
    it('should throw BadRequestError when parameter types are invalid', async () => {
      // Invalid types for schema: id should be string
      const params = { id: 123 } as unknown as ClinicianSearchParams;

      await expect(exampleService.search(params)).rejects.toThrow(
        BadRequestError,
      );
      await expect(exampleService.search(params)).rejects.toThrow(
        'Invalid search parameters',
      );
    });

    it('should throw BadRequestError when no parameters are provided', async () => {
      // Empty search parameters
      const params: ClinicianSearchParams = {};

      // Expect the search to throw a BadRequestError
      await expect(exampleService.search(params)).rejects.toThrow(
        BadRequestError,
      );
      await expect(exampleService.search(params)).rejects.toThrow(
        'At least one search parameter is required',
      );
    });

    it('should filter by id correctly', async () => {
      // Search by ID
      const params: ClinicianSearchParams = { id: 'abc' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].id).toBe('abc');
      expect(result.choices[0].name).toBe('John Smith');
    });

    it('should filter by name correctly', async () => {
      // Search by name
      const params: ClinicianSearchParams = { name: 'sal' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].id).toBe('xyz');
      expect(result.choices[0].name).toBe('Sally Ann');
    });

    it('should handle case-insensitive name filtering', async () => {
      // Search with mixed case
      const params: ClinicianSearchParams = { name: 'JOHN' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].id).toBe('abc');
      expect(result.choices[0].name).toBe('John Smith');
    });

    it('should return empty choices when no matches are found', async () => {
      // Search with non-existent name
      const params: ClinicianSearchParams = { name: 'NonExistentName' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(0);
    });

    it("should return empty choices when id doesn't match", async () => {
      // Search with non-existent ID
      const params: ClinicianSearchParams = { id: 'nonexistent' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(0);
    });

    it('should filter by both id and name when both are provided', async () => {
      // Search with both id and name that match the same record
      const params: ClinicianSearchParams = { id: 'abc', name: 'john' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].id).toBe('abc');
      expect(result.choices[0].name).toBe('John Smith');
    });

    it('should return empty choices when id and name criteria conflict', async () => {
      // Search with id that matches one record but name that matches another
      const params: ClinicianSearchParams = { id: 'abc', name: 'sally' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(0);
    });

    it('should return all records when partial name matches all', async () => {
      // Search with partial name that matches multiple records
      const params: ClinicianSearchParams = { name: 's' };

      const result = await exampleService.search(params);

      expect(result).toBeDefined();
      expect(result.choices).toHaveLength(2); // Both 'Sally' and 'John' contain 'a'
    });
  });
});
