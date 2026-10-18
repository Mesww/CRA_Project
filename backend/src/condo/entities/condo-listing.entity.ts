import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { ContactChannels, CondoDetails } from '../types/condo.types.js';

@Entity({ name: 'condo_listings' })
@Unique('uq_condo_listings_property_code', ['propertyCode'])
@Check('chk_condo_listings_price_nonnegative', 'price >= 0')
@Check('chk_condo_listings_bathrooms_nonnegative', 'bathrooms >= 0')
@Check('chk_condo_listings_bedrooms_nonnegative', 'bedrooms >= 0')
@Check('chk_condo_listings_size_positive', 'size > 0')
@Check(
  'chk_condo_listings_contact_channels_object',
  "jsonb_typeof(contact_channels) = 'object'",
)
@Check('chk_condo_listings_details_object', "jsonb_typeof(details) = 'object'")
@Check(
  'chk_condo_listings_location_pair_range',
  '(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)',
)
export class CondoListing {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id!: string;

  @Column({ type: 'varchar', length: 50, name: 'property_code' })
  propertyCode!: string;

  @Column({ type: 'varchar', length: 255, name: 'condo_name' })
  condoName!: string;

  @Column({ type: 'int', name: 'price' })
  price!: number;

  @Column({ type: 'int', name: 'bathrooms', default: 1 })
  bathrooms!: number;

  @Column({ type: 'int', name: 'bedrooms', default: 1 })
  bedrooms!: number;

  @Column({ type: 'int', name: 'size' })
  size!: number;

  @Column({ type: 'varchar', length: 255, name: 'owner_name' })
  ownerName!: string;

  @Column({
    type: 'jsonb',
    name: 'contact_channels',
    default: () => "'{}'::jsonb",
  })
  contactChannels!: ContactChannels;

  @Column({ type: 'jsonb', name: 'details', default: () => "'{}'::jsonb" })
  details!: CondoDetails;

  @Column({ type: 'varchar', length: 20, default: 'draft' })
  status!: 'draft' | 'published' | 'archived';

  @Column({ type: 'double precision', nullable: true })
  latitude!: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude!: number | null;

  @Column({ type: 'varchar', length: 2048, nullable: true, name: 'google_maps_url' })
  googleMapsUrl!: string | null;

  @CreateDateColumn({
    type: 'timestamptz',
    name: 'created_at',
    default: () => 'now()',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    type: 'timestamptz',
    name: 'updated_at',
    default: () => 'now()',
  })
  updatedAt!: Date;
}
