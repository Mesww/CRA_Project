import { describe, expect, it, vi } from 'vitest';
import type { QueryRunner } from 'typeorm';
import { ListingStatus1760000000003 } from './1760000000003-listing-status.js';

describe('ListingStatus1760000000003', () => {
  it('adds draft as the default and migrates existing listings to published', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new ListingStatus1760000000003().up({ query } as unknown as QueryRunner);
    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      "ALTER TABLE condo_listings ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'draft'",
      "UPDATE condo_listings SET status = 'published'",
      "ALTER TABLE condo_listings ADD CONSTRAINT chk_condo_listings_status CHECK (status IN ('draft', 'published', 'archived'))",
    ]);
  });

  it('removes only the status column on rollback', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new ListingStatus1760000000003().down({ query } as unknown as QueryRunner);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1][0]).toBe('ALTER TABLE condo_listings DROP COLUMN IF EXISTS status');
  });
});
