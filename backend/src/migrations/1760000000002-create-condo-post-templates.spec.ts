import type { QueryRunner } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { CreateCondoPostTemplates1760000000002 } from './1760000000002-create-condo-post-templates.js';

describe('CreateCondoPostTemplates1760000000002', () => {
  it('creates the table and idempotently seeds the two supported templates', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new CreateCondoPostTemplates1760000000002().up({ query } as never as QueryRunner);

    expect(query).toHaveBeenCalledTimes(3);
    expect(query.mock.calls[0][0]).toContain(
      'CREATE TABLE IF NOT EXISTS condo_post_templates',
    );
    expect(query.mock.calls.slice(1).map(([sql]) => sql)).toEqual([
      expect.stringContaining('ON CONFLICT (key) DO UPDATE'),
      expect.stringContaining('ON CONFLICT (key) DO UPDATE'),
    ]);
    expect(query.mock.calls.slice(1).map(([, params]) => params?.[0])).toEqual([
      'standard-listing',
      'feature-highlight',
    ]);
  });

  it('drops only the post-template table on rollback', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new CreateCondoPostTemplates1760000000002().down({ query } as never as QueryRunner);
    expect(query).toHaveBeenCalledWith('DROP TABLE IF EXISTS condo_post_templates');
  });
});
