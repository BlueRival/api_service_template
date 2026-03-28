import { Controller, Get, UseFilters } from '@nestjs/common';
import { LogLevels, SystemLogger } from '../../lib/utils/system.logger.js';
import {
  PackageFileLoader,
  PackageJson,
} from '../../lib/utils/package-file/loader.js';
import { GlobalExceptionFilter } from '../filters/http-exception.filter.js';

export interface StatusResponse {
  version: string;
  name: string;
}

@Controller()
@UseFilters(new GlobalExceptionFilter())
export class StatusController {
  private readonly logger: SystemLogger = new SystemLogger();
  private readonly packageJson: PackageJson;

  constructor() {
    this.logger.setContext('StatusController');

    const packageFileLoader = new PackageFileLoader();

    this.packageJson = packageFileLoader.get();
  }

  @Get('status')
  async status(): Promise<StatusResponse> {
    this.logger.ifSync({
      [LogLevels.DEBUG]: () => {
        return { message: 'Received status request' };
      },
    });

    return {
      name: this.packageJson.name,
      version: this.packageJson.version,
    };
  }
}
