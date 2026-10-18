import { Check, Column, Entity, Index, ManyToOne, PrimaryGeneratedColumn, JoinColumn, Unique } from 'typeorm';
import { CondoListing } from './condo-listing.entity.js';

@Entity({ name: 'condo_photos' })
@Unique('uq_condo_photos_listing_position', ['listingId', 'position'])
@Index('idx_condo_photos_listing_position', ['listingId', 'position'])
@Check('chk_condo_photos_position', 'position >= 0 AND position < 12')
export class CondoPhoto {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'bigint', name: 'listing_id' })
  listingId!: string;

  @ManyToOne(() => CondoListing, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'listing_id' })
  listing!: CondoListing;

  @Column({ type: 'varchar', length: 255, name: 'file_name' })
  fileName!: string;

  @Column({ type: 'varchar', length: 20, name: 'mime_type' })
  mimeType!: 'image/jpeg' | 'image/png' | 'image/webp';

  @Column({ type: 'smallint' })
  position!: number;

  @Column({ type: 'boolean', name: 'is_cover', default: false })
  isCover!: boolean;
}
