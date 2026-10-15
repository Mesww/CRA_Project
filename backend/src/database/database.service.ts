import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class DatabaseService implements OnModuleInit {
  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    await this.dataSource.query('SELECT 1');
  }

  getStatus(): { status: 'ok' | 'error'; connected: boolean } {
    const connected = this.dataSource.isInitialized;

    return {
      status: connected ? 'ok' : 'error',
      connected,
    };
  }
}
