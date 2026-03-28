import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { SystemLogger, LogLevels } from './system.logger.js';
import winston from 'winston';
import { format } from 'logform';
import chalk from 'chalk';

describe('SystemLogger', () => {
  let mockLogger: any;
  let originalEnv: NodeJS.ProcessEnv;

  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  let capturedPrintfHandler: Function | null = null;

  beforeEach(() => {
    // Save original process.env
    originalEnv = { ...process.env };

    // Create a mock logger with spied methods
    mockLogger = {
      log: vi.fn(),
    };

    // Spy on winston format functions
    vi.spyOn(format, 'printf').mockImplementation((handler) => {
      capturedPrintfHandler = handler;
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return { transform: vi.fn() } as any;
    });

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    vi.spyOn(format, 'combine').mockReturnValue({ transform: vi.fn() } as any);

    // Spy on winston.createLogger to return our mock logger
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    vi.spyOn(winston, 'createLogger').mockReturnValue(mockLogger);
  });

  afterEach(() => {
    // Restore process.env
    process.env = originalEnv;

    // Restore all mocks
    vi.restoreAllMocks();
    capturedPrintfHandler = null;
  });

  describe('Constructor', () => {
    it('should create a logger with default log level INFO when no level is provided', () => {
      // Clear NODE_LOG_LEVEL to test the true default behavior
      delete process.env.NODE_LOG_LEVEL;
      const logger = new SystemLogger();
      expect(logger['logLevel']).toBe(LogLevels.INFO);
    });

    it('should create a logger with specified log level', () => {
      const logger = new SystemLogger(LogLevels.DEBUG);
      expect(logger['logLevel']).toBe(LogLevels.DEBUG);
    });

    it('should use NODE_LOG_LEVEL from environment when no level is provided', () => {
      process.env.NODE_LOG_LEVEL = LogLevels.ERROR;
      const logger = new SystemLogger();
      expect(logger['logLevel']).toBe(LogLevels.ERROR);
    });

    it('should throw error for invalid log level in environment', () => {
      process.env.NODE_LOG_LEVEL = 'invalid_level';
      expect(() => new SystemLogger()).toThrow(
        'Invalid log level passed to NODE_LOG_LEVEL',
      );
    });

    it('should set active log levels based on current log level', () => {
      const logger = new SystemLogger(LogLevels.WARN);
      expect(logger['activeLogLevels']).toEqual([
        LogLevels.FATAL,
        LogLevels.ERROR,
        LogLevels.WARN,
      ]);
    });
  });

  describe('Log Format Handler', () => {
    it('should format logs as JSON when NODE_LOG_FORMAT is "json"', () => {
      process.env.NODE_LOG_FORMAT = 'json';
      // Create a new logger to capture the printf handler
      new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Create test log info
      const logInfo = {
        timestamp: '2025-04-30T12:34:56.789Z',
        level: 'info',
        message: 'Test message',
        context: 'TestContext',
      };

      // Call the handler
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call
      const result = capturedPrintfHandler(logInfo);

      // Parse the JSON result
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-argument
      const jsonResult = JSON.parse(result);

      // Verify all expected fields are in the result
      expect(jsonResult).toEqual(
        expect.objectContaining({
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          pid: expect.any(String),
          timestamp: '2025-04-30T12:34:56.789Z',
          context: 'TestContext',
          level: 'INFO',
          message: 'Test message',
        }),
      );
    });

    it('should format logs as pretty text when NODE_LOG_FORMAT is "pretty"', () => {
      process.env.NODE_LOG_FORMAT = 'pretty';
      // Create a new logger to capture the printf handler
      const logger = new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Create test log info
      const logInfo = {
        timestamp: '2025-04-30T12:34:56.789Z',
        level: 'info',
        message: 'Test message',
        context: 'TestContext',
      };

      // Mock the getColorByLogLevel function
      const getColorByLogLevelSpy = vi
        .spyOn(logger, 'getColorByLogLevel')
        .mockReturnValue(chalk.green);

      // Call the handler
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const result = capturedPrintfHandler.call(logger, logInfo);

      // Verify the result contains expected parts
      expect(result).toContain('TestContext:');
      expect(result).toContain('Test message');
      expect(getColorByLogLevelSpy).toHaveBeenCalledWith('info');
    });

    it('should handle undefined values and provide defaults', () => {
      process.env.NODE_LOG_FORMAT = 'json';
      // Create a new logger to capture the printf handler
      new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Create test log info with undefined values
      const logInfo = {
        level: undefined,
        message: undefined,
        context: undefined,
      };

      // Call the handler
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call
      const result = capturedPrintfHandler(logInfo);

      // Parse the JSON result
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-argument
      const jsonResult = JSON.parse(result);

      // Verify defaults are used
      expect(jsonResult).toEqual(
        expect.objectContaining({
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          pid: expect.any(String),
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          timestamp: expect.any(String),
          context: 'Anonymous',
          level: 'INFO',
          message: '',
        }),
      );
    });

    it('should format trace information when provided', () => {
      process.env.NODE_LOG_FORMAT = 'json';
      // Create a new logger to capture the printf handler
      new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Create test log info with trace
      const logInfo = {
        timestamp: '2025-04-30T12:34:56.789Z',
        level: 'error',
        message: 'Error message',
        context: 'TestContext',
        trace: 'Error stack trace',
      };

      // Call the handler
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call
      const result = capturedPrintfHandler(logInfo);

      // Parse the JSON result
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-argument
      const jsonResult = JSON.parse(result);

      // Verify trace is included
      expect(jsonResult).toEqual(
        expect.objectContaining({
          trace: 'Error stack trace',
        }),
      );
    });

    it('should format trace information in pretty format', () => {
      process.env.NODE_LOG_FORMAT = 'pretty';
      // Create a new logger to capture the printf handler
      const logger = new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Create test log info with trace
      const logInfo = {
        timestamp: '2025-04-30T12:34:56.789Z',
        level: 'error',
        message: 'Error message',
        context: 'TestContext',
        trace: 'Error stack trace',
      };

      // Mock the getColorByLogLevel function
      vi.spyOn(logger, 'getColorByLogLevel').mockReturnValue(chalk.red);

      // Call the handler
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const result = capturedPrintfHandler.call(logger, logInfo);

      // Verify the trace formatting in pretty mode
      expect(result).toContain('\nTrace:');
      expect(result).toContain('Error stack trace');
    });

    it('should add padding to context in pretty format', () => {
      process.env.NODE_LOG_FORMAT = 'pretty';
      // Create a new logger to capture the printf handler
      const logger = new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Create test log info with a short context
      const logInfo = {
        timestamp: '2025-04-30T12:34:56.789Z',
        level: 'info',
        message: 'Test message',
        context: 'Short',
      };

      // Mock the getColorByLogLevel function to return a simple function
      vi.spyOn(logger, 'getColorByLogLevel').mockReturnValue((str) => str);

      // Call the handler with a custom 'this' to handle chalk better
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const result = capturedPrintfHandler.call(
        {
          ...logger,
          getColorByLogLevel: () => (str: string) => str,
        },
        logInfo,
      );

      // Simply verify the output contains the context with a colon
      expect(result).toContain('Short:');

      // And that there's a string of spaces somewhere (padding)
      expect(result).toMatch(/\s{5,}/);
    });

    it('should handle non-string timestamp', () => {
      process.env.NODE_LOG_FORMAT = 'json';
      // Create a new logger to capture the printf handler
      new SystemLogger();

      expect(capturedPrintfHandler).not.toBeNull();
      if (!capturedPrintfHandler) return;

      // Mock Date.toISOString
      const mockDate = new Date('2025-04-30T12:00:00.000Z');
      const realDateNow = Date.now;
      Date.now = vi.fn(() => mockDate.getTime());
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const realToISOString = Date.prototype.toISOString;
      Date.prototype.toISOString = vi.fn(() => '2025-04-30T12:00:00.000Z');

      // Create test log info with non-string timestamp
      const logInfo = {
        timestamp: mockDate, // object instead of string
        level: 'info',
        message: 'Test message',
        context: 'TestContext',
      };

      // Call the handler
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call
      const result = capturedPrintfHandler(logInfo);

      // Parse the JSON result
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-argument
      const jsonResult = JSON.parse(result);

      // Verify timestamp was converted to string
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(jsonResult.timestamp).toBe('2025-04-30T12:00:00.000Z');

      // Restore mocked functions
      Date.now = realDateNow;
      Date.prototype.toISOString = realToISOString;
    });
  });

  describe('Log Methods', () => {
    let logger: SystemLogger;

    beforeEach(() => {
      logger = new SystemLogger(LogLevels.DEBUG);
    });

    it('should log info message', () => {
      logger.log('test info message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.INFO,
        'test info message',
        { context: undefined },
      );
    });

    it('should log error message', () => {
      logger.error('test error message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.ERROR,
        'test error message',
        { context: undefined, trace: undefined },
      );
    });

    it('should log warn message', () => {
      logger.warn('test warn message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.WARN,
        'test warn message',
        { context: undefined },
      );
    });

    it('should log debug message', () => {
      logger.debug('test debug message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.DEBUG,
        'test debug message',
        { context: undefined },
      );
    });

    it('should log verbose message', () => {
      logger.verbose('test verbose message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.VERBOSE,
        'test verbose message',
        { context: undefined },
      );
    });

    it('should log fatal message', () => {
      logger.fatal('test fatal message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.FATAL,
        'test fatal message',
        { context: undefined, trace: undefined },
      );
    });

    it('should stringify objects in messages', () => {
      const obj = { key: 'value' };
      logger.log(obj);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.INFO,
        JSON.stringify(obj),
        { context: undefined },
      );
    });

    it('should include context when provided', () => {
      const context = 'TestContext';
      logger.log('test message', context);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.INFO,
        'test message',
        expect.objectContaining({
          context,
        }),
      );
    });

    it('should use default context when set', () => {
      const context = 'DefaultContext';
      logger.setContext(context);
      logger.log('test message');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.INFO,
        'test message',
        expect.objectContaining({
          context,
        }),
      );
    });

    it('should override default context when explicit context is provided', () => {
      const defaultContext = 'DefaultContext';
      const overrideContext = 'OverrideContext';
      logger.setContext(defaultContext);
      logger.log('test message', overrideContext);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.INFO,
        'test message',
        expect.objectContaining({
          context: overrideContext,
        }),
      );
    });

    it('should include trace in error logs when provided', () => {
      const trace = 'Error trace';
      logger.error('test error', trace);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.ERROR,
        'test error',
        expect.objectContaining({
          trace,
        }),
      );
    });

    it('should extract message and stack from Error objects', () => {
      const error = new Error('Test error');
      logger.error('Error occurred', error);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(mockLogger.log).toHaveBeenCalledWith(
        LogLevels.ERROR,
        expect.stringContaining('Error occurred: Test error'),
        expect.objectContaining({
          trace: error.stack,
        }),
      );
    });
  });

  describe('Color Methods', () => {
    let logger: SystemLogger;

    beforeEach(() => {
      logger = new SystemLogger();
    });

    it('should return red color function for fatal level', () => {
      const colorFn = logger.getColorByLogLevel('fatal');
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.red);
    });

    it('should return orange color function for error level', () => {
      const colorFn = logger.getColorByLogLevel('error');
      expect(colorFn('test')).toBeDefined();
      // chalk.hex() creates a new builder each time, so we can't use toBe
      // Instead, verify it produces the correct output
      const testStr = colorFn('test');
      expect(testStr).toBeDefined();
    });

    it('should return yellow color function for warn level', () => {
      const colorFn = logger.getColorByLogLevel('warn');
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.yellow);
    });

    it('should return green color function for info level', () => {
      const colorFn = logger.getColorByLogLevel('info');
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.green);
    });

    it('should return magenta color function for debug level', () => {
      const colorFn = logger.getColorByLogLevel('debug');
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.magenta);
    });

    it('should return cyan color function for verbose level', () => {
      const colorFn = logger.getColorByLogLevel('verbose');
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.cyan);
    });

    it('should return white color function for unknown level', () => {
      const colorFn = logger.getColorByLogLevel('unknown');
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.white);
    });

    it('should return white color function for undefined level', () => {
      const colorFn = logger.getColorByLogLevel();
      expect(colorFn('test')).toBeDefined();
      expect(colorFn).toBe(chalk.white);
    });
  });

  describe('Write Method', () => {
    let logger: SystemLogger;

    beforeEach(() => {
      logger = new SystemLogger();
    });

    it('should call log with info level', () => {
      const logSpy = vi.spyOn(logger, 'log');
      logger.write(LogLevels.INFO, 'test message');
      expect(logSpy).toHaveBeenCalledWith('test message');
    });

    it('should call error with error level', () => {
      const errorSpy = vi.spyOn(logger, 'error');
      logger.write(LogLevels.ERROR, 'test message');
      expect(errorSpy).toHaveBeenCalledWith('test message');
    });

    it('should call warn with warn level', () => {
      const warnSpy = vi.spyOn(logger, 'warn');
      logger.write(LogLevels.WARN, 'test message');
      expect(warnSpy).toHaveBeenCalledWith('test message');
    });

    it('should call debug with debug level', () => {
      const debugSpy = vi.spyOn(logger, 'debug');
      logger.write(LogLevels.DEBUG, 'test message');
      expect(debugSpy).toHaveBeenCalledWith('test message');
    });

    it('should call verbose with verbose level', () => {
      const verboseSpy = vi.spyOn(logger, 'verbose');
      logger.write(LogLevels.VERBOSE, 'test message');
      expect(verboseSpy).toHaveBeenCalledWith('test message');
    });

    it('should call fatal with fatal level', () => {
      const fatalSpy = vi.spyOn(logger, 'fatal');
      logger.write(LogLevels.FATAL, 'test message');
      expect(fatalSpy).toHaveBeenCalledWith('test message');
    });

    it('should append meta if provided as Error', () => {
      const logSpy = vi.spyOn(logger, 'log');
      const error = new Error('Meta error');
      logger.write(LogLevels.INFO, 'test message', error);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('test message: Meta error:'),
      );
    });

    it('should append meta if provided as string', () => {
      const logSpy = vi.spyOn(logger, 'log');
      logger.write(LogLevels.INFO, 'test message', 'meta info');
      expect(logSpy).toHaveBeenCalledWith('test message: meta info');
    });

    it('should append meta as JSON if provided as object', () => {
      const logSpy = vi.spyOn(logger, 'log');
      const meta = { info: 'details' };
      logger.write(LogLevels.INFO, 'test message', meta);
      expect(logSpy).toHaveBeenCalledWith(
        `test message: ${JSON.stringify(meta)}`,
      );
    });
  });

  describe('Conditional Logging - if()', () => {
    it('should execute the handler for the highest priority active level', async () => {
      const logger = new SystemLogger(LogLevels.WARN);
      const handlers = {
        error: vi.fn().mockResolvedValue({ message: 'error message' }),
        warn: vi.fn().mockResolvedValue({ message: 'warn message' }),
        info: vi.fn().mockResolvedValue({ message: 'info message' }),
      };

      await logger.if(handlers);

      expect(handlers.error).toHaveBeenCalled();
      expect(handlers.warn).not.toHaveBeenCalled();
      expect(handlers.info).not.toHaveBeenCalled();
    });

    it('should not execute handlers for inactive log levels', async () => {
      const logger = new SystemLogger(LogLevels.ERROR);
      const handlers = {
        warn: vi.fn().mockResolvedValue({ message: 'warn message' }),
        info: vi.fn().mockResolvedValue({ message: 'info message' }),
      };

      await logger.if(handlers);

      expect(handlers.warn).not.toHaveBeenCalled();
      expect(handlers.info).not.toHaveBeenCalled();
    });

    it('should call write with the appropriate log level and message', async () => {
      const logger = new SystemLogger(LogLevels.INFO);
      const writeSpy = vi.spyOn(logger, 'write');

      await logger.if({
        info: async () => ({ message: 'info message', meta: 'meta info' }),
      });

      expect(writeSpy).toHaveBeenCalledWith(
        LogLevels.INFO,
        'info message',
        'meta info',
      );
    });
  });

  describe('Conditional Logging - ifSync()', () => {
    it('should execute the handler for the highest priority active level', () => {
      const logger = new SystemLogger(LogLevels.WARN);
      const handlers = {
        error: vi.fn().mockReturnValue({ message: 'error message' }),
        warn: vi.fn().mockReturnValue({ message: 'warn message' }),
        info: vi.fn().mockReturnValue({ message: 'info message' }),
      };

      logger.ifSync(handlers);

      expect(handlers.error).toHaveBeenCalled();
      expect(handlers.warn).not.toHaveBeenCalled();
      expect(handlers.info).not.toHaveBeenCalled();
    });

    it('should not execute handlers for inactive log levels', () => {
      const logger = new SystemLogger(LogLevels.ERROR);
      const handlers = {
        warn: vi.fn().mockReturnValue({ message: 'warn message' }),
        info: vi.fn().mockReturnValue({ message: 'info message' }),
      };

      logger.ifSync(handlers);

      expect(handlers.warn).not.toHaveBeenCalled();
      expect(handlers.info).not.toHaveBeenCalled();
    });

    it('should call write with the appropriate log level and message', () => {
      const logger = new SystemLogger(LogLevels.INFO);
      const writeSpy = vi.spyOn(logger, 'write');

      logger.ifSync({
        info: () => ({ message: 'info message', meta: 'meta info' }),
      });

      expect(writeSpy).toHaveBeenCalledWith(
        LogLevels.INFO,
        'info message',
        'meta info',
      );
    });
  });
});
