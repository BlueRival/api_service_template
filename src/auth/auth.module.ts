import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module.js';
import { AuthService } from './services/auth.service.js';

@Module({
  imports: [ConfigModule],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
