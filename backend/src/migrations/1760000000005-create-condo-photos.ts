import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCondoPhotos1760000000005 implements MigrationInterface {
  name = 'CreateCondoPhotos1760000000005';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE condo_photos (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      listing_id BIGINT NOT NULL REFERENCES condo_listings(id) ON DELETE CASCADE,
      file_name VARCHAR(255) NOT NULL UNIQUE,
      mime_type VARCHAR(20) NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
      position SMALLINT NOT NULL CHECK (position >= 0 AND position < 12),
      is_cover BOOLEAN NOT NULL DEFAULT false,
      CONSTRAINT uq_condo_photos_listing_position UNIQUE (listing_id, position) DEFERRABLE INITIALLY IMMEDIATE
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX uq_condo_photos_single_cover ON condo_photos(listing_id) WHERE is_cover`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS condo_photos');
  }
}
