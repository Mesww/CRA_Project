import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The initial migration predates explicit condo ownership in the relation
 * name. Keep that migration immutable and move its relation forward in place.
 */
export class RenameCondoAttributeDefinitions1760000000001
  implements MigrationInterface
{
  name = 'RenameCondoAttributeDefinitions1760000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE attribute_definitions RENAME TO condo_attribute_definitions',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT pk_attribute_definitions TO pk_condo_attribute_definitions',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT uq_attribute_definitions_key TO uq_condo_attribute_definitions_key',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT chk_attribute_definitions_value_type TO chk_condo_attribute_definitions_value_type',
    );
    await queryRunner.query(
      'ALTER SEQUENCE attribute_definitions_id_seq RENAME TO condo_attribute_definitions_id_seq',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER SEQUENCE condo_attribute_definitions_id_seq RENAME TO attribute_definitions_id_seq',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT chk_condo_attribute_definitions_value_type TO chk_attribute_definitions_value_type',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT uq_condo_attribute_definitions_key TO uq_attribute_definitions_key',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT pk_condo_attribute_definitions TO pk_attribute_definitions',
    );
    await queryRunner.query(
      'ALTER TABLE condo_attribute_definitions RENAME TO attribute_definitions',
    );
  }
}
