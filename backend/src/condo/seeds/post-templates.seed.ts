import type { QueryRunner } from 'typeorm';
import { validatePostTemplateContent } from '../post-template-renderer.js';

export interface SeedPostTemplate {
  key: string;
  name: string;
  locale: 'th';
  content: string;
}

export const INITIAL_POST_TEMPLATES: readonly SeedPostTemplate[] = [
  {
    key: 'standard-listing',
    name: 'ประกาศขายคอนโดมาตรฐาน',
    locale: 'th',
    content: `ประกาศขายคอนโด {{condoName}}
{{#if propertyCode}}รหัสทรัพย์: {{propertyCode}}{{/if}}
ราคา {{price}} บาท
{{#if bedrooms}}ห้องนอน {{bedrooms}} ห้อง{{/if}}
{{#if bathrooms}}ห้องน้ำ {{bathrooms}} ห้อง{{/if}}
{{#if size}}พื้นที่ {{size}} ตร.ม.{{/if}}
{{#if floor}}ชั้น {{floor}}{{/if}}
{{#if furnished}}มีเฟอร์นิเจอร์{{/if}}
{{#if amenities}}สิ่งอำนวยความสะดวก: {{amenities}}{{/if}}
{{#if view}}วิว: {{view}}{{/if}}

สอบถามรายละเอียดเพิ่มเติมกับบริษัทได้ทันที
#คอนโด #ขายคอนโด #อสังหาริมทรัพย์`,
  },
  {
    key: 'feature-highlight',
    name: 'ประกาศขายคอนโดเน้นจุดเด่น',
    locale: 'th',
    content: `คอนโด {{condoName}} พร้อมจุดเด่นที่น่าสนใจ
{{#sellingPoint furnished}}มีเฟอร์นิเจอร์{{/sellingPoint}}
{{#sellingPoint amenities}}สิ่งอำนวยความสะดวก: {{amenities}}{{/sellingPoint}}
{{#sellingPoint view}}วิว: {{view}}{{/sellingPoint}}
{{#sellingPoint floor}}อยู่ชั้น {{floor}}{{/sellingPoint}}
ราคา {{price}} บาท

สอบถามรายละเอียดเพิ่มเติมกับบริษัทได้ทันที
#คอนโด #ขายคอนโด #อสังหาริมทรัพย์`,
  },
] as const;

for (const template of INITIAL_POST_TEMPLATES) {
  validatePostTemplateContent(template.content);
}

export async function seedPostTemplates(queryRunner: QueryRunner): Promise<void> {
  for (const template of INITIAL_POST_TEMPLATES) {
    await queryRunner.query(
      `INSERT INTO condo_post_templates (key, name, locale, content)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name,
         locale = EXCLUDED.locale, content = EXCLUDED.content,
         updated_at = now()`,
      [template.key, template.name, template.locale, template.content],
    );
  }
}
