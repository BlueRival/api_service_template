import { Controller, Post, Body, UseFilters, HttpCode } from '@nestjs/common';
import {
  ApiOperation,
  ApiTags,
  ApiResponse,
  ApiSecurity,
  ApiBody,
} from '@nestjs/swagger';

import { RequireApiAuth } from '../guards/api-auth.guard.js';
import { GlobalExceptionFilter } from '../filters/http-exception.filter.js';
import { zodToOpenAPI } from 'nestjs-zod';
import { ExampleService } from '../../services/example/service.js';
import {
  SearchRequest,
  SearchRequestSchema,
  SearchResults,
} from '../../services/example/types.js';

@ApiTags('v1')
@ApiSecurity('api-key')
@Controller('v1')
@UseFilters(new GlobalExceptionFilter())
export class V1Controller {
  constructor(private exampleService: ExampleService) {}

  @Post('/secure/search')
  @RequireApiAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Perform a secure search' })
  @ApiBody({
    schema: zodToOpenAPI(SearchRequestSchema),
  })
  @ApiResponse({
    status: 200,
    description: 'A list of search results matching the search criteria.',
  })
  async searchSecure(@Body() request: SearchRequest): Promise<SearchResults> {
    return this.exampleService.search(request);
  }

  @Post('/search')
  @HttpCode(200)
  @ApiOperation({ summary: 'Perform a search' })
  @ApiBody({
    schema: zodToOpenAPI(SearchRequestSchema),
  })
  @ApiResponse({
    status: 200,
    description: 'A list of search results matching the search criteria.',
  })
  async search(@Body() request: SearchRequest): Promise<SearchResults> {
    return this.exampleService.search(request);
  }
}
