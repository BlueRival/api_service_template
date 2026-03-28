import { Injectable } from '@nestjs/common';
import { SystemLogger } from '../../lib/utils/system.logger.js';
import {
  ClinicianSearchParams,
  ClinicianChoices,
  ClinicianChoice,
  ClinicianSearchParamsSchema,
} from './types.js';
import { ConfigService } from '../../config/services/config.service.js';
import { BadRequestError } from '../../lib/errors.js';

const FAKE_DATA: ClinicianChoice[] = [
  {
    id: 'abc',
    name: 'John Smith',
  },
  {
    id: 'xyz',
    name: 'Sally Ann',
  },
];

@Injectable()
export class ExampleService {
  protected readonly logger: SystemLogger = new SystemLogger();

  constructor(private configService: ConfigService) {
    this.logger.setContext('mealsService');
  }

  async search(params: ClinicianSearchParams): Promise<ClinicianChoices> {
    const parsed = ClinicianSearchParamsSchema.safeParse(params);
    if (!parsed.success) {
      throw new BadRequestError('Invalid search parameters');
    }
    params = parsed.data;

    if (Object.keys(params).length < 1) {
      throw new BadRequestError('At least one search parameter is required');
    }

    return {
      choices: FAKE_DATA.filter((choice) => {
        if (params.id && choice.id !== params.id) {
          return false;
        }

        return !(
          params.name &&
          !choice.name.toLowerCase().includes(params.name.toLowerCase())
        );
      }),
    };
  }
}
