import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ListingStatus1760000000003 implements MigrationInterface {
  name = 'ListingStatus1760000000003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "ALTER TABLE condo_listings ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'draft'",
    );
    await queryRunner.query("UPDATE condo_listings SET status = 'published'");
    await queryRunner.query(
      "ALTER TABLE condo_listings ADD CONSTRAINT chk_condo_listings_status CHECK (status IN ('draft', 'published', 'archived'))",
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE condo_listings DROP CONSTRAINT IF EXISTS chk_condo_listings_status',
    );
    await queryRunner.query('ALTER TABLE condo_listings DROP COLUMN IF EXISTS status');
  }
}
