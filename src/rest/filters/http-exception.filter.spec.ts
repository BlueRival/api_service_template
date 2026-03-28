import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HttpException, HttpStatus, ArgumentsHost } from '@nestjs/common';
import { getMockLoggerHistory, mockLogger } from '../../../test/utils/setup.js';
import { BadRequestError } from '../../lib/errors.js';
import {
  RestErrorResponse,
  RestErrorResponseSchema,
} from './http-exception.types.js';

// Mock Response object
class MockResponse {
  private statusCode: number = 200;
  private jsonData: any = null;

  status(code: number) {
    this.statusCode = code;
    return this;
  }

  json(data: any) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    this.jsonData = data;
    return this;
  }

  getStatusCode() {
    return this.statusCode;
  }

  getJsonData() {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.jsonData;
  }
}

// Mock ArgumentsHost
function createMockArgumentsHost(response: MockResponse) {
  return {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({}),
    }),
  } as ArgumentsHost;
}

describe('RestErrorResponseSchema', () => {
  it('should validate a valid error response', () => {
    const validResponse = {
      statusCode: 400,
      message: 'Bad Request',
      timestamp: new Date().toISOString(),
    };

    const result = RestErrorResponseSchema.safeParse(validResponse);
    expect(result.success).toBe(true);
  });

  it('should reject an invalid status code', () => {
    const invalidResponse = {
      statusCode: 0, // Less than minimum 100
      message: 'Bad Request',
      timestamp: new Date().toISOString(),
    };

    const result = RestErrorResponseSchema.safeParse(invalidResponse);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].code).toBe('too_small');
      expect(result.error.issues[0].path[0]).toBe('statusCode');
    }
  });

  it('should reject an empty message', () => {
    const invalidResponse = {
      statusCode: 400,
      message: '', // Empty message
      timestamp: new Date().toISOString(),
    };

    const result = RestErrorResponseSchema.safeParse(invalidResponse);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].code).toBe('too_small');
      expect(result.error.issues[0].path[0]).toBe('message');
    }
  });

  it('should reject an invalid timestamp', () => {
    const invalidResponse = {
      statusCode: 400,
      message: 'Bad Request',
      timestamp: 'not-a-date',
    };

    const result = RestErrorResponseSchema.safeParse(invalidResponse);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].code).toBe('invalid_string');
      expect(result.error.issues[0].path[0]).toBe('timestamp');
    }
  });
});

