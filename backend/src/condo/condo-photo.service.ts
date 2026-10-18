import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { DataSource, Repository } from 'typeorm';
import { CondoListing } from './entities/condo-listing.entity.js';
import { CondoPhoto } from './entities/condo-photo.entity.js';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PHOTOS = 12;
const PHOTO_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PHOTO_FILE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i;
const MIME_BY_FORMAT = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
type PhotoMime = (typeof MIME_BY_FORMAT)[keyof typeof MIME_BY_FORMAT];
export interface CondoPhotoView { id: string; url: string; position: number; isCover: boolean }
export interface UploadedImage { buffer: Buffer; size: number; mimetype: string }

@Injectable()
export class CondoPhotoService {
  private readonly directory: string;

  constructor(
    @InjectRepository(CondoPhoto) private readonly photos: Repository<CondoPhoto>,
    @InjectRepository(CondoListing) private readonly listings: Repository<CondoListing>,
    @InjectDataSource() private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    this.directory = resolve(config.get<string>('PHOTO_STORAGE_DIR') ?? '/var/lib/condo-photos');
  }

  async hydrate<T extends { id: string }>(listings: T[]): Promise<Array<T & { photos: CondoPhotoView[] }>> {
    if (listings.length === 0) return [];
    const rows = await this.photos.find({ where: listings.map((item) => ({ listingId: item.id })), order: { listingId: 'ASC', position: 'ASC' } });
    const grouped = new Map<string, CondoPhotoView[]>();
    for (const photo of rows) {
      const list = grouped.get(photo.listingId) ?? [];
      list.push(this.view(photo));
      grouped.set(photo.listingId, list);
    }
    return listings.map((item) => ({ ...item, photos: grouped.get(item.id) ?? [] }));
  }

  async hydrateOne<T extends { id: string }>(listing: T): Promise<T & { photos: CondoPhotoView[] }> {
    return (await this.hydrate([listing]))[0]!;
  }

