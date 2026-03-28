import { Module } from '@nestjs/common';

import { ConfigModule } from '../config/config.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { ProvidersModule } from '../providers/providers.module.js';

import { ExampleService } from './example/service.js';

@Module({
  imports: [ConfigModule, ProvidersModule, StorageModule],
  providers: [ExampleService],
  exports: [ExampleService],
})
export class ServicesModule {}
