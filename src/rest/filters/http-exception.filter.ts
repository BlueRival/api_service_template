import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorCode, InternalServerError } from '../../lib/errors.js';
import { SystemLogger } from '../../lib/utils/system.logger.js';
import { RestErrorResponse } from './http-exception.types.js';

function extractSafeMessageFromException(exception: HttpException): string {
  const status = exception.getStatus();
  const exceptionResponse = exception.getResponse();

  // Extract the message
  let message = 'An error occurred';
  if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
    if (
      'message' in exceptionResponse &&
      typeof exceptionResponse.message === 'string'
    ) {
      message = exceptionResponse.message;
    } else {
      throw new InternalServerError('Invalid exception response');
    }
  } else {
    message = exceptionResponse;
  }

  // Sanitize based on status code
  if (status >= 500) {
    throw new InternalServerError('Invalid exception response');
  }

  // For 400-level errors, sanitize but keep more details
  return message
    .replace(/\b(password|token|secret|key)\b/gi, '[REDACTED]')
    .replace(/at\s+.*?\(.*?\)/g, '') // Remove stack trace fragments
    .replace(/Error:\s+/g, '') // Remove Error: prefix
    .trim();
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new SystemLogger();

  constructor() {
    this.logger.setContext('GlobalExceptionFilter');
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    let responseException: ErrorCode;

    try {
      // Map other exception types to ErrorCode
      if (exception instanceof HttpException) {
        const statusCode = exception.getStatus();

        try {
          const message = extractSafeMessageFromException(exception);
          exception = new ErrorCode(message, statusCode);
        } catch (error) {
          if (error instanceof ErrorCode) {
            exception = error;
          } else if (error instanceof Error) {
            exception = new InternalServerError(error.message);
          } else {
            exception = new InternalServerError(String(error));
          }
        }
      } else if (!(exception instanceof ErrorCode)) {
        exception = new InternalServerError(String(exception));
      }

      responseException = exception as ErrorCode;
    } catch (e) {
      if (e instanceof Error) {
        this.logger.error('Error mapping exception to ErrorCode', e);
        responseException = new InternalServerError(e.message);
      } else {
        this.logger.error(
          'Unknown error mapping exception to ErrorCode',
          new Error(String(e)),
        );
        responseException = new InternalServerError(String(e));
      }
    }

    this.logger.debug(
      `${responseException.name}[${responseException.code}]: ${responseException.message}`,
    );

    const json: RestErrorResponse = {
      statusCode: responseException.code,
      message: responseException.message,
      timestamp: new Date().toISOString(),
    };

    return response.status(responseException.code).json(json);
  }
}
