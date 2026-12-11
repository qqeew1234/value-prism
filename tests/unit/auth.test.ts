import { describe, expect, it } from 'vitest';
import { deriveUserId } from '@/worker/lib/auth';

describe('deriveUserId (session account id)', () => {
  it('does not collide for emails sharing a long alphanumeric prefix', async () => {
    // Regression: the old scheme stripped non-alphanumerics and kept 16 chars —
    // both of these became `usr-free-alexandre1gmailc`, so either session could
    // act on the other's watchlist.
    const a = await deriveUserId('alexandre.1@gmail.com');
    const b = await deriveUserId('alexandre.2@gmail.com');
    expect(a).not.toBe(b);
  });

  it('is stable across case/whitespace variants of the same email', async () => {
    const a = await deriveUserId('Analyst@ValuePrism.App');
    const b = await deriveUserId('  analyst@valueprism.app ');
    expect(a).toBe(b);
  });

  it('produces the documented usr-<32 hex> format', async () => {
    const id = await deriveUserId('free.member@valueprism.app');
    expect(id).toMatch(/^usr-[0-9a-f]{32}$/);
  });

  it('is tier-independent so free→pro upgrades keep the same account', async () => {
    // The id derives ONLY from email (tier lives in the signed token / users
    // row), so a tier change can never fork the account or orphan its watchlist.
    const id = await deriveUserId('pro.analyst@valueprism.app');
    expect(id).toBe(await deriveUserId('pro.analyst@valueprism.app'));
    expect(id.startsWith('usr-f')).toBe(false); // not the old usr-<tier>-… shape
  });
});
