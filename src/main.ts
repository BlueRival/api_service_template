import { z } from 'zod';
import { NestFactory } from '@nestjs/core';
import { BaseModule } from './base.module.js';
import { INestApplication } from '@nestjs/common';
import daemonix from 'daemonix';
import { LogLevels, SystemLogger } from './lib/utils/system.logger.js';
import { ConfigLoader } from './lib/utils/config/loader.js';
import * as sourceMapSupport from 'source-map-support';

const CONFIG: ConfigLoader = new ConfigLoader('BootstrapConfigService');

// ensure errors report original location in source TS, not compiled line in JS
sourceMapSupport.install();

// This is a little work around so that the IDE knows these methods are called by Daemonix.
// For some reason the daemonix types don't show that the methods are called.
interface DaemonixLifecycle {
  init(): Promise<void>;

  dinit(): Promise<void>;
}

const ConfigExpressSchema = z
  .object({
    LISTEN_PORT: z.coerce.number().default(3000),
  })
  .default({
    LISTEN_PORT: 3000,
  });

// This class wires up Daemonix to NestJS App
class BootstrapApp implements DaemonixLifecycle {
  // The NestJS app
  private app!: INestApplication;

  // a logger for the nest bootstrap app and nest framework itself
  private logger = new SystemLogger();

  // daemonix will call this in the worker processes only
  async init() {
    // Prefixes all the log lines with 'BootstrapApp' label
    this.logger.setContext('BootstrapApp');

    this.logger.log('Init called');

    const config = CONFIG.get('EXPRESS', ConfigExpressSchema);

    // Actually create the nest App, and store it for when dinit() is called.
    this.app = await NestFactory.create(BaseModule, {
      logger: this.logger,
    });

    this.logger.log('App context created');

    await this.app.listen(config.LISTEN_PORT);

    this.logger.log(`App listening on port ${config.LISTEN_PORT}`);

    this.logger.log('Init done');
  }

  // daemonix will call this at shutdown in the worker processes only
  async dinit() {
    this.logger.log('Dinit called');

    // If the process shuts down before init finished, just return
    if (!this.app) {
      this.logger.log(`app doesn't exist, aborting dinit`);
      return;
    }

    this.logger.log('app closing');
    await this.app.close(); // shutdown nest app
    this.logger.log('app closed');
  }
}

// Export bootstrap function for unit testing
export function bootstrap() {
  type DaemonixLogLevel = 'info' | 'warning' | 'error';
  type DaemonixMeta = string | number | boolean | object | null | undefined;

  const toLogLevel = (level: DaemonixLogLevel): LogLevels => {
    switch (level) {
      case 'info':
        return LogLevels.INFO;
      case 'warning':
        return LogLevels.WARN;
      case 'error':
        return LogLevels.ERROR;
      default:
        return LogLevels.ERROR;
    }
  };

  // Create another logger just for daemonix
  const daemonixLogger = new SystemLogger();
  daemonixLogger.setContext('Daemonix');

  // make sure all bootstrap config is ready to go
  CONFIG.init();

  const DaemonixConfigSchema = z
    .object({
      WORKERS: z
        .object({
          COUNT: z.union([z.coerce.number(), z.enum(['auto'])]).default(1),
        })
        .optional(),
    })
    .optional();

  const config = CONFIG.get('DAEMONIX', DaemonixConfigSchema);

  // Start daemonix service, which will start the cluster in the main process,
  // and will call bootstrap.init/dinit in the worker processes
  return daemonix({
    app: BootstrapApp,
    log: (level: DaemonixLogLevel, message: string, meta?: DaemonixMeta) => {
      daemonixLogger.write(toLogLevel(level), message, meta);
    },
    workers: {
      count: config?.WORKERS?.COUNT || 1, // only need one worker process for dev, real envs get one worker per CPU with minimum of two workers
      restartTimeout: 10000,
    },
  });
}
