import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { AttributeValueType } from '../types/condo.types.js';

@Entity({ name: 'condo_attribute_definitions' })
@Unique('uq_condo_attribute_definitions_key', ['key'])
@Check(
  'chk_condo_attribute_definitions_value_type',
  "value_type IN ('string', 'number', 'boolean', 'string_array')",
)
export class CondoAttributeDefinition {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id!: string;

  @Column({ type: 'varchar', length: 100, name: 'key' })
  key!: string;

  @Column({ type: 'varchar', length: 255, name: 'label' })
  label!: string;

  @Column({ type: 'varchar', length: 20, name: 'value_type' })
  valueType!: AttributeValueType;

  @Column({ type: 'boolean', name: 'is_filterable', default: false })
  isFilterable!: boolean;

  @CreateDateColumn({
    type: 'timestamptz',
    name: 'created_at',
    default: () => 'now()',
  })
  createdAt!: Date;
}
