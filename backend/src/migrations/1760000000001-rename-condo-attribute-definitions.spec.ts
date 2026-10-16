import type { QueryRunner } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { RenameCondoAttributeDefinitions1760000000001 } from './1760000000001-rename-condo-attribute-definitions.js';

function createQueryRunner() {
  const query = vi.fn().mockResolvedValue(undefined);
  return {
    queryRunner: { query } as unknown as QueryRunner,
    query,
  };
}

describe('RenameCondoAttributeDefinitions1760000000001', () => {
  const migration = new RenameCondoAttributeDefinitions1760000000001();

  it('renames the legacy table, constraints, and owned sequence forward', async () => {
    const { queryRunner, query } = createQueryRunner();

    await migration.up(queryRunner);

    expect(query).toHaveBeenNthCalledWith(
      1,
      'ALTER TABLE attribute_definitions RENAME TO condo_attribute_definitions',
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT pk_attribute_definitions TO pk_condo_attribute_definitions',
    );
    expect(query).toHaveBeenNthCalledWith(
      3,
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT uq_attribute_definitions_key TO uq_condo_attribute_definitions_key',
    );
    expect(query).toHaveBeenNthCalledWith(
      4,
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT chk_attribute_definitions_value_type TO chk_condo_attribute_definitions_value_type',
    );
    expect(query).toHaveBeenNthCalledWith(
      5,
      'ALTER SEQUENCE attribute_definitions_id_seq RENAME TO condo_attribute_definitions_id_seq',
    );
  });

  it('restores the legacy names in reverse order', async () => {
    const { queryRunner, query } = createQueryRunner();

    await migration.down(queryRunner);

    expect(query).toHaveBeenNthCalledWith(
      1,
      'ALTER SEQUENCE condo_attribute_definitions_id_seq RENAME TO attribute_definitions_id_seq',
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT chk_condo_attribute_definitions_value_type TO chk_attribute_definitions_value_type',
    );
    expect(query).toHaveBeenNthCalledWith(
      3,
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT uq_condo_attribute_definitions_key TO uq_attribute_definitions_key',
    );
    expect(query).toHaveBeenNthCalledWith(
      4,
      'ALTER TABLE condo_attribute_definitions RENAME CONSTRAINT pk_condo_attribute_definitions TO pk_attribute_definitions',
    );
    expect(query).toHaveBeenNthCalledWith(
      5,
      'ALTER TABLE condo_attribute_definitions RENAME TO attribute_definitions',
    );
  });
});
