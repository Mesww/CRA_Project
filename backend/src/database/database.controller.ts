import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from './database.service.js';

@Controller('database')
export class DatabaseController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Get('health')
  getHealth(): { status: 'ok' | 'error'; connected: boolean } {
    return this.databaseService.getStatus();
  }
}
