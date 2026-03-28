import { Injectable } from '@nestjs/common';

import { SystemLogger } from '../../lib/utils/system.logger.js';
import { ConfigLoader } from '../../lib/utils/config/loader.js';
import { z } from 'zod';

/**
 * ConfigService provides access to configuration values loaded from environment variables.
 *
 * Following the 12-factor app pattern, all configuration is loaded synchronously from
 * environment variables at construction time. This ensures config is available immediately
 * when any service constructor is called.
 */
@Injectable()
export class ConfigService {
  private readonly logger: SystemLogger = new SystemLogger();
  private readonly configLoader: ConfigLoader = new ConfigLoader(
    'NestConfigService',
  );

  constructor() {
    this.logger.setContext('NestConfigService');
    // Initialize config loader immediately so it's available for service constructors
    this.configLoader.init();
  }

  get<T extends z.ZodType<unknown, any, unknown>>(
    key: string,
    schema: T,
  ): z.infer<typeof schema> {
    return this.configLoader.get(key, schema);
  }
}
