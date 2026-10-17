import { describe, expect, it, vi } from 'vitest';
import { PostTemplateService } from './post-template.service.js';
import { INITIAL_POST_TEMPLATES } from './seeds/post-templates.seed.js';
import type { CondoListing } from './entities/condo-listing.entity.js';
import type { CondoPostTemplate } from './entities/condo-post-template.entity.js';

function makeListing(): CondoListing {
  return {
    id: '10',
    propertyCode: 'C-010',
    condoName: 'Rama Place',
    price: 0,
    bedrooms: 1,
    bathrooms: 1,
    size: 30,
    ownerName: 'secret owner',
    contactChannels: { email: 'secret@example.test' },
    details: {},
  } as CondoListing;
}

function makeTemplate(id: string, content: string): CondoPostTemplate {
  return { id, key: 'standard-listing', name: 'Standard', locale: 'th', content } as CondoPostTemplate;
}

describe('PostTemplateService', () => {
  it('creates, updates, and deletes templates while protecting standard-listing', async () => {
    const standard = makeTemplate('1', 'x {{price}}');
    const other = Object.assign(makeTemplate('2', 'x {{price}}'), { key: 'custom' });
    const templates = {
      create: vi.fn((value: unknown) => value),
      save: vi.fn(async (value: unknown) => value),
      findOneBy: vi.fn().mockResolvedValueOnce(standard).mockResolvedValueOnce(standard).mockResolvedValueOnce(other),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    const service = new PostTemplateService(templates as never, {} as never);

    await expect(service.create({ key: 'custom', name: 'Custom', locale: 'en', content: '{{price}}' }))
      .resolves.toMatchObject({ key: 'custom', name: 'Custom', locale: 'en' });
    await expect(service.update('1', { content: 'Price: {{price}}' }))
      .resolves.toMatchObject({ id: '1', content: 'Price: {{price}}' });
    await expect(service.remove('1')).rejects.toMatchObject({ status: 409 });
    await service.remove('2');
    expect(templates.remove).toHaveBeenCalledWith(other);
  });

  it('rejects invalid and immutable template fields', async () => {
    const service = new PostTemplateService({} as never, {} as never);
    await expect(service.create({ key: 'x', name: 'X', locale: 'en', content: '{{ownerName}}' }))
      .rejects.toMatchObject({ status: 400 });
    await expect(service.update('1', { key: 'replacement' }))
      .rejects.toMatchObject({ status: 400 });
  });

  it('returns validated templates in repository order with discovery fields', async () => {
    const templates = {
      find: vi.fn().mockResolvedValue([makeTemplate('2', INITIAL_POST_TEMPLATES[0].content)]),
    };
    const service = new PostTemplateService(templates as never, {} as never);

    await expect(service.findAll()).resolves.toEqual([
      {
        id: '2',
        key: 'standard-listing',
        name: 'Standard',
        locale: 'th',
        content: INITIAL_POST_TEMPLATES[0].content,
      },
    ]);
    expect(templates.find).toHaveBeenCalledWith({ order: { key: 'ASC' } });
  });

  it('generates source metadata only and persists nothing', async () => {
    const listing = makeListing();
    const templates = {
      findOneBy: vi.fn().mockResolvedValue(makeTemplate('7', 'ขาย {{condoName}} ราคา {{price}} บาท')),
    };
    const listings = { findOneBy: vi.fn().mockResolvedValue(listing) };
    const service = new PostTemplateService(templates as never, listings as never);

    await expect(service.generate({ listingId: '10', templateId: '7' })).resolves.toEqual({
      text: 'ขาย Rama Place ราคา 0 บาท',
      listing: { id: '10', propertyCode: 'C-010', condoName: 'Rama Place' },
      template: { id: '7', key: 'standard-listing', name: 'Standard', locale: 'th' },
    });
    expect(listings.findOneBy).toHaveBeenCalledWith({ id: '10' });
    expect(templates.findOneBy).toHaveBeenCalledWith({ id: '7' });
  });

  it('renders the standard listing template with only safe listing fields', async () => {
    const listing = makeListing();
    listing.details = { floor: 8, furnished: true, amenities: ['Pool'], view: 'City' };
    const templates = {
      findOneBy: vi.fn().mockResolvedValue(makeTemplate('7', INITIAL_POST_TEMPLATES[0].content)),
    };
    const listings = { findOneBy: vi.fn().mockResolvedValue(listing) };
    const service = new PostTemplateService(templates as never, listings as never);

    await expect(service.getMarketingTemplate('10')).resolves.toEqual({
      content: expect.stringContaining('Rama Place'),
    });
    const result = await service.getMarketingTemplate('10');
    expect(result.content).toContain('ชั้น 8');
    expect(result.content).toContain('มีเฟอร์นิเจอร์');
    expect(result.content).not.toContain('secret owner');
    expect(result.content).not.toContain('secret@example.test');
    expect(listings.findOneBy).toHaveBeenCalledWith({ id: '10' });
    expect(templates.findOneBy).toHaveBeenCalledWith({ key: 'standard-listing' });
  });

  it('validates the listing id and returns not found for listing or default template', async () => {
    const templates = { findOneBy: vi.fn() };
    const listings = { findOneBy: vi.fn() };
    const service = new PostTemplateService(templates as never, listings as never);

    await expect(service.getMarketingTemplate('0')).rejects.toMatchObject({ status: 400 });
    expect(listings.findOneBy).not.toHaveBeenCalled();

    listings.findOneBy.mockResolvedValue(undefined);
    await expect(service.getMarketingTemplate('99')).rejects.toMatchObject({ status: 404 });

    listings.findOneBy.mockResolvedValue(makeListing());
    templates.findOneBy.mockResolvedValue(undefined);
    await expect(service.getMarketingTemplate('10')).rejects.toMatchObject({ status: 404 });
  });

  it('rejects invalid request bodies, unknown ids, missing source facts, and malformed templates', async () => {
    const listing = makeListing();
    const templates = { findOneBy: vi.fn() };
    const listings = { findOneBy: vi.fn() };
    const service = new PostTemplateService(templates as never, listings as never);

    await expect(service.generate([])).rejects.toMatchObject({ status: 400 });
    await expect(service.generate({ listingId: 'x', templateId: '1' })).rejects.toMatchObject({ status: 400 });
    await expect(service.generate({ listingId: '1', templateId: '1', extra: true })).rejects.toMatchObject({ status: 400 });

    listings.findOneBy.mockResolvedValue(undefined);
    await expect(service.generate({ listingId: '99', templateId: '1' })).rejects.toMatchObject({ status: 404 });

    listings.findOneBy.mockResolvedValue(listing);
    templates.findOneBy.mockResolvedValue(undefined);
    await expect(service.generate({ listingId: '10', templateId: '99' })).rejects.toMatchObject({ status: 404 });

    templates.findOneBy.mockResolvedValue(makeTemplate('1', 'x {{ownerName}}'));
    await expect(service.generate({ listingId: '10', templateId: '1' })).rejects.toMatchObject({ status: 400 });

    templates.findOneBy.mockResolvedValue(makeTemplate('1', 'x {{price}}'));
    listings.findOneBy.mockResolvedValue(Object.assign({}, listing, { condoName: ' ' }));
    await expect(service.generate({ listingId: '10', templateId: '1' })).rejects.toMatchObject({ status: 400 });
    listings.findOneBy.mockResolvedValue(Object.assign({}, listing, { price: undefined }));
    await expect(service.generate({ listingId: '10', templateId: '1' })).rejects.toMatchObject({ status: 400 });
  });
});
