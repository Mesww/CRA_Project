import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { CondoPhotoService } from './condo-photo.service.js';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { CondoListing } from './entities/condo-listing.entity.js';
const photoId = '123e4567-e89b-42d3-a456-426614174000';

function service(listing: unknown = { id: '1', status: 'draft' }) {
  const photos = { find: vi.fn().mockResolvedValue([]), findOneBy: vi.fn() };
  const listings = { findOne: vi.fn().mockResolvedValue(listing) };
  const dataSource = { transaction: vi.fn() };
  const config = { get: vi.fn().mockReturnValue('/tmp/condo-photos-test') };
  return { instance: new CondoPhotoService(photos as never, listings as never, dataSource as never, config as never), photos, listings, dataSource };
}

async function photoHarness(initial: Array<Record<string, any>> = []) {
  const directory = await mkdtemp(join(tmpdir(), 'condo-photo-test-'));
  const rows = initial.map((row) => ({ ...row }));
  const listings = { findOne: vi.fn().mockResolvedValue({ id: '1', status: 'draft' }) };
  const photos = {
    find: vi.fn(async () => rows.slice().sort((a, b) => a.position - b.position)),
    findOneBy: vi.fn(async (where: { id: string; listingId: string }) => rows.find((row) => row.id === where.id && row.listingId === where.listingId) ?? null),
    create: vi.fn((input: Record<string, unknown>) => ({ id: randomUUID(), ...input })),
    save: vi.fn(async (input: Record<string, any> | Array<Record<string, any>>) => {
      if (Array.isArray(input)) {
        for (const item of input) Object.assign(rows.find((row) => row.id === item.id)!, item);
        return input;
      }
      const existing = rows.find((row) => row.id === input.id);
      if (existing) Object.assign(existing, input);
      else rows.push(input);
      return input;
    }),
    delete: vi.fn(async (id: string) => { const index = rows.findIndex((row) => row.id === id); if (index >= 0) rows.splice(index, 1); }),
  };
  const listingRepo = { findOne: listings.findOne };
  const managerWithRepos = {
    getRepository: (entity: unknown) => {
      // The service asks for entity classes; dispatch by table shape for this focused transaction fake.
      return entity === CondoListing ? listingRepo : photos;
    },
    query: vi.fn().mockResolvedValue(undefined),
  };
  let queue = Promise.resolve();
  const dataSource = {
    transaction: vi.fn(<T>(run: (manager: never) => Promise<T>) => {
      const current = queue.then(() => run(managerWithRepos as never));
      queue = current.then(() => undefined, () => undefined);
      return current;
    }),
  };
  const config = { get: vi.fn().mockReturnValue(directory) };
  const instance = new CondoPhotoService(photos as never, listings as never, dataSource as never, config as never);
  return { instance, rows, photos, listings, dataSource, queries: managerWithRepos.query, directory, cleanup: () => rm(directory, { recursive: true, force: true }) };
}

async function validPng() {
  const buffer = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'white' } }).png().toBuffer();
  return { buffer, size: buffer.length, mimetype: 'image/png' };
}

