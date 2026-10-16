import type { QueryRunner } from 'typeorm';
import { AttributeValueType } from '../types/condo.types.js';

const INITIAL_ATTRIBUTE_DEFINITIONS = [
  {
    key: 'floor',
    label: 'ชั้น',
    valueType: AttributeValueType.NUMBER,
    isFilterable: true,
  },
  {
    key: 'furnished',
    label: 'เฟอร์นิเจอร์',
    valueType: AttributeValueType.BOOLEAN,
    isFilterable: true,
  },
  {
    key: 'amenities',
    label: 'สิ่งอำนวยความสะดวก',
    valueType: AttributeValueType.STRING_ARRAY,
    isFilterable: false,
  },
  {
    key: 'view',
    label: 'วิว',
    valueType: AttributeValueType.STRING,
    isFilterable: true,
  },
] as const;

async function seedDefinitions(
  queryRunner: QueryRunner,
  tableName: 'attribute_definitions' | 'condo_attribute_definitions',
): Promise<void> {
  for (const definition of INITIAL_ATTRIBUTE_DEFINITIONS) {
    await queryRunner.query(
      `INSERT INTO ${tableName} (key, label, value_type, is_filterable)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO UPDATE SET label = EXCLUDED.label,
         value_type = EXCLUDED.value_type, is_filterable = EXCLUDED.is_filterable`,
      [
        definition.key,
        definition.label,
        definition.valueType,
        definition.isFilterable,
      ],
    );
  }
}

/** Compatibility entry point used by the immutable initial migration. */
export async function seedAttributeDefinitions(
  queryRunner: QueryRunner,
): Promise<void> {
  await seedDefinitions(queryRunner, 'attribute_definitions');
}

export async function seedCondoAttributeDefinitions(
  queryRunner: QueryRunner,
): Promise<void> {
  await seedDefinitions(queryRunner, 'condo_attribute_definitions');
}
