import { describe, expect, it } from 'vitest';
import {
  renderPostTemplate,
  validatePostTemplateContent,
} from './post-template-renderer.js';
import { INITIAL_POST_TEMPLATES } from './seeds/post-templates.seed.js';
import type { CondoListing } from './entities/condo-listing.entity.js';

function listing(overrides: Partial<CondoListing> = {}): CondoListing {
  return {
    id: '1',
    propertyCode: 'C-001',
    condoName: 'สุขุมวิท เพลส',
    price: 1_250_000,
    bedrooms: 2,
    bathrooms: 1,
    size: 42,
    ownerName: 'เจ้าของที่ไม่ควรปรากฏ',
    contactChannels: { phone: 'ไม่ควรปรากฏ' },
    status: 'published',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    details: {
      floor: 15,
      furnished: true,
      amenities: ['สระว่ายน้ำ', 'ฟิตเนส'],
      view: 'เมือง',
    },
    ...overrides,
  };
}

describe('post-template-renderer', () => {
  it('renders seeded standard and feature templates deterministically', () => {
    const source = listing();
    const standard = renderPostTemplate(INITIAL_POST_TEMPLATES[0].content, source);
    const feature = renderPostTemplate(INITIAL_POST_TEMPLATES[1].content, source);

    expect(standard).toContain('ประกาศขายคอนโด สุขุมวิท เพลส');
    expect(standard).toContain('ราคา 1,250,000 บาท');
    expect(standard).toContain('สิ่งอำนวยความสะดวก: สระว่ายน้ำ, ฟิตเนส');
    expect(feature).toContain('มีเฟอร์นิเจอร์');
    expect(feature).toContain('สิ่งอำนวยความสะดวก: สระว่ายน้ำ, ฟิตเนส');
    expect(feature).toContain('วิว: เมือง');
    expect(feature).not.toContain('อยู่ชั้น 15');
    expect(standard).not.toContain('เจ้าของที่ไม่ควรปรากฏ');
    expect(standard).not.toContain('ไม่ควรปรากฏ');
    expect(standard).not.toMatch(/{{|}}/);
  });

  it('uses at most the first three available selling points', () => {
    const content = [
      '{{#sellingPoint furnished}}F{{/sellingPoint}}',
      '{{#sellingPoint amenities}}A {{amenities}}{{/sellingPoint}}',
      '{{#sellingPoint view}}V {{view}}{{/sellingPoint}}',
      '{{#sellingPoint floor}}L {{floor}}{{/sellingPoint}}',
    ].join('\n');
    const result = renderPostTemplate(content, listing());
    expect(result).toBe('F\nA สระว่ายน้ำ, ฟิตเนส\nV เมือง');
  });

  it('omits unavailable optional facts without labels or tokens', () => {
    const source = listing({
      propertyCode: '',
      details: {},
      price: 0,
      bedrooms: 0,
      bathrooms: 0,
      size: 1,
    });
    const result = renderPostTemplate(INITIAL_POST_TEMPLATES[0].content, source);
    expect(result).toContain('ราคา 0 บาท');
    expect(result).toContain('ห้องนอน 0 ห้อง');
    expect(result).not.toContain('รหัสทรัพย์:');
    expect(result).not.toContain('ชั้น ');
    expect(result).not.toContain('มีเฟอร์นิเจอร์');
    expect(result).not.toContain('{{');
  });

  it('rejects unknown, malformed, nested, and unsupported placeholders', () => {
    for (const content of [
      'x {{ownerName}}',
      'x {{unknown}}',
      'x {{#if floor}}y',
      'x {{#if floor}}{{#if view}}y{{/if}}{{/if}}',
      'x {{#sellingPoint floor}}{{#if view}}y{{/if}}{{/sellingPoint}}',
      'x {{broken',
      'x @@@POST_TEMPLATE_FIELD:propertyCode@@@',
    ]) {
      expect(() => validatePostTemplateContent(content)).toThrow(/Invalid condo post template content/);
    }
  });

  it('requires a usable condo name and price', () => {
    expect(() => renderPostTemplate('x {{condoName}} {{price}}', listing({ condoName: '  ' }))).toThrow(
      'condoName must be a nonblank string',
    );
    expect(() => renderPostTemplate('x {{condoName}} {{price}}', listing({ price: Number.NaN }))).toThrow(
      'price must be a usable number',
    );
  });
});