describe('CondoPhotoService validation and access', () => {
  it('rejects SVG content even when uploaded with an image MIME type', async () => {
    const { instance, dataSource } = service();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>');
    await expect(instance.add('1', { buffer: svg, size: svg.length, mimetype: 'image/svg+xml' })).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects spoofed and malformed image bytes', async () => {
    const { instance } = service();
    const bytes = Buffer.from('not a real jpeg');
    await expect(instance.add('1', { buffer: bytes, size: bytes.length, mimetype: 'image/jpeg' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a supported image when its declared MIME does not match the decoded format', async () => {
    const { instance } = service();
    const bytes = await sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } }).png().toBuffer();
    await expect(instance.add('1', { buffer: bytes, size: bytes.length, mimetype: 'image/svg+xml' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects animated WebP content even when its MIME and signature are valid', async () => {
    const { instance } = service();
    const buffer = Buffer.from('UklGRsAAAABXRUJQVlA4WAoAAAACAAAAAAAAAAAAQU5JTQYAAAD/////AABBTk1GSAAAAAAAAAAAAAAAAAAAAGQAAAJWUDggMAAAANABAJ0BKgEAAQACADQloAJ0ugH4AAOwAP7wxAv/ILlhdcjX/yA/5Af8gP/48gAAAEFOTUZEAAAAAAAAAAAAAAAAAAAAZAAAAFZQOCAsAAAAlAEAnQEqAQABAAAANCWgAnS6AAOYAP75k2//kB//kB//kB//ID/iF3sgMAA=', 'base64');
    expect((await sharp(buffer, { animated: true }).metadata()).pages).toBe(2);
    await expect(instance.add('1', { buffer, size: buffer.length, mimetype: 'image/webp' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects original files larger than 10 MB before decoding', async () => {
    const { instance } = service();
    await expect(instance.add('1', { buffer: Buffer.alloc(1), size: 10 * 1024 * 1024 + 1, mimetype: 'image/png' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('hides private listings from anonymous photo reads', async () => {
    const { instance, listings, photos } = service(null);
    await expect(instance.read('1', photoId, false)).rejects.toBeInstanceOf(NotFoundException);
    expect(listings.findOne).toHaveBeenCalledWith({ where: { id: '1', status: 'published' } });
    expect(photos.findOneBy).not.toHaveBeenCalled();
  });

  it('checks published status for each public read and permits staff on drafts', async () => {
    const { instance, listings, photos } = service();
    listings.findOne.mockResolvedValue({ id: '1', status: 'draft' });
    await expect(instance.read('1', photoId, false)).rejects.toBeInstanceOf(NotFoundException);
    expect(listings.findOne).toHaveBeenCalledWith({ where: { id: '1', status: 'published' } });
    photos.findOneBy.mockResolvedValue({ fileName: '../outside.png' });
    // Staff lookup is permitted, but unsafe persisted paths are not used directly by routing.
    await expect(instance.read('1', photoId, true)).rejects.toBeInstanceOf(NotFoundException);
    expect(listings.findOne).toHaveBeenLastCalledWith({ where: { id: '1' } });
  });

  it('stores the first upload as cover and refuses a thirteenth photo under the listing transaction', async () => {
    const harness = await photoHarness();
    try {
      const created = await harness.instance.add('1', await validPng());
      expect(created).toMatchObject({ position: 0, isCover: true, url: `/api/condo/1/photos/${created.id}/file` });
      expect(harness.rows).toHaveLength(1);
      expect(await readdir(harness.directory)).toContain(harness.rows[0]!.fileName);

      const full = await photoHarness(Array.from({ length: 12 }, (_, index) => ({
        id: index === 0 ? photoId : randomUUID(), listingId: '1', fileName: `${randomUUID()}.png`,
        mimeType: 'image/png', position: index, isCover: index === 0,
      })));
      try {
        await expect(full.instance.add('1', await validPng())).rejects.toBeInstanceOf(ConflictException);
        expect(full.rows).toHaveLength(12);
        expect(await readdir(full.directory)).toEqual([]);
        expect(full.listings.findOne).toHaveBeenCalledWith({ where: { id: '1' }, lock: { mode: 'pessimistic_write' } });
      } finally { await full.cleanup(); }
    } finally { await harness.cleanup(); }
  });

  it('serializes concurrent uploads so only the final available slot can be claimed', async () => {
    const harness = await photoHarness(Array.from({ length: 11 }, (_, index) => ({
      id: randomUUID(), listingId: '1', fileName: `${randomUUID()}.png`, mimeType: 'image/png', position: index, isCover: index === 0,
    })));
    try {
      const results = await Promise.allSettled([harness.instance.add('1', await validPng()), harness.instance.add('1', await validPng())]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
      expect(harness.rows).toHaveLength(12);
      expect(harness.rows.filter((row) => row.isCover)).toHaveLength(1);
    } finally { await harness.cleanup(); }
  });

  it('requires an exact reorder permutation and persists the accepted positions', async () => {
    const ids = [photoId, '123e4567-e89b-42d3-a456-426614174001', '123e4567-e89b-42d3-a456-426614174002'];
    const harness = await photoHarness(ids.map((id, position) => ({ id, listingId: '1', fileName: `${randomUUID()}.png`, mimeType: 'image/png', position, isCover: position === 0 })));
    try {
      await expect(harness.instance.reorder('1', [ids[0], ids[0], ids[2]])).rejects.toBeInstanceOf(BadRequestException);
      await expect(harness.instance.reorder('1', [ids[0], ids[1]])).rejects.toBeInstanceOf(BadRequestException);
      expect(harness.rows.map((row) => row.position)).toEqual([0, 1, 2]);
      const reordered = await harness.instance.reorder('1', [ids[2], ids[0], ids[1]]);
      expect(reordered.map((photo) => photo.id)).toEqual([ids[2], ids[0], ids[1]]);
      expect(harness.rows.sort((a, b) => a.position - b.position).map((row) => row.id)).toEqual([ids[2], ids[0], ids[1]]);
    } finally { await harness.cleanup(); }
  });

  it('removing the cover selects the first remaining photo and compacts positions', async () => {
    const ids = [photoId, '123e4567-e89b-42d3-a456-426614174001', '123e4567-e89b-42d3-a456-426614174002'];
    const harness = await photoHarness(ids.map((id, position) => ({ id, listingId: '1', fileName: `${randomUUID()}.png`, mimeType: 'image/png', position, isCover: position === 0 })));
    try {
      await harness.instance.remove('1', ids[0]!);
      expect(harness.rows.map((row) => [row.id, row.position, row.isCover])).toEqual([[ids[1], 0, true], [ids[2], 1, false]]);
    } finally { await harness.cleanup(); }
  });

  it('selects a different cover for the listing while retaining photo order', async () => {
    const ids = [photoId, '123e4567-e89b-42d3-a456-426614174001'];
    const harness = await photoHarness(ids.map((id, position) => ({
      id, listingId: '1', fileName: `${randomUUID()}.png`, mimeType: 'image/png', position, isCover: position === 0,
    })));
    try {
      const selected = await harness.instance.setCover('1', ids[1]!);
      expect(selected.map((photo) => [photo.id, photo.position, photo.isCover])).toEqual([
        [ids[0], 0, false], [ids[1], 1, true],
      ]);
      expect(harness.rows.filter((row) => row.isCover).map((row) => row.id)).toEqual([ids[1]]);
      expect(harness.photos.find).toHaveBeenCalledWith({ where: { listingId: '1' }, order: { position: 'ASC' } });
      expect(harness.queries).toHaveBeenCalledWith('UPDATE condo_photos SET is_cover = false WHERE listing_id = $1 AND is_cover', ['1']);
      expect(harness.queries).toHaveBeenCalledWith('UPDATE condo_photos SET is_cover = true WHERE listing_id = $1 AND id = $2::uuid', ['1', ids[1]]);
    } finally { await harness.cleanup(); }
  });

  it('replaces bytes while retaining the photo identity, order and cover, and preserves the old file on DB failure', async () => {
    const oldName = `${photoId}.png`;
    const row = { id: photoId, listingId: '1', fileName: oldName, mimeType: 'image/png', position: 4, isCover: true };
    const harness = await photoHarness([row]);
    try {
      const oldBytes = Buffer.from('old image');
      await writeFile(join(harness.directory, oldName), oldBytes);
      const result = await harness.instance.replace('1', photoId, await validPng());
      expect(result).toMatchObject({ id: photoId, position: 4, isCover: true });
      expect(harness.rows[0]!.id).toBe(photoId);
      expect(harness.rows[0]!.fileName).not.toBe(oldName);
      expect(await readdir(harness.directory)).toEqual([harness.rows[0]!.fileName]);
      await readFile(join(harness.directory, harness.rows[0]!.fileName));

      await writeFile(join(harness.directory, harness.rows[0]!.fileName), oldBytes);
      const stableName = harness.rows[0]!.fileName;
      harness.photos.save.mockRejectedValueOnce(new Error('database write failed'));
      await expect(harness.instance.replace('1', photoId, await validPng())).rejects.toThrow('database write failed');
      expect(await readdir(harness.directory)).toEqual([stableName]);
      expect(await readFile(join(harness.directory, stableName))).toEqual(oldBytes);
    } finally { await harness.cleanup(); }
  });

  it('removes staged and promoted files when the metadata insert fails', async () => {
    const harness = await photoHarness();
    try {
      harness.photos.save.mockRejectedValueOnce(new Error('database write failed'));
      await expect(harness.instance.add('1', await validPng())).rejects.toThrow('database write failed');
      expect(harness.rows).toHaveLength(0);
      expect(await readdir(harness.directory)).toEqual([]);
    } finally { await harness.cleanup(); }
  });

  it('leaves metadata untouched when staging fails because storage is unavailable', async () => {
    const root = await mkdtemp(join(tmpdir(), 'condo-photo-failure-'));
    const storageFile = join(root, 'not-a-directory');
    await writeFile(storageFile, 'blocking file');
    const { dataSource } = service();
    const configured = new CondoPhotoService(
      { find: vi.fn() } as never,
      { findOne: vi.fn() } as never,
      dataSource as never,
      { get: vi.fn().mockReturnValue(storageFile) } as never,
    );
    try {
      await expect(configured.add('1', await validPng())).rejects.toThrow();
      expect(dataSource.transaction).not.toHaveBeenCalled();
    } finally { await rm(root, { recursive: true, force: true }); }
  });
});
