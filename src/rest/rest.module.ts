import { Module } from '@nestjs/common';

import { StatusController } from './controllers/status.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { ApiAuthGuard } from './guards/api-auth.guard.js';
import { GlobalExceptionFilter } from './filters/http-exception.filter.js';
import { ServicesModule } from '../services/services.module.js';
import { V1Controller } from './controllers/v1.controller.js';

@Module({
  imports: [AuthModule, ServicesModule],
  controllers: [StatusController, V1Controller],
  providers: [ApiAuthGuard, GlobalExceptionFilter],
})
export class RestModule {}
