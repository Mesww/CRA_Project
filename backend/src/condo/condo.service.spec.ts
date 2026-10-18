import type { CondoAttributeDefinition } from './entities/condo-attribute-definition.entity.js';
import type { CondoListing } from './entities/condo-listing.entity.js';
import { AttributeValueType } from './types/condo.types.js';
import { CondoService } from './condo.service.js';
import { expect, describe, it, vi } from 'vitest';

function definition(key: string, valueType: AttributeValueType) {
  return { key, valueType } as CondoAttributeDefinition;
}

function makeQueryBuilder() {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const builder = {
    andWhere: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'andWhere', args });
      return builder;
    }),
    orderBy: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'orderBy', args });
      return builder;
    }),
    addOrderBy: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'addOrderBy', args });
      return builder;
    }),
    skip: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'skip', args });
      return builder;
    }),
    take: vi.fn((...args: unknown[]) => {
      calls.push({ method: 'take', args });
      return builder;
    }),
    getManyAndCount: vi.fn().mockResolvedValue([[], 0]),
    calls,
  };
  return builder;
}

function makeService() {
  const queryBuilder = makeQueryBuilder();
  const repository = {
    create: vi.fn((value: unknown) => value),
    save: vi.fn(async (value: unknown) => value),
    findOneBy: vi.fn(),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(() => queryBuilder),
  };
  const definitions = {
    find: vi.fn().mockResolvedValue([
      definition('floor', AttributeValueType.NUMBER),
      definition('furnished', AttributeValueType.BOOLEAN),
    ]),
  };
  return {
    service: new CondoService(repository as never, definitions as never),
    repository,
    definitions,
    queryBuilder,
  };
}

const validBody = {
  propertyCode: 'C-001',
  condoName: 'Sukhumvit Place',
  price: 1000000,
  size: 40,
  ownerName: 'Owner',
};

