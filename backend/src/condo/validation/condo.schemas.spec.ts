import { AttributeValueType } from '../types/condo.types.js';
import { buildDetailsSchema, ContactChannelsSchema } from './condo.schemas.js';

const definition = (key: string, valueType: AttributeValueType) =>
  ({ key, valueType }) as never;

describe('buildDetailsSchema', () => {
  const schema = buildDetailsSchema([
    definition('floor', AttributeValueType.NUMBER),
    definition('furnished', AttributeValueType.BOOLEAN),
    definition('amenities', AttributeValueType.STRING_ARRAY),
  ]);

  it('accepts valid dynamic details', () => {
    expect(
      schema.parse({ floor: 12, furnished: true, amenities: ['pool'] }),
    ).toEqual({
      floor: 12,
      furnished: true,
      amenities: ['pool'],
    });
  });

  it('rejects wrong types', () => {
    expect(() => schema.parse({ floor: '12' })).toThrow();
  });

  it('rejects unknown keys', () => {
    expect(() => schema.parse({ unknown: true })).toThrow();
  });

  it('accepts an empty object', () => {
    expect(schema.parse({})).toEqual({});
  });
});

describe('ContactChannelsSchema', () => {
  it('accepts known optional channels', () => {
    expect(
      ContactChannelsSchema.parse({ phone: '123', email: 'a@example.com' }),
    ).toEqual({
      phone: '123',
      email: 'a@example.com',
    });
  });

  it('rejects unknown channels and wrong types', () => {
    expect(() => ContactChannelsSchema.parse({ telegram: 'x' })).toThrow();
    expect(() => ContactChannelsSchema.parse({ phone: 123 })).toThrow();
  });
});
