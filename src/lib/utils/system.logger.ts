import process from 'process';
import { LoggerService } from '@nestjs/common';
import winston, { Logger } from 'winston';
import chalk from 'chalk';
import { TransformableInfo, format } from 'logform';
import tracer from 'dd-trace';

export enum LogLevels {
  FATAL = 'fatal',
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug',
  VERBOSE = 'verbose',
}

const LEVELS: Record<LogLevels, number> = {
  fatal: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
  verbose: 5,
};
const VALID_LOG_LEVELS = new Set(Object.values(LogLevels));
const hasOwn = (obj: object, key: PropertyKey): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);
const isLogLevel = (value: unknown): value is LogLevels =>
  typeof value === 'string' && VALID_LOG_LEVELS.has(value as LogLevels);
const resolveLogLevel = (
  override: LogLevels | null,
  envValue: unknown,
): LogLevels => {
  if (isLogLevel(override)) {
    return override;
  }
  if (isLogLevel(envValue)) {
    return envValue;
  }
  if (typeof envValue === 'string' && envValue.length > 0) {
    throw new Error('Invalid log level passed to NODE_LOG_LEVEL');
  }
  return LogLevels.INFO;
};
const getLevelValue = (level: LogLevels): number => {
  return Reflect.get(LEVELS, level);
};

const activeLevelsFor = (base: LogLevels): LogLevels[] => {
  const baseValue = getLevelValue(base);
  return (Object.keys(LEVELS) as LogLevels[]).filter((level) => {
    return hasOwn(LEVELS, level) && getLevelValue(level) <= baseValue;
  });
};
const normalizeFormat = (value: unknown): 'json' | 'pretty' => {
  if (typeof value === 'string' && value.toLowerCase() === 'pretty') {
    return 'pretty';
  }
  return 'json';
};

type LogMessage = string | number | boolean | object | null | undefined;

function messageToString(message: LogMessage): string {
  if (typeof message === 'string') {
    return message;
  }
  return JSON.stringify(message);
}

const safeTracer = {
  scope: () => {
    try {
      return tracer.scope();
    } catch {
      return { active: () => null };
    }
  },
};

function getTraceContext(): { traceId: string; spanId: string } | undefined {
  try {
    const span = safeTracer.scope().active();
    if (!span) {
      return undefined;
    }

    const context = span.context();
    return {
      traceId: context.toTraceId(),
      spanId: context.toSpanId(),
    };
  } catch {
    return undefined;
  }
}

export class SystemLogger implements LoggerService {
  private logger: Logger;
  private context?: string;
  private readonly logLevel: LogLevels = LogLevels.INFO;
  private activeLogLevels: LogLevels[] = [];

  constructor(logLevel: LogLevels | null = null) {
    const envLogLevel = process.env.NODE_LOG_LEVEL;
    this.logLevel = resolveLogLevel(logLevel, envLogLevel);
    this.activeLogLevels = activeLevelsFor(this.logLevel);
    const logFormat = normalizeFormat(process.env.NODE_LOG_FORMAT);

    const printFHandler = (parts: TransformableInfo): string => {
      const { timestamp, level, message, context, trace } = parts;
      const traceContext = getTraceContext();

      // ensure everything is a string
      let myPid = process.pid.toString();
      let myTimestamp =
        typeof timestamp === 'string' ? timestamp : new Date().toISOString();
      let myContext = typeof context === 'string' ? context : 'Anonymous';
      let myLevel = (level || 'info').toUpperCase();
      let myMessage = typeof message === 'string' ? message : '';
      let myTrace = typeof trace === 'string' ? trace : undefined;

      if (logFormat === 'json') {
        return JSON.stringify({
          pid: myPid,
          timestamp: myTimestamp,
          context: myContext,
          level: myLevel,
          message: myMessage,
          trace: myTrace,
          ...(traceContext && {
            'dd.trace_id': traceContext.traceId,
            'dd.span_id': traceContext.spanId,
          }),
        });
      }

      myContext += ':';
      const myContextLength = myContext.length;
      const myContextPadding = 30 - myContextLength;

      myPid = chalk.yellow(myPid);
      myTimestamp = chalk.blue(myTimestamp);
      myContext = chalk.cyan(myContext);
      const levelColor = this.getColorByLogLevel(level);
      myLevel = `${levelColor(chalk.bold(myLevel))}:`;
      myMessage = chalk.bold(myMessage);

      if (myContextPadding > 0) {
        myContext += ' '.repeat(myContextPadding);
      }
      if (myTrace) {
        myTrace = `\nTrace: ${chalk.bold(myTrace)}`;
      } else {
        myTrace = '';
      }

      const traceMeta = traceContext
        ? ` trace_id=${traceContext.traceId} span_id=${traceContext.spanId}`
        : '';

      return `${myPid}: ${myTimestamp}: ${myContext}: ${myLevel} ${myMessage}${traceMeta}${myTrace}`;
    };

    const customFormat = format.printf(printFHandler);

    this.logger = winston.createLogger({
      levels: LEVELS,
      level: this.logLevel.toLowerCase(),
      format: format.combine(format.timestamp(), format.ms(), customFormat),
      transports: [new winston.transports.Console()],
    });
  }

