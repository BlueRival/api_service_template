import { HttpException, HttpStatus } from '@nestjs/common';

export class ErrorCode extends HttpException {
  public readonly code: number;

  constructor(message: string, code: number) {
    super(message, code);
    this.code = code;
  }
}

export class NotFoundError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.NOT_FOUND);
  }
}

export class BadRequestError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.BAD_REQUEST);
  }
}

export class InternalServerError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}

export class UnauthorizedError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}

export class ForbiddenError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.FORBIDDEN);
  }
}

export class RateLimitError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.TOO_MANY_REQUESTS);
  }
}

export class RequestTimeoutError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.REQUEST_TIMEOUT);
  }
}

export class ServiceUnavailableError extends ErrorCode {
  constructor(message: string) {
    super(message, HttpStatus.SERVICE_UNAVAILABLE);
  }
}

/**
 * Clamp any unknown thrown value to a proper Error instance.
 * Use this in catch blocks when you need an Error.
 */
export function caughtError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
