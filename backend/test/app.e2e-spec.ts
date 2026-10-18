import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, INestApplication, NotFoundException, UnauthorizedException } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DatabaseService } from './../src/database/database.service.js';
import { CondoListing } from './../src/condo/entities/condo-listing.entity.js';
import { CondoAttributeDefinition } from './../src/condo/entities/condo-attribute-definition.entity.js';
import { CondoPostTemplate } from './../src/condo/entities/condo-post-template.entity.js';
import { CondoPhoto } from './../src/condo/entities/condo-photo.entity.js';
import { CondoPhotoService } from './../src/condo/condo-photo.service.js';
import { AuthService } from './../src/auth/auth.service.js';

process.env.POSTGRES_HOST ??= 'localhost';
process.env.POSTGRES_PORT ??= '5432';
process.env.POSTGRES_DB ??= 'app';
process.env.POSTGRES_USER ??= 'postgres';
process.env.POSTGRES_PASSWORD ??= 'test-password';
process.env.ADMIN_USERNAME ??= 'admin';
process.env.ADMIN_PASSWORD ??= 'test-admin-password';
const photoIdForE2e = '123e4567-e89b-42d3-a456-426614174000';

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
    save: vi.fn(async (value: unknown) => ({ id: '1', ...(value as Record<string, unknown>) })),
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
  const condoPhotos = { find: vi.fn().mockResolvedValue([]), findOneBy: vi.fn() };
  const photoService = {
    hydrate: vi.fn(async (listings: Array<{ id: string }>) => listings.map((listing) => ({ ...listing, photos: [] }))),
    hydrateOne: vi.fn(async (listing: { id: string }) => ({ ...listing, photos: [] })),
    read: vi.fn(async (_listingId: string, _photoId: string, staff: boolean) => {
      if (!staff) throw new NotFoundException();
      return { bytes: Buffer.from('staff photo'), mimeType: 'image/jpeg' as const };
    }),
    add: vi.fn((_listingId: string, file: { buffer: Buffer } | undefined) => {
      if (!file) throw new BadRequestException('Photo is required');
      return { id: photoIdForE2e, url: `/api/condo/1/photos/${photoIdForE2e}/file`, position: 0, isCover: true };
    }),
    replace: vi.fn((_listingId: string, _photoId: string, file: { buffer: Buffer } | undefined) => {
      if (!file) throw new BadRequestException('Photo is required');
      return { id: photoIdForE2e, url: `/api/condo/1/photos/${photoIdForE2e}/file`, position: 0, isCover: true };
    }),
    reorder: vi.fn(),
    setCover: vi.fn(),
    remove: vi.fn(),
  };
  const auth = {
    resolve: vi.fn(async (header: string | undefined) => {
      if (header === 'Bearer admin-test') return { role: 'admin', id: null, username: 'admin', mustChangePassword: false };
      if (header === 'Bearer mod-test') return { role: 'moderator', id: '1', username: 'mod', mustChangePassword: false };
      if (header === 'Bearer forced-test') return { role: 'moderator', id: '1', username: 'mod', mustChangePassword: true };
      throw new UnauthorizedException();
    }),
    listModerators: vi.fn().mockResolvedValue([{ id: '1', username: 'mod', active: true, mustChangePassword: false }]),
    createModerator: vi.fn().mockResolvedValue({ id: '2', username: 'newmod', active: true, mustChangePassword: true }),
    updateModerator: vi.fn().mockResolvedValue({ id: '1', username: 'mod', active: false, mustChangePassword: false }),
    resetModeratorPassword: vi.fn().mockResolvedValue({ id: '1', username: 'mod', active: true, mustChangePassword: true }),
    changePassword: vi.fn().mockResolvedValue({ token: 'rotated-token', user: { role: 'moderator', id: '1', username: 'mod', mustChangePassword: false } }),
    logout: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    condoListings.findOneBy.mockReset();
    condoPhotos.find.mockResolvedValue([]);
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
      .overrideProvider(AuthService)
      .useValue(auth)
      .overrideProvider(getRepositoryToken(CondoListing))
      .useValue(condoListings)
      .overrideProvider(getRepositoryToken(CondoAttributeDefinition))
      .useValue(condoDefinitions)
      .overrideProvider(getRepositoryToken(CondoPostTemplate))
      .useValue(condoPostTemplates)
      .overrideProvider(getRepositoryToken(CondoPhoto))
      .useValue(condoPhotos)
      .overrideProvider(CondoPhotoService)
      .useValue(photoService)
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

  it('/api/condo keeps public reads and requires staff for writes', async () => {
    await request(app.getHttpServer())
      .post('/api/condo')
      .send({ propertyCode: 'C-001', condoName: 'Sukhumvit Place', price: 1000000, size: 40, ownerName: 'Owner' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/condo')
      .set('Authorization', 'Bearer mod-test')
      .send({
        propertyCode: 'C-001',
        condoName: 'Sukhumvit Place',
        price: 1000000,
        size: 40,
        ownerName: 'Owner',
      })
      .expect(201)
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/condo?limit=20&offset=0')
      .expect(200)
      .expect({ data: [], total: 0, limit: 20, offset: 0 });
    expect(condoQueryBuilder.andWhere).toHaveBeenCalledWith("listing.status = 'published'");
    await request(app.getHttpServer()).get('/api/condo?scope=staff').expect(401);
    await request(app.getHttpServer()).get('/api/condo?scope=staff').set('Authorization', 'Bearer mod-test').expect(200);
    await request(app.getHttpServer()).get('/api/condo?scope=staff').set('Authorization', 'Bearer forced-test').expect(403);

    const statusFilter = JSON.stringify([{ field: 'status', operator: 'is', value: 'draft' }]);
    await request(app.getHttpServer()).get('/api/condo').query({ columnFilters: statusFilter }).expect(400);
    await request(app.getHttpServer()).get('/api/condo').query({ scope: 'staff', columnFilters: statusFilter })
      .set('Authorization', 'Bearer mod-test').expect(200);
    expect(condoQueryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.status = :columnFilter0', { columnFilter0: 'draft' },
    );
  });

  it('redacts owner details from public list and detail responses', async () => {
    const listing = {
      id: '7', propertyCode: 'C-007', condoName: 'City Place', price: 18000,
      bedrooms: 1, bathrooms: 1, size: 32, ownerName: 'Private Owner',
      contactChannels: { phone: 'private-number' }, details: {}, status: 'published',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    condoQueryBuilder.getManyAndCount.mockResolvedValue([[listing], 1]);
    condoListings.findOneBy.mockResolvedValue(listing);

    const publicList = await request(app.getHttpServer()).get('/api/condo').expect(200);
    expect(publicList.body.data[0]).toMatchObject({ condoName: 'City Place', ownerName: '', contactChannels: {} });
    expect(publicList.body.data[0]).not.toHaveProperty('status');
    const publicDetail = await request(app.getHttpServer()).get('/api/condo/7').expect(200);
    expect(publicDetail.body).toMatchObject({ ownerName: '', contactChannels: {} });
    expect(publicDetail.body).not.toHaveProperty('status');

    const staffList = await request(app.getHttpServer()).get('/api/condo?scope=staff').set('Authorization', 'Bearer mod-test').expect(200);
    expect(staffList.body.data[0]).toMatchObject({ ownerName: 'Private Owner', contactChannels: { phone: 'private-number' }, status: 'published' });
    const staffDetail = await request(app.getHttpServer()).get('/api/condo/7?scope=staff').set('Authorization', 'Bearer mod-test').expect(200);
    expect(staffDetail.body).toMatchObject({ ownerName: 'Private Owner', contactChannels: { phone: 'private-number' }, status: 'published' });
  });

  it('/api/condo maps validation, duplicate, and not-found errors', async () => {
    await request(app.getHttpServer()).get('/api/condo?limit=101').expect(400);

    condoListings.findOneBy.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer()).get('/api/condo/99').expect(404);

    condoListings.save.mockRejectedValueOnce({ code: '23505' });
    await request(app.getHttpServer())
      .post('/api/condo')
      .set('Authorization', 'Bearer admin-test')
      .send({
        propertyCode: 'C-001',
        condoName: 'Sukhumvit Place',
        price: 1000000,
        size: 40,
        ownerName: 'Owner',
      })
      .expect(409);
  });

  it('/api/condo keeps coordinates and the Google Maps URL independent', async () => {
    const body = {
      propertyCode: 'C-LOCATION', condoName: 'Location Place', price: 100,
      size: 30, ownerName: 'Owner', latitude: 13.7563, longitude: 100.5018,
      googleMapsUrl: 'https://maps.app.goo.gl/condo-listing',
    };
    await request(app.getHttpServer()).post('/api/condo')
      .set('Authorization', 'Bearer mod-test').send(body).expect(201)
      .expect((response) => {
        expect(response.body).toMatchObject({
          latitude: body.latitude, longitude: body.longitude,
          googleMapsUrl: body.googleMapsUrl,
        });
      });
    await request(app.getHttpServer()).post('/api/condo')
      .set('Authorization', 'Bearer mod-test')
      .send({ ...body, longitude: undefined }).expect(400);

    condoListings.findOneBy.mockResolvedValueOnce({ id: '1', ...body });
    await request(app.getHttpServer()).patch('/api/condo/1')
      .set('Authorization', 'Bearer mod-test')
      .send({ latitude: null, longitude: null }).expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({
          latitude: null, longitude: null, googleMapsUrl: body.googleMapsUrl,
        });
      });
  });

  it('hides draft details from visitors but includes owner contact for staff', async () => {
    const draft = {
      id: '10', propertyCode: 'C-010', condoName: 'Rama Place', price: 100,
      bedrooms: 1, bathrooms: 1, size: 30, ownerName: 'Owner',
      contactChannels: { phone: '123' }, details: {}, status: 'draft',
    };
    condoListings.findOneBy.mockImplementation(async (where: { status?: string }) => where.status === 'published' ? null : draft);
    await request(app.getHttpServer()).get('/api/condo/10').expect(404);
    await request(app.getHttpServer()).get('/api/condo/10?scope=staff').expect(401);
    await request(app.getHttpServer()).get('/api/condo/10?scope=staff').set('Authorization', 'Bearer forced-test').expect(403);
    await request(app.getHttpServer()).get('/api/condo/10?scope=staff').set('Authorization', 'Bearer mod-test').expect(200).expect({ ...draft, photos: [] });
  });

  it('keeps private photo URLs hidden and allows staff previews', async () => {
    const url = '/api/condo/10/photos/123e4567-e89b-42d3-a456-426614174000/file';
    await request(app.getHttpServer()).get(url).expect(404);
    await request(app.getHttpServer()).get(url).set('Authorization', 'Bearer forced-test').expect(404);
    await request(app.getHttpServer()).get(url).set('Authorization', 'Bearer mod-test')
      .expect(200).expect('Content-Type', 'image/jpeg').expect('X-Content-Type-Options', 'nosniff')
      .expect('Cache-Control', 'private, no-store')
      .expect((response) => expect(response.body.toString()).toBe('staff photo'));
    expect(photoService.read).toHaveBeenNthCalledWith(1, '10', '123e4567-e89b-42d3-a456-426614174000', false);
    expect(photoService.read).toHaveBeenNthCalledWith(2, '10', '123e4567-e89b-42d3-a456-426614174000', false);
    expect(photoService.read).toHaveBeenNthCalledWith(3, '10', '123e4567-e89b-42d3-a456-426614174000', true);
  });

  it('requires completed staff authentication for every photo mutation and rejects uploads without the photo field', async () => {
    const base = '/api/condo/1/photos';
    const operations = [
      () => request(app.getHttpServer()).post(base).send({}),
      () => request(app.getHttpServer()).put(`${base}/${photoIdForE2e}`).send({}),
      () => request(app.getHttpServer()).patch(`${base}/order`).send({ photoIds: [] }),
      () => request(app.getHttpServer()).patch(`${base}/${photoIdForE2e}/cover`).send({}),
      () => request(app.getHttpServer()).delete(`${base}/${photoIdForE2e}`),
    ];
    for (const operation of operations) await operation().expect(401);
    for (const operation of operations) await operation().set('Authorization', 'Bearer forced-test').expect(403);

    await request(app.getHttpServer()).post(base).set('Authorization', 'Bearer mod-test')
      .field('other', 'wrong field').expect(400);
    await request(app.getHttpServer()).put(`${base}/${photoIdForE2e}`).set('Authorization', 'Bearer mod-test')
      .field('other', 'wrong field').expect(400);
    expect(photoService.add).not.toHaveBeenCalled();
    expect(photoService.replace).not.toHaveBeenCalled();
    await request(app.getHttpServer()).post(base).set('Authorization', 'Bearer mod-test')
      .type('form').send({}).expect(400);
    await request(app.getHttpServer()).put(`${base}/${photoIdForE2e}`).set('Authorization', 'Bearer mod-test')
      .type('form').send({}).expect(400);
    expect(photoService.add).toHaveBeenCalledTimes(1);
    expect(photoService.replace).toHaveBeenCalledTimes(1);

    photoService.add.mockClear();
    await request(app.getHttpServer()).post(base).set('Authorization', 'Bearer mod-test')
      .attach('photo', Buffer.from('multipart image bytes'), { filename: 'unit.png', contentType: 'image/png' })
      .expect(201).expect({ id: photoIdForE2e, url: `/api/condo/1/photos/${photoIdForE2e}/file`, position: 0, isCover: true });
    expect(photoService.add).toHaveBeenCalledTimes(1);
  });

  it('bounds multipart uploads before they reach the photo service', async () => {
    const base = '/api/condo/1/photos';
    const file = Buffer.alloc(10 * 1024 * 1024 + 1, 0x01);
    await request(app.getHttpServer()).post(base).set('Authorization', 'Bearer mod-test')
      .attach('photo', file, { filename: 'large.png', contentType: 'image/png' }).expect(413);
    expect(photoService.add).not.toHaveBeenCalled();
  });

  it('/api/condo protects templates and generation for staff', async () => {
    await request(app.getHttpServer()).get('/api/condo/post-templates').expect(401);
    await request(app.getHttpServer()).post('/api/condo/post-generations').send({ listingId: '1', templateId: '1' }).expect(401);
    await request(app.getHttpServer()).get('/api/condo/10/marketing-template').expect(401);
    await request(app.getHttpServer())
      .get('/api/condo/post-templates')
      .set('Authorization', 'Bearer mod-test')
      .expect(200)
      .expect([]);

    await request(app.getHttpServer())
      .post('/api/condo/post-generations')
      .set('Authorization', 'Bearer mod-test')
      .send({ listingId: 'not-an-id', templateId: '1' })
      .expect(400);

    condoListings.findOneBy.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer())
      .post('/api/condo/post-generations')
      .set('Authorization', 'Bearer mod-test')
      .send({ listingId: '99', templateId: '1' })
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/condo/not-an-id/marketing-template')
      .set('Authorization', 'Bearer mod-test')
      .expect(400);

    condoListings.findOneBy.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer())
      .get('/api/condo/99/marketing-template')
      .set('Authorization', 'Bearer mod-test')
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
      .set('Authorization', 'Bearer mod-test')
      .expect(200)
      .expect({ content: 'ขาย Rama Place ราคา 0 บาท' });
  });

  it('enforces admin-only accounts and forced password changes', async () => {
    await request(app.getHttpServer()).get('/api/moderators').expect(401);
    await request(app.getHttpServer()).get('/api/moderators').set('Authorization', 'Bearer mod-test').expect(403);
    await request(app.getHttpServer()).get('/api/moderators').set('Authorization', 'Bearer admin-test').expect(200);
    await request(app.getHttpServer()).post('/api/moderators').set('Authorization', 'Bearer mod-test').send({ username: 'newmod', temporaryPassword: 'temporary-password' }).expect(403);
    await request(app.getHttpServer()).post('/api/moderators').set('Authorization', 'Bearer admin-test').send({ username: 'newmod', temporaryPassword: 'temporary-password' }).expect(201);
    await request(app.getHttpServer()).patch('/api/moderators/1').set('Authorization', 'Bearer mod-test').send({ active: false }).expect(403);
    await request(app.getHttpServer()).post('/api/moderators/1/reset-password').set('Authorization', 'Bearer mod-test').send({ temporaryPassword: 'temporary-password' }).expect(403);
    await request(app.getHttpServer()).get('/api/condo/post-templates').set('Authorization', 'Bearer forced-test').expect(403);
    await request(app.getHttpServer()).post('/api/auth/change-password').set('Authorization', 'Bearer forced-test').send({ currentPassword: 'temporary-password', newPassword: 'permanent-password' }).expect(201);
  });

  afterEach(async () => {
    await app?.close();
  });
});
