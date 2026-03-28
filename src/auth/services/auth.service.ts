import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/services/config.service.js';
import { SystemLogger } from '../../lib/utils/system.logger.js';
import { ConfigAuthSchema } from '../lib/types.js';

@Injectable()
export class AuthService implements OnModuleInit {
  protected readonly logger: SystemLogger = new SystemLogger();
  protected validTokens: Set<string> = new Set();

  constructor(private readonly configService: ConfigService) {
    this.logger.setContext('AuthService');
  }

  onModuleInit(): void {
    this.logger.log('service start');
    const config = this.configService.get('AUTH', ConfigAuthSchema);

    if (config?.API_TOKENS) {
      const tokens = config?.API_TOKENS.split(',').map((token) => token.trim());
      tokens?.forEach((token) => this.validTokens.add(token));
    } else {
      throw new Error('Authentication tokens not found');
    }
  }

  validateToken(token: string): boolean {
    return this.validTokens.has(token);
  }
}