  async add(listingId: string, file: UploadedImage): Promise<CondoPhotoView> {
    this.assertListingId(listingId);
    const image = await this.decode(file);
    const staged = await this.stage(image.bytes);
    let finalName: string | undefined;
    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        const listing = await manager.getRepository(CondoListing).findOne({ where: { id: listingId }, lock: { mode: 'pessimistic_write' } });
        if (!listing) throw new NotFoundException('Condo listing was not found');
        const repository = manager.getRepository(CondoPhoto);
        const rows = await repository.find({ where: { listingId }, order: { position: 'ASC' } });
        if (rows.length >= MAX_PHOTOS) throw new ConflictException('A listing can have at most 12 photos');
        finalName = `${randomUUID()}.${image.extension}`;
        await rename(staged, join(this.directory, finalName));
        const photo = repository.create({ listingId, fileName: finalName, mimeType: image.mimeType, position: rows.length, isCover: rows.length === 0 });
        return repository.save(photo);
      });
      return this.view(saved);
    } catch (error) {
      await this.cleanup(staged);
      if (finalName) await this.cleanup(join(this.directory, finalName));
      throw error;
    }
  }

  async replace(listingId: string, photoId: string, file: UploadedImage): Promise<CondoPhotoView> {
    this.assertListingId(listingId);
    this.assertPhotoId(photoId);
    const image = await this.decode(file);
    const staged = await this.stage(image.bytes);
    let finalName: string | undefined;
    let oldName: string | undefined;
    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        await this.lockListing(manager, listingId);
        const repository = manager.getRepository(CondoPhoto);
        const photo = await repository.findOneBy({ id: photoId, listingId });
        if (!photo) throw new NotFoundException('Condo photo was not found');
        oldName = photo.fileName;
        finalName = `${randomUUID()}.${image.extension}`;
        await rename(staged, join(this.directory, finalName));
        photo.fileName = finalName;
        photo.mimeType = image.mimeType;
        return repository.save(photo);
      });
      if (oldName) await this.cleanup(join(this.directory, oldName));
      return this.view(saved);
    } catch (error) {
      await this.cleanup(staged);
      if (finalName) await this.cleanup(join(this.directory, finalName));
      throw error;
    }
  }

  async reorder(listingId: string, ids: unknown): Promise<CondoPhotoView[]> {
    this.assertListingId(listingId);
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string') || new Set(ids).size !== ids.length) throw new BadRequestException('photoIds must be a unique array of photo ids');
    return this.dataSource.transaction(async (manager) => {
      await this.lockListing(manager, listingId);
      const repository = manager.getRepository(CondoPhoto);
      const rows = await repository.find({ where: { listingId }, order: { position: 'ASC' } });
      if (ids.length !== rows.length || rows.some((row) => !ids.includes(row.id))) throw new BadRequestException('photoIds must contain every listing photo exactly once');
      await manager.query('SET CONSTRAINTS uq_condo_photos_listing_position DEFERRED');
      const order = new Map(ids.map((id, index) => [id as string, index]));
      for (const row of rows) row.position = order.get(row.id)!;
      return (await repository.save(rows)).sort((a, b) => a.position - b.position).map((item) => this.view(item));
    });
  }

  async setCover(listingId: string, photoId: string): Promise<CondoPhotoView[]> {
    this.assertListingId(listingId);
    this.assertPhotoId(photoId);
    return this.dataSource.transaction(async (manager) => {
      await this.lockListing(manager, listingId);
      const repository = manager.getRepository(CondoPhoto);
      const rows = await repository.find({ where: { listingId }, order: { position: 'ASC' } });
      if (!rows.some((row) => row.id === photoId)) throw new NotFoundException('Condo photo was not found');
      // Updating all flags together preserves the partial unique cover index.
      await manager.query('UPDATE condo_photos SET is_cover = false WHERE listing_id = $1 AND is_cover', [listingId]);
      await manager.query('UPDATE condo_photos SET is_cover = true WHERE listing_id = $1 AND id = $2::uuid', [listingId, photoId]);
      for (const row of rows) row.isCover = row.id === photoId;
      return rows.map((row) => this.view(row));
    });
  }

  async remove(listingId: string, photoId: string): Promise<void> {
    this.assertListingId(listingId);
    this.assertPhotoId(photoId);
    let fileName: string | undefined;
    await this.dataSource.transaction(async (manager) => {
      await this.lockListing(manager, listingId);
      const repository = manager.getRepository(CondoPhoto);
      const rows = await repository.find({ where: { listingId }, order: { position: 'ASC' } });
      const index = rows.findIndex((row) => row.id === photoId);
      if (index < 0) throw new NotFoundException('Condo photo was not found');
      const [removed] = rows.splice(index, 1);
      fileName = removed!.fileName;
      for (const [position, row] of rows.entries()) row.position = position;
      const coverRemoved = removed!.isCover;
      if (coverRemoved && rows.length) rows[0]!.isCover = true;
      await repository.delete(photoId);
      if (rows.length) {
        await manager.query('SET CONSTRAINTS uq_condo_photos_listing_position DEFERRED');
        await repository.save(rows);
      }
    });
    if (fileName) await this.cleanup(join(this.directory, fileName));
  }

  async read(listingId: string, photoId: string, staff: boolean): Promise<{ bytes: Buffer; mimeType: PhotoMime }> {
    this.assertListingId(listingId);
    this.assertPhotoId(photoId);
    const listing = await this.listings.findOne({ where: staff ? { id: listingId } : { id: listingId, status: 'published' } });
    if (!listing) throw new NotFoundException();
    const photo = await this.photos.findOneBy({ id: photoId, listingId });
    if (!photo) throw new NotFoundException();
    if (!PHOTO_FILE_PATTERN.test(photo.fileName)) throw new NotFoundException();
    if (!Object.values(MIME_BY_FORMAT).includes(photo.mimeType as PhotoMime)) throw new NotFoundException();
    try { return { bytes: await readFile(join(this.directory, photo.fileName)), mimeType: photo.mimeType as PhotoMime }; }
    catch { throw new NotFoundException(); }
  }

  private async lockListing(manager: import('typeorm').EntityManager, listingId: string): Promise<void> {
    const listing = await manager.getRepository(CondoListing).findOne({ where: { id: listingId }, lock: { mode: 'pessimistic_write' } });
    if (!listing) throw new NotFoundException('Condo listing was not found');
  }

  private view(photo: CondoPhoto): CondoPhotoView {
    return { id: photo.id, url: `/api/condo/${photo.listingId}/photos/${photo.id}/file`, position: photo.position, isCover: photo.isCover };
  }

  private assertListingId(id: string): void {
    if (!/^[1-9][0-9]*$/.test(id)) throw new NotFoundException('Condo listing was not found');
  }

  private assertPhotoId(id: string): void {
    if (!PHOTO_ID_PATTERN.test(id)) throw new NotFoundException('Condo photo was not found');
  }

  private async decode(file: UploadedImage): Promise<{ bytes: Buffer; mimeType: PhotoMime; extension: string }> {
    if (!file || !Buffer.isBuffer(file.buffer) || file.size > MAX_BYTES || file.buffer.length > MAX_BYTES) throw new BadRequestException('Photo must be 10 MB or smaller');
    if (typeof file.mimetype !== 'string') throw new BadRequestException('Photo must be a valid JPEG, PNG, or WebP image');
    try {
      const bytes = file.buffer;
      const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      const png = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const webp = bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
      if (!jpeg && !png && !webp) throw new Error('Unsupported signature');
      const image = sharp(file.buffer, { animated: true, limitInputPixels: 40_000_000 });
      const meta = await image.metadata();
      if (!meta.format || !(meta.format in MIME_BY_FORMAT) || (meta.pages ?? 1) !== 1 || (meta.pageHeight && meta.height && meta.pageHeight < meta.height)) throw new Error('Unsupported image');
      const format = meta.format as keyof typeof MIME_BY_FORMAT;
      if (file.mimetype !== MIME_BY_FORMAT[format]) throw new Error('Declared MIME does not match image contents');
      const cleanedBytes = await image.rotate().toFormat(format, { quality: 88 }).toBuffer();
      return { bytes: cleanedBytes, mimeType: MIME_BY_FORMAT[format], extension: format === 'jpeg' ? 'jpg' : format };
    } catch { throw new BadRequestException('Photo must be a valid non-animated JPEG, PNG, or WebP image'); }
  }

  private async stage(bytes: Buffer): Promise<string> {
    await mkdir(this.directory, { recursive: true, mode: 0o750 });
    const path = join(this.directory, `.${randomUUID()}.tmp`);
    await writeFile(path, bytes, { flag: 'wx', mode: 0o640 });
    return path;
  }

  private async cleanup(path: string): Promise<void> { try { await unlink(path); } catch { /* already removed or absent */ } }
}
