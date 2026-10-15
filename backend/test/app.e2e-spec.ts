import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { DatabaseService } from './../src/database/database.service.js';

process.env.POSTGRES_HOST ??= 'localhost';
process.env.POSTGRES_PORT ??= '5432';
process.env.POSTGRES_DB ??= 'app';
process.env.POSTGRES_USER ??= 'postgres';
process.env.POSTGRES_PASSWORD ??= 'test-password';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const dataSource = {
    isInitialized: true,
    entityMetadatas: [],
    options: { type: 'postgres' },
    getRepository: vi.fn(),
    query: vi.fn(),
    destroy: vi.fn().mockResolvedValue(undefined),
  } as unknown as DataSource;

  beforeEach(async () => {
    const { AppModule } = await import('./../src/app.module.js');
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue(dataSource)
      .overrideProvider(DatabaseService)
      .useValue({ getStatus: () => ({ status: 'ok', connected: true }) })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/database/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/database/health')
      .expect(200)
      .expect({ status: 'ok', connected: true });
  });

  afterEach(async () => {
    await app?.close();
  });
});
