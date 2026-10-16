import type { MigrationInterface, QueryRunner } from 'typeorm';
import { seedPostTemplates } from '../condo/seeds/post-templates.seed.js';

export class CreateCondoPostTemplates1760000000002
  implements MigrationInterface
{
  name = 'CreateCondoPostTemplates1760000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS condo_post_templates (
        id BIGSERIAL CONSTRAINT pk_condo_post_templates PRIMARY KEY,
        key VARCHAR(100) NOT NULL,
        name VARCHAR(255) NOT NULL,
        locale VARCHAR(20) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_condo_post_templates_key UNIQUE (key),
        CONSTRAINT chk_condo_post_templates_key_nonblank CHECK (btrim(key) <> ''),
        CONSTRAINT chk_condo_post_templates_name_nonblank CHECK (btrim(name) <> '')
      )
    `);
    await seedPostTemplates(queryRunner);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS condo_post_templates');
  }
}
