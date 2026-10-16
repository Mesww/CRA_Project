import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DatabaseService } from './../src/database/database.service.js';
import { CondoListing } from './../src/condo/entities/condo-listing.entity.js';
import { CondoAttributeDefinition } from './../src/condo/entities/condo-attribute-definition.entity.js';
import { CondoPostTemplate } from './../src/condo/entities/condo-post-template.entity.js';

process.env.POSTGRES_HOST ??= 'localhost';
process.env.POSTGRES_PORT ??= '5432';
process.env.POSTGRES_DB ??= 'app';
process.env.POSTGRES_USER ??= 'postgres';
process.env.POSTGRES_PASSWORD ??= 'test-password';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const condoQueryBuilder = {
    andWhere: vi.fn(),
    orderBy: vi.fn(),
    skip: vi.fn(),
    take: vi.fn(),
    getManyAndCount: vi.fn(),
  };
  const dataSource = {
    isInitialized: true,
    entityMetadatas: [],
    options: { type: 'postgres' },
    getRepository: vi.fn(),
    query: vi.fn(),
    destroy: vi.fn().mockResolvedValue(undefined),
  } as unknown as DataSource;
  const condoListings = {
    create: vi.fn((value: unknown) => value),
    save: vi.fn(async (value: unknown) => ({ id: '1', ...value })),
    findOneBy: vi.fn(),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(() => condoQueryBuilder),
  };
  const condoDefinitions = {
    find: vi.fn().mockResolvedValue([]),
  };
  const condoPostTemplates = {
    find: vi.fn().mockResolvedValue([]),
    findOneBy: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    condoQueryBuilder.andWhere.mockReturnValue(condoQueryBuilder);
    condoQueryBuilder.orderBy.mockReturnValue(condoQueryBuilder);
    condoQueryBuilder.skip.mockReturnValue(condoQueryBuilder);
    condoQueryBuilder.take.mockReturnValue(condoQueryBuilder);
    condoQueryBuilder.getManyAndCount.mockResolvedValue([[], 0]);
    const { AppModule } = await import('./../src/app.module.js');
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue(dataSource)
      .overrideProvider(DatabaseService)
      .useValue({ getStatus: () => ({ status: 'ok', connected: true }) })
      .overrideProvider(getRepositoryToken(CondoListing))
      .useValue(condoListings)
      .overrideProvider(getRepositoryToken(CondoAttributeDefinition))
      .useValue(condoDefinitions)
      .overrideProvider(getRepositoryToken(CondoPostTemplate))
      .useValue(condoPostTemplates)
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

  it('/api/condo (POST and GET) exposes the public condo API', async () => {
    await request(app.getHttpServer())
      .post('/api/condo')
      .send({
        propertyCode: 'C-001',
        condoName: 'Sukhumvit Place',
        price: 1000000,
        size: 40,
        ownerName: 'Owner',
      })
      .expect(201)
      .expect({
        id: '1',
        propertyCode: 'C-001',
        condoName: 'Sukhumvit Place',
        price: 1000000,
        size: 40,
        ownerName: 'Owner',
      });

    await request(app.getHttpServer())
      .get('/api/condo?limit=20&offset=0')
      .expect(200)
      .expect({ data: [], total: 0, limit: 20, offset: 0 });
  });

  it('/api/condo maps validation, duplicate, and not-found errors', async () => {
    await request(app.getHttpServer()).get('/api/condo?limit=101').expect(400);

    condoListings.findOneBy.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer()).get('/api/condo/99').expect(404);

    condoListings.save.mockRejectedValueOnce({ code: '23505' });
    await request(app.getHttpServer())
      .post('/api/condo')
      .send({
        propertyCode: 'C-001',
        condoName: 'Sukhumvit Place',
        price: 1000000,
        size: 40,
        ownerName: 'Owner',
      })
      .expect(409);
  });

  it('/api/condo exposes read-only post-template discovery and generation validation', async () => {
    await request(app.getHttpServer())
      .get('/api/condo/post-templates')
      .expect(200)
      .expect([]);

    await request(app.getHttpServer())
      .post('/api/condo/post-generations')
      .send({ listingId: 'not-an-id', templateId: '1' })
      .expect(400);

    condoListings.findOneBy.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer())
      .post('/api/condo/post-generations')
      .send({ listingId: '99', templateId: '1' })
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/condo/not-an-id/marketing-template')
      .expect(400);

    condoListings.findOneBy.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer())
      .get('/api/condo/99/marketing-template')
      .expect(404);

    condoListings.findOneBy.mockResolvedValueOnce({
      id: '10', propertyCode: 'C-010', condoName: 'Rama Place', price: 0,
      bedrooms: 1, bathrooms: 1, size: 30, ownerName: 'secret owner',
      contactChannels: { email: 'secret@example.test' }, details: {},
    });
    condoPostTemplates.findOneBy.mockResolvedValueOnce({
      id: '7', key: 'standard-listing', name: 'Standard', locale: 'th',
      content: 'ขาย {{condoName}} ราคา {{price}} บาท',
    });
    await request(app.getHttpServer())
      .get('/api/condo/10/marketing-template')
      .expect(200)
      .expect({ content: 'ขาย Rama Place ราคา 0 บาท' });
  });

  afterEach(async () => {
    await app?.close();
  });
});
