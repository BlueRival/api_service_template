import { describe, it, expect } from 'vitest';
import {
  NotFoundError,
  BadRequestError,
  InternalServerError,
  UnauthorizedError,
  ForbiddenError,
  RateLimitError,
  RequestTimeoutError,
  ServiceUnavailableError,
} from './errors.js';
import { HttpException } from '@nestjs/common';

describe('Error Classes', () => {
  // A helper to test both a custom and default message
  const testError = (
    ErrorClass: new (message: string) => HttpException & { code: number },
    expectedCode: number,
  ) => {
    it(`should create an instance of ${ErrorClass.name} with a provided message and code ${expectedCode}`, () => {
      const customMessage = 'Test error message';
      const errorInstance = new ErrorClass(customMessage);
      expect(errorInstance.message).toBe(customMessage);
      expect(errorInstance.code).toBe(expectedCode);
      expect(errorInstance).toBeInstanceOf(Error);

      expect(Object.keys(errorInstance)).toEqual(
        expect.arrayContaining(['code']),
      );
    });
  };

  testError(NotFoundError, 404);
  testError(BadRequestError, 400);
  testError(InternalServerError, 500);
  testError(UnauthorizedError, 401);
  testError(ForbiddenError, 403);
  testError(RateLimitError, 429);
  testError(RequestTimeoutError, 408);
  testError(ServiceUnavailableError, 503);
});
