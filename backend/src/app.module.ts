import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import {
  databaseConfig,
  validateEnvironment,
} from './config/database.config.js';
import { DatabaseModule } from './database/database.module.js';
import { CondoModule } from './condo/condo.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [databaseConfig],
      validate: validateEnvironment,
    }),
    DatabaseModule,
    CondoModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
