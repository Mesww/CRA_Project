export type ContactChannel = 'phone' | 'line' | 'email' | 'facebook';

export interface ContactChannels extends Partial<
  Record<ContactChannel, string>
> {}

export interface CondoDetails extends Record<string, unknown> {}

export enum AttributeValueType {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  STRING_ARRAY = 'string_array',
}