describe('CondoService', () => {
  it('creates a listing with entity defaults when optional fields are omitted', async () => {
    const { service, repository } = makeService();
    await service.create(validBody);

    expect(repository.create).toHaveBeenCalledWith(validBody);
    expect(repository.save).toHaveBeenCalledWith(validBody);
  });

  it('validates dynamic details on create', async () => {
    const { service } = makeService();

    await expect(
      service.create({ ...validBody, details: { floor: 'twelve' } }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.create({ ...validBody, details: { unknown: true } }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('accepts optional coordinate pairs and independent Google Maps URLs', async () => {
    const { service, repository } = makeService();
    const body = {
      ...validBody,
      latitude: 13.7563,
      longitude: 100.5018,
      googleMapsUrl: 'https://maps.app.goo.gl/example',
    };
    await service.create(body);
    expect(repository.create).toHaveBeenCalledWith(body);

    const urlOnly = { ...validBody, googleMapsUrl: 'https://www.google.com/maps/place/Example' };
    await service.create(urlOnly);
    expect(repository.create).toHaveBeenLastCalledWith(urlOnly);
  });

  it('requires coordinates as a valid pair on create and patch', async () => {
    const { service } = makeService();
    for (const coordinates of [
      { latitude: 10 },
      { longitude: 20 },
      { latitude: null, longitude: 20 },
      { latitude: 91, longitude: 20 },
      { latitude: 10, longitude: -181 },
      { latitude: Number.NaN, longitude: 20 },
    ]) {
      await expect(service.create({ ...validBody, ...coordinates })).rejects.toMatchObject({ status: 400 });
      await expect(service.update('1', coordinates)).rejects.toMatchObject({ status: 400 });
    }
  });

  it('preserves omitted coordinates and permits clearing the pair', async () => {
    const { service, repository } = makeService();
    const listing = { ...validBody, id: '1', latitude: 13, longitude: 100 } as CondoListing;
    repository.findOneBy.mockResolvedValue(listing);
    await service.update('1', { condoName: 'New name' });
    expect(listing.latitude).toBe(13);
    expect(listing.longitude).toBe(100);

    await service.update('1', { latitude: null, longitude: null });
    expect(listing.latitude).toBeNull();
    expect(listing.longitude).toBeNull();
  });

  it('validates the Google Maps URL independently and permits clearing it', async () => {
    const { service, repository } = makeService();
    for (const googleMapsUrl of [
      '', 'https://example.com/maps', 'http://google.com/maps',
      'https://google.com.evil.example/maps', 'https://google.com/',
    ]) {
      await expect(service.create({ ...validBody, googleMapsUrl })).rejects.toMatchObject({ status: 400 });
    }
    const listing = { ...validBody, id: '1', googleMapsUrl: 'https://maps.google.com/maps?q=condo' } as CondoListing;
    repository.findOneBy.mockResolvedValue(listing);
    await service.update('1', { googleMapsUrl: null });
    expect(listing.googleMapsUrl).toBeNull();
    await service.update('1', { googleMapsUrl: 'https://www.google.co.th/maps/place/Condo' });
    expect(listing.googleMapsUrl).toBe('https://www.google.co.th/maps/place/Condo');
    expect(listing.latitude).toBeUndefined();
  });

  it('rejects numeric values outside PostgreSQL integer columns', async () => {
    const { service } = makeService();

    await expect(
      service.create({ ...validBody, price: 2_147_483_648 }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.findAll({ minPrice: '2147483648' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('updates only supplied fields and preserves omitted nested objects', async () => {
    const { service, repository } = makeService();
    const listing = {
      ...validBody,
      id: '9',
      contactChannels: { phone: '123' },
      details: { floor: 4 },
    } as unknown as CondoListing;
    repository.findOneBy.mockResolvedValue(listing);
    repository.save.mockImplementation(async (value: unknown) => value);

    const result = await service.update('9', { condoName: 'Updated Place' });

    expect(result.condoName).toBe('Updated Place');
    expect(result.contactChannels).toEqual({ phone: '123' });
    expect(result.details).toEqual({ floor: 4 });
    expect(repository.save).toHaveBeenCalledWith(listing);
  });

  it('rejects an empty patch, duplicate property codes, and missing listings', async () => {
    const { service, repository } = makeService();
    await expect(service.update('1', {})).rejects.toMatchObject({ status: 400 });

    repository.save.mockRejectedValueOnce({ driverError: { code: '23505' } });
    await expect(service.create(validBody)).rejects.toMatchObject({ status: 409 });

    repository.findOneBy.mockResolvedValue(undefined);
    await expect(service.findOne('99')).rejects.toMatchObject({ status: 404 });
    await expect(service.remove('99')).rejects.toMatchObject({ status: 403 });
  });

  it('constructs parameterized filters, search, sorting, and bounded pagination', async () => {
    const { service, queryBuilder } = makeService();

    const result = await service.findAll({
      propertyCode: 'c-0',
      search: 'place',
      minPrice: '10',
      maxPrice: '20',
      contactChannels: '{"phone":"123"}',
      details: '{"floor":4}',
      sortBy: 'price',
      sortOrder: 'asc',
      limit: '10',
      offset: '5',
    }, true);

    expect(result).toEqual({ data: [], total: 0, limit: 10, offset: 5 });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.contact_channels @> CAST(:contactChannels AS jsonb)',
      { contactChannels: '{"phone":"123"}' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.details @> CAST(:details AS jsonb)',
      { details: '{"floor":4}' },
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith('listing.price', 'ASC');
    expect(queryBuilder.addOrderBy).toHaveBeenCalledWith('listing.id', 'DESC');
    expect(queryBuilder.take).toHaveBeenCalledWith(10);
    expect(queryBuilder.skip).toHaveBeenCalledWith(5);
  });

  it('does not let public queries reveal owner data through filters or ordering', async () => {
    const { service, queryBuilder } = makeService();
    await expect(service.findAll({ ownerName: 'secret' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ contactChannels: '{"phone":"123"}' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ sortBy: 'ownerName' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ columnFilters: '[{"field":"ownerName","operator":"contains","value":"secret"}]' })).rejects.toMatchObject({ status: 400 });
    await service.findAll({ search: 'place' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      '(listing.propertyCode ILIKE :search OR listing.condoName ILIKE :search)',
      { search: '%place%' },
    );
  });

  it('sorts added and staff status columns in the database before paginating', async () => {
    const { service, queryBuilder } = makeService();

    await service.findAll({ sortBy: 'createdAt', sortOrder: 'desc', limit: '25', offset: '25' });
    expect(queryBuilder.orderBy).toHaveBeenCalledWith('listing.createdAt', 'DESC');
    expect(queryBuilder.skip).toHaveBeenCalledWith(25);
    expect(queryBuilder.take).toHaveBeenCalledWith(25);

    await service.findAll({ sortBy: 'status', sortOrder: 'asc' }, true);
    expect(queryBuilder.orderBy).toHaveBeenCalledWith('listing.status', 'ASC');
  });

  it('limits public queries to published listings and supports staff state filters', async () => {
    const { service, queryBuilder } = makeService();
    await service.findAll({});
    expect(queryBuilder.andWhere).toHaveBeenCalledWith("listing.status = 'published'");

    queryBuilder.calls.length = 0;
    await service.findAll({ status: 'archived' }, true);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('listing.status = :status', { status: 'archived' });
  });

  it('composes validated column filters with existing filters before count and pagination', async () => {
    const { service, queryBuilder } = makeService();
    const filters = JSON.stringify([
      { field: 'condoName', operator: 'contains', value: 'Loft_%' },
      { field: 'price', operator: '>=', value: '1000' },
    ]);
    await service.findAll({ columnFilters: filters, minPrice: '500', limit: '3', offset: '6' });

    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.condoName ILIKE :columnFilter0', { columnFilter0: '%Loft\\_\\%%' },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.price >= :columnFilter1', { columnFilter1: 1000 },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.price >= :priceMin', { priceMin: 500 },
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(6);
    expect(queryBuilder.take).toHaveBeenCalledWith(3);
  });

  it('uses UTC calendar-day boundaries for createdAt filters', async () => {
    const { service, queryBuilder } = makeService();
    await service.findAll({ columnFilters: '[{"field":"createdAt","operator":"is","value":"2024-02-29"}]' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.createdAt >= :columnFilter0 AND listing.createdAt < :columnFilter0End',
      { columnFilter0: '2024-02-29T00:00:00.000Z', columnFilter0End: '2024-03-01T00:00:00.000Z' },
    );
    queryBuilder.calls.length = 0;
    await service.findAll({ columnFilters: '[{"field":"createdAt","operator":"after","value":"2024-12-31"}]' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.createdAt >= :columnFilter0End',
      { columnFilter0: '2024-12-31T00:00:00.000Z', columnFilter0End: '2025-01-01T00:00:00.000Z' },
    );
    await service.findAll({ columnFilters: '[{"field":"createdAt","operator":"is","value":"0001-01-01"}]' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'listing.createdAt >= :columnFilter0 AND listing.createdAt < :columnFilter0End',
      { columnFilter0: '0001-01-01T00:00:00.000Z', columnFilter0End: '0001-01-02T00:00:00.000Z' },
    );
  });

  it('rejects malformed column filter shapes, values, and public status filters', async () => {
    const { service } = makeService();
    const invalidFilters = [
      '{', 'null', '[{}]', '[{"field":"unknown","operator":"equals","value":"x"}]',
      '[{"field":"id","operator":"equals","value":"0"}]',
      '[{"field":"size","operator":">=","value":"0"}]',
      '[{"field":"createdAt","operator":"is","value":"2023-02-29"}]',
      '[{"field":"condoName","operator":"contains","value":"   "}]',
      JSON.stringify(Array.from({ length: 21 }, () => ({ field: 'price', operator: '=', value: '1' }))),
    ];
    for (const columnFilters of invalidFilters) {
      await expect(service.findAll({ columnFilters })).rejects.toMatchObject({ status: 400 });
    }
    await expect(service.findAll({ columnFilters: '[{"field":"status","operator":"is","value":"draft"}]' }))
      .rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ columnFilters: '[{"field":"status","operator":"is","value":"draft"}]' }, true))
      .resolves.toMatchObject({ data: [], total: 0 });
  });

  it('hides nonpublished listing details from public reads and permits staff access', async () => {
    const { service, repository } = makeService();
    repository.findOneBy.mockResolvedValue(undefined);
    await expect(service.findOne('9')).rejects.toMatchObject({ status: 404 });
    expect(repository.findOneBy).toHaveBeenLastCalledWith({ id: '9', status: 'published' });

    repository.findOneBy.mockResolvedValue({ id: '9', status: 'draft' });
    await expect(service.findOne('9', true)).resolves.toMatchObject({ status: 'draft' });
    expect(repository.findOneBy).toHaveBeenLastCalledWith({ id: '9' });
  });

  it('rejects malformed and out-of-range listing queries', async () => {
    const { service } = makeService();
    await expect(service.findAll({ sortBy: 'updatedAt' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ limit: '101' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ minSize: '9', maxSize: '2' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findAll({ details: '[]' })).rejects.toMatchObject({ status: 400 });
    await expect(service.findOne('9223372036854775808')).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      service.findAll({ id: '9223372036854775808' }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
