import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { SystemLogger } from '../../lib/utils/system.logger.js';
import { AuthService } from '../../auth/services/auth.service.js';
import { z } from 'zod';

const RequestHeadersSchema = z.object({
  'x-api-key': z.string({
    required_error: 'Authorization header is required',
  }),
});

export function RequireApiAuth() {
  return applyDecorators(
    SetMetadata('requiresApiAuth', true),
    UseGuards(ApiAuthGuard),
  );
}

@Injectable()
export class ApiAuthGuard implements CanActivate {
  private readonly logger: SystemLogger = new SystemLogger();

  constructor(private authService: AuthService) {
    this.logger.setContext('ApiAuthGuard');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    const headersResult = RequestHeadersSchema.safeParse(request.headers);

    if (!headersResult.success) {
      throw new UnauthorizedException('Authorization is required');
    }

    const apiKey = headersResult.data['x-api-key'].trim();

    const isValid = this.authService.validateToken(apiKey);

    if (!isValid) {
      throw new UnauthorizedException('Invalid API key');
    }

    return true;
  }
}
