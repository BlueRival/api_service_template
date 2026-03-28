import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { LogLevels } from '../../src/lib/utils/system.logger.js';

interface LogEntryValue {
  context?: string;
  message?: any;
  meta?: any;
  trace?: string | Error;
}

interface LogEntry {
  type:
    | 'context'
    | 'log'
    | 'debug'
    | 'error'
    | 'warn'
    | 'verbose'
    | 'info'
    | 'fatal';
  value: LogEntryValue;
}

let logHistory: LogEntry[] = [];

// Define the factory as a function declaration to properly handle hoisting
function mockLoggerFactory() {
  return {
    __esModule: true,
    LogLevels,
    SystemLogger: class {
      setContext(context: string): void {
        if (Array.isArray(logHistory)) {
          logHistory.push({
            type: 'context',
            value: { context },
          });
        }
      }

      log(message: any): void {
        if (Array.isArray(logHistory)) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          logHistory.push({ type: 'log', value: { message } });
        }
      }

      debug(message: any, context?: string): void {
        if (Array.isArray(logHistory)) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          logHistory.push({ type: 'debug', value: { message, context } });
        }
      }

      error(message: any, trace?: string | Error, context?: string): void {
        if (Array.isArray(logHistory)) {
          logHistory.push({
            type: 'error',
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            value: { message, trace, context },
          });
        }
      }

      warn(message: any, context?: string): void {
        if (Array.isArray(logHistory)) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          logHistory.push({ type: 'warn', value: { message, context } });
        }
      }

      verbose(message: any, context?: string): void {
        if (Array.isArray(logHistory)) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          logHistory.push({ type: 'verbose', value: { message, context } });
        }
      }

      fatal(message: any, trace?: string | Error, context?: string): void {
        if (Array.isArray(logHistory)) {
          logHistory.push({
            type: 'fatal',
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            value: { message, trace, context },
          });
        }
      }

      ifSync(
        handlers: Record<LogLevels, () => { message?: string; meta?: any }>,
      ): void {
        Object.keys(handlers).forEach((key) => {
          const handler = handlers[key as LogLevels]; // Ensure proper typing
          if (Array.isArray(logHistory) && handler) {
            const result: LogEntryValue = handler() as LogEntryValue;
            logHistory.push({ type: key as LogLevels, value: result });
          }
        });
      }

      write(level: LogLevels, message: any, meta?: any): void {
        if (Array.isArray(logHistory)) {
          logHistory.push({
            type: level,
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            value: { message, meta },
          });
        }
      }
    },
  };
}

export function getMockLoggerHistory(): LogEntry[] {
  return logHistory || [];
}

export function clearMockLoggerHistory(): void {
  logHistory = [];
}

// Verify that env-bootstrap has already loaded a test-specific env file.
// This ensures we never silently fall back to the application's default `.env`.
const appEnvFile = process.env.APP_ENV_FILE;
if (!appEnvFile) {
  throw new Error(
    'APP_ENV_FILE must be set before running tests. ' +
      'Use the npm scripts (e.g., "npm run test") which configure APP_ENV_FILE and NODE_OPTIONS for you.',
  );
}

export function mockLogger() {
  clearMockLoggerHistory();

  // Since we are mocking it, we are effectively logging everything.
  // Technically, this doesn't do anything in winston, but if there is any
  // other code looking at NODE_LOG_LEVEL and dynamically logging, we want it
  // to always log.
  process.env.NODE_LOG_LEVEL = LogLevels.DEBUG;

  const baseLoggerPathJS = 'lib/utils/system.logger.js';
  const baseLoggerPathTS = 'lib/utils/system.logger.ts';

  // Mock all paths that might be used to import the logger from any place in our code
  // I know, it's a silly solution, but it works really well
  const postFixes = [
    baseLoggerPathJS,
    `src/${baseLoggerPathJS}`,
    baseLoggerPathTS,
    `src/${baseLoggerPathTS}`,
  ];
  const prefixes: string[] = [];
  postFixes.forEach((postfix) => {
    // it's unlikely we will have any code more than 20 directories deep
    for (let i = 0; i <= 20; i++) {
      let prefix = './';

      if (i > 0) {
        prefix = '../'.repeat(i);
      }

      prefixes.push(`${prefix}${postfix}`);
    }
  });

  // mock all the possible winston import paths
  prefixes.forEach((path) => vi.doMock(path, mockLoggerFactory));
}

// Create a test app with realistic configuration
export async function createTestApp(): Promise<INestApplication> {
  mockLogger();

  const { SystemLogger } = await import('../../src/lib/utils/system.logger.js');
  const { BaseModule } = await import('../../src/base.module.js');

  const logger = new SystemLogger();

  logger.log('which logger is this?');

  const moduleRef = await Test.createTestingModule({
    imports: [BaseModule],
  }).compile();

  return moduleRef.createNestApplication({
    logger,
  });
}
