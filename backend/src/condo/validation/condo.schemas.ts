import { z } from 'zod';
import type { CondoAttributeDefinition } from '../entities/condo-attribute-definition.entity.js';
import { AttributeValueType } from '../types/condo.types.js';

export const ContactChannelsSchema = z
  .object({
    phone: z.string().optional(),
    line: z.string().optional(),
    email: z.string().optional(),
    facebook: z.string().optional(),
  })
  .strict();

export function buildDetailsSchema(defs: CondoAttributeDefinition[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const definition of defs) {
    let schema: z.ZodType;
    switch (definition.valueType) {
      case AttributeValueType.STRING:
        schema = z.string();
        break;
      case AttributeValueType.NUMBER:
        schema = z.number();
        break;
      case AttributeValueType.BOOLEAN:
        schema = z.boolean();
        break;
      case AttributeValueType.STRING_ARRAY:
        schema = z.array(z.string());
        break;
      default:
        throw new Error(
          `Unsupported attribute value type: ${String(definition.valueType)}`,
        );
    }
    shape[definition.key] = schema.optional();
  }
  return z.object(shape).strict();
}