  public getColorByLogLevel(level?: string): (str: string) => string {
    switch (level) {
      case 'fatal':
        return chalk.red;
      case 'error':
        return chalk.hex('#ffa500');
      case 'warn':
        return chalk.yellow;
      case 'info':
        return chalk.green;
      case 'debug':
        return chalk.magenta;
      case 'verbose':
        return chalk.cyan;
      default:
        return chalk.white;
    }
  }

  setContext(context: string) {
    this.context = context;
  }

  write(level: LogLevels, message: string, meta?: LogMessage) {
    let metaString = '';
    if (meta instanceof Error) {
      metaString = `: ${meta.message}: ${meta.stack}`;
    } else if (typeof meta === 'string') {
      metaString = `: ${meta.trim()}`;
    } else if (meta) {
      metaString = `: ${JSON.stringify(meta)}`;
    }
    const finalMessage = message + metaString;

    switch (level) {
      case LogLevels.DEBUG:
        this.debug(finalMessage);
        break;
      case LogLevels.VERBOSE:
        this.verbose(finalMessage);
        break;
      case LogLevels.INFO:
        this.log(finalMessage);
        break;
      case LogLevels.WARN:
        this.warn(finalMessage);
        break;
      case LogLevels.ERROR:
        this.error(finalMessage);
        break;
      case LogLevels.FATAL:
        this.fatal(finalMessage);
        break;
    }
  }

  log(message: LogMessage, context?: string) {
    this.logger.log(LogLevels.INFO, messageToString(message), {
      context: context || this.context,
    });
  }

  error(message: LogMessage, trace?: string | Error, context?: string) {
    let myMessage = messageToString(message);
    let traceString: string | undefined;

    if (trace instanceof Error) {
      myMessage += `: ${trace.message}`;
      traceString = trace.stack;
    } else {
      traceString = trace;
    }

    this.logger.log(LogLevels.ERROR, myMessage, {
      context: context || this.context,
      trace: traceString,
    });
  }

  warn(message: LogMessage, context?: string) {
    this.logger.log(LogLevels.WARN, messageToString(message), {
      context: context || this.context,
    });
  }

  debug(message: LogMessage, context?: string) {
    this.logger.log(LogLevels.DEBUG, messageToString(message), {
      context: context || this.context,
    });
  }

  verbose(message: LogMessage, context?: string) {
    this.logger.log(LogLevels.VERBOSE, messageToString(message), {
      context: context || this.context,
    });
  }

  fatal(message: LogMessage, trace?: string, context?: string) {
    this.logger.log(LogLevels.FATAL, messageToString(message), {
      context: context || this.context,
      trace,
    });
  }

  /**
   * Conditionally executes a log handler based on active log levels
   * @param handlers Object with callbacks for different log levels
   * @returns Promise<void>
   */
  async if(handlers: {
    fatal?: () => Promise<{ message: string; meta?: LogMessage }>;
    error?: () => Promise<{ message: string; meta?: LogMessage }>;
    warn?: () => Promise<{ message: string; meta?: LogMessage }>;
    info?: () => Promise<{ message: string; meta?: LogMessage }>;
    debug?: () => Promise<{ message: string; meta?: LogMessage }>;
    verbose?: () => Promise<{ message: string; meta?: LogMessage }>;
  }): Promise<void> {
    // Check each active log level in order of priority (most severe to least severe)
    for (const level of this.activeLogLevels) {
      // Check if we have a handler for this log level
      const handler = handlers[level as keyof typeof handlers];

      if (handler) {
        // Execute the handler and get the log data
        const logData = await handler();

        // Write the log using the appropriate level
        this.write(level, logData.message, logData.meta);

        // Exit after the first matching handler
        return;
      }
    }
  }

  /**
   * Synchronous version of if()
   * @param handlers Object with callbacks for different log levels
   * @returns Promise<void>
   */
  ifSync(handlers: {
    fatal?: () => { message: string; meta?: LogMessage };
    error?: () => { message: string; meta?: LogMessage };
    warn?: () => { message: string; meta?: LogMessage };
    info?: () => { message: string; meta?: LogMessage };
    debug?: () => { message: string; meta?: LogMessage };
    verbose?: () => { message: string; meta?: LogMessage };
  }): void {
    // Check each active log level in order of priority (most severe to least severe)
    for (const level of this.activeLogLevels) {
      // Check if we have a handler for this log level
      const handler = handlers[level as keyof typeof handlers];

      if (handler) {
        // Execute the handler and get the log data
        const logData = handler();

        // Write the log using the appropriate level
        this.write(level, logData.message, logData.meta);

        // Exit after the first matching handler
        return;
      }
    }
  }
}