describe('GlobalExceptionFilter', () => {
  let response: MockResponse;
  let host: ArgumentsHost;
  let filter: any; // Will be dynamically imported

  beforeEach(async () => {
    // Reset mocks and setup logger mocking
    vi.clearAllMocks();
    mockLogger();
    vi.resetModules();

    // Setup response mock
    response = new MockResponse();
    host = createMockArgumentsHost(response);

    // Dynamically import the filter after setting up mocks
    const { GlobalExceptionFilter } =
      await import('./http-exception.filter.js');
    filter = new GlobalExceptionFilter();
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  it('should handle HttpException and return proper error response', () => {
    // Create an HttpException
    const exception = new HttpException(
      'Test exception',
      HttpStatus.BAD_REQUEST,
    );

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check the response
    expect(response.getStatusCode()).toBe(HttpStatus.BAD_REQUEST);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData).toBeDefined();
    expect(jsonData.statusCode).toBe(HttpStatus.BAD_REQUEST);
    expect(jsonData.message).toBe('Test exception');
    expect(jsonData.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it('should handle ErrorCode instances directly', () => {
    // Create an ErrorCode instance
    const exception = new BadRequestError('Custom error message');

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check the response
    expect(response.getStatusCode()).toBe(HttpStatus.BAD_REQUEST);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData).toBeDefined();
    expect(jsonData.statusCode).toBe(HttpStatus.BAD_REQUEST);
    expect(jsonData.message).toBe('Custom error message');
  });

  it('should convert generic Error to InternalServerError', () => {
    // Create a generic Error
    const exception = new Error('Something went wrong');

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check the response
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData).toBeDefined();
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonData.message).toBe('Error: Something went wrong');
  });

  it('should handle string exceptions and convert to InternalServerError', () => {
    // Use a string as an exception
    const exception = 'String error message';

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check the response
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData).toBeDefined();
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonData.message).toBe('String error message');
  });

  it('should sanitize sensitive data in error messages', () => {
    // Create an exception with sensitive data
    const exception = new HttpException(
      'Error with password: 12345 and token: xyz789',
      HttpStatus.BAD_REQUEST,
    );

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check the response
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.message).toBe(
      'Error with [REDACTED]: 12345 and [REDACTED]: xyz789',
    );
  });

  it('should log debug message with exception details', () => {
    // Create an exception
    const exception = new BadRequestError('Log this message');

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check that logging occurred
    const logHistory = getMockLoggerHistory();

    // First log entry should be setting context
    expect(logHistory[0]).toMatchObject({
      type: 'context',
      value: { context: 'GlobalExceptionFilter' },
    });

    // Second log entry should be the debug message
    expect(logHistory[1]).toMatchObject({
      type: 'debug',
      value: {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        message: expect.stringContaining('Log this message'),
      },
    });
  });

  it('should handle complex error responses from HttpException', () => {
    // Create an HttpException with a complex response object
    const complexResponse = {
      message: 'Complex error',
      details: ['detail1', 'detail2'],
    };
    const exception = new HttpException(
      complexResponse,
      HttpStatus.BAD_REQUEST,
    );

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check the response
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.message).toBe('Complex error');
  });

  it('should handle errors that occur during exception processing', () => {
    // Create a mock HttpException that will cause an error during processing
    const mockException = {
      getStatus: () => HttpStatus.BAD_REQUEST,
      getResponse: () => {
        throw new Error('Error during response extraction');
      },
    } as unknown as HttpException;

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(mockException, host);

    // Should handle the error and return a 500 Internal Server Error
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    // Check that error was logged
    const logHistory = getMockLoggerHistory();
    const errorLog = logHistory.find((entry) => entry.type === 'debug');
    expect(errorLog).toBeDefined();
  });

  it('should handle 500-level errors from HttpException by converting to InternalServerError', async () => {
    // Create a 500-level HttpException
    const exception = new HttpException(
      'Server Error',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Should convert to InternalServerError with sanitized message
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonData.message).toBe('Invalid exception response');
  });

  it('should handle complex HttpException response objects without message property', async () => {
    // Create an HttpException with a complex response that doesn't have a string message
    const complexResponseWithoutMessage = {
      errors: ['error1', 'error2'],
      code: 'VALIDATION_FAILED',
    };
    const exception = new HttpException(
      complexResponseWithoutMessage,
      HttpStatus.BAD_REQUEST,
    );

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Should convert to InternalServerError due to missing message
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonData.message).toBe('Invalid exception response');
  });

  it('should remove stack traces and Error prefixes from messages', () => {
    // Create an exception with stack trace and Error prefix in message
    const exception = new HttpException(
      'Error: Something failed at Object.method (/path/to/file.js:123:45)',
      HttpStatus.BAD_REQUEST,
    );

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Check that stack traces and Error prefix are removed
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.message).toBe('Something failed');
  });

  it('should handle errors during the outer try-catch block', async () => {
    // Create a malicious exception that throws when instanceof is called
    const maliciousException = {
      [Symbol.hasInstance]: () => {
        throw new Error('Error in instanceof check');
      },
    };

    // Call the filter
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(maliciousException, host);

    // Should still handle the response properly
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);

    // Check that error was logged
    const logHistory = getMockLoggerHistory();

    const errorLog = logHistory.find((entry) => entry.type === 'debug');
    expect(errorLog).toBeDefined();
  });

  it('should map to InternalServerError when getResponse throws a non-Error value (covers lines 71-72)', () => {
    // Start with a valid HttpException, then override getResponse to throw a string
    const exception = new HttpException('anything', HttpStatus.BAD_REQUEST);
    // Force extractSafeMessageFromException to fail with a non-Error
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (exception as any).getResponse = () => {
      // Throw a non-Error to hit the else branch (lines 71-72)
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw 'non-error-response';
    };

    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonData.message).toBe('non-error-response');
  });

  it('should map to InternalServerError when getResponse throws an Error (covers line 69)', () => {
    // Use a real HttpException but make getResponse throw a plain Error
    const exception = new HttpException('anything', HttpStatus.BAD_REQUEST);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (exception as any).getResponse = () => {
      throw new Error('error-response');
    };

    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonData.message).toBe('error-response');
  });

  it('should enter outer catch when getStatus throws Error (covers lines 80-83)', () => {
    const exception = new HttpException('anything', HttpStatus.BAD_REQUEST);
    // Throw inside getStatus so the error occurs OUTSIDE the inner try-catch
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (exception as any).getStatus = () => {
      throw new Error('boom-status-error');
    };

    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    // Response should be 500 with the error message
    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.message).toBe('boom-status-error');

    // Logger should have recorded an error with the expected message
    const history = getMockLoggerHistory();
    const errorEntries = history.filter((h) => h.type === 'error');
    expect(errorEntries.length).toBeGreaterThan(0);
    const mappedError = errorEntries.find((e) =>
      String(e.value?.message).includes('Error mapping exception to ErrorCode'),
    );
    expect(mappedError).toBeDefined();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect((mappedError as any).value.trace).toBeInstanceOf(Error);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(((mappedError as any).value.trace as Error).message).toBe(
      'boom-status-error',
    );
  });

  it('should enter outer catch when getStatus throws a non-Error (covers lines 84-89)', () => {
    const exception = new HttpException('anything', HttpStatus.BAD_REQUEST);
    // Throw a non-Error value to hit the unknown error branch
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    (exception as any).getStatus = () => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error
      throw 'string-status-error';
    };

    // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
    filter.catch(exception, host);

    expect(response.getStatusCode()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    const jsonData = response.getJsonData() as RestErrorResponse;
    expect(jsonData.message).toBe('string-status-error');

    // Logger should note an unknown mapping error and wrap trace in Error
    const history = getMockLoggerHistory();
    const errorEntries = history.filter((h) => h.type === 'error');
    expect(errorEntries.length).toBeGreaterThan(0);
    const unknownMappedError = errorEntries.find((e) =>
      String(e.value?.message).includes(
        'Unknown error mapping exception to ErrorCode',
      ),
    );
    expect(unknownMappedError).toBeDefined();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect((unknownMappedError as any).value.trace).toBeInstanceOf(Error);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(((unknownMappedError as any).value.trace as Error).message).toBe(
      'string-status-error',
    );
  });
});
