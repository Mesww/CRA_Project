import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCondoLocation1760000000006 implements MigrationInterface {
  name = 'AddCondoLocation1760000000006';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE condo_listings
      ADD COLUMN latitude DOUBLE PRECISION NULL,
      ADD COLUMN longitude DOUBLE PRECISION NULL,
      ADD COLUMN google_maps_url VARCHAR(2048) NULL,
      ADD CONSTRAINT chk_condo_listings_location_pair_range CHECK (
        (latitude IS NULL AND longitude IS NULL) OR
        (latitude IS NOT NULL AND longitude IS NOT NULL AND
          latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
      )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE condo_listings
      DROP CONSTRAINT chk_condo_listings_location_pair_range,
      DROP COLUMN google_maps_url,
      DROP COLUMN longitude,
      DROP COLUMN latitude`);
  }
}
