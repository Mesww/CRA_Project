import type { MigrationInterface, QueryRunner } from 'typeorm';
import { seedAttributeDefinitions } from '../condo/seeds/attribute-definitions.seed.js';

export class CreateCondoTables1760000000000 implements MigrationInterface {
  name = 'CreateCondoTables1760000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE attribute_definitions (
        id BIGSERIAL CONSTRAINT pk_attribute_definitions PRIMARY KEY,
        key VARCHAR(100) NOT NULL,
        label VARCHAR(255) NOT NULL,
        value_type VARCHAR(20) NOT NULL,
        is_filterable BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_attribute_definitions_key UNIQUE (key),
        CONSTRAINT chk_attribute_definitions_value_type CHECK (value_type IN ('string', 'number', 'boolean', 'string_array'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE condo_listings (
        id BIGSERIAL CONSTRAINT pk_condo_listings PRIMARY KEY,
        property_code VARCHAR(50) NOT NULL,
        condo_name VARCHAR(255) NOT NULL,
        price INTEGER NOT NULL,
        bathrooms INTEGER NOT NULL DEFAULT 1,
        bedrooms INTEGER NOT NULL DEFAULT 1,
        size INTEGER NOT NULL,
        owner_name VARCHAR(255) NOT NULL,
        contact_channels JSONB NOT NULL DEFAULT '{}'::jsonb,
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_condo_listings_property_code UNIQUE (property_code),
        CONSTRAINT chk_condo_listings_price_nonnegative CHECK (price >= 0),
        CONSTRAINT chk_condo_listings_bathrooms_nonnegative CHECK (bathrooms >= 0),
        CONSTRAINT chk_condo_listings_bedrooms_nonnegative CHECK (bedrooms >= 0),
        CONSTRAINT chk_condo_listings_size_positive CHECK (size > 0),
        CONSTRAINT chk_condo_listings_contact_channels_object CHECK (jsonb_typeof(contact_channels) = 'object'),
        CONSTRAINT chk_condo_listings_details_object CHECK (jsonb_typeof(details) = 'object')
      )
    `);
    await queryRunner.query(
      'CREATE INDEX idx_condo_listings_contact_channels_gin ON condo_listings USING GIN (contact_channels)',
    );
    await queryRunner.query(
      'CREATE INDEX idx_condo_listings_details_gin ON condo_listings USING GIN (details)',
    );
    await seedAttributeDefinitions(queryRunner);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_condo_listings_details_gin',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_condo_listings_contact_channels_gin',
    );
    await queryRunner.query('DROP TABLE IF EXISTS condo_listings');
    await queryRunner.query('DROP TABLE IF EXISTS attribute_definitions');
  }
}
