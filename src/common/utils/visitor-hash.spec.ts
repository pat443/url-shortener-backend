import { computeDailySalt, computeVisitorHash } from './visitor-hash';

describe('visitor-hash (R6, ADR-005)', () => {
  const secret = 'test-secret-value';
  const ip = '203.0.113.10';
  const ua = 'Mozilla/5.0 TestBrowser';
  const dayOne = new Date('2026-12-26T10:00:00.000Z');
  const dayOneLater = new Date('2026-12-26T23:59:59.000Z');
  const dayTwo = new Date('2026-12-27T00:00:01.000Z');

  it('is deterministic for the same IP, user agent and UTC day', () => {
    expect(computeVisitorHash(secret, ip, ua, dayOne)).toBe(computeVisitorHash(secret, ip, ua, dayOneLater));
  });

  it('rotates when the UTC day changes', () => {
    expect(computeVisitorHash(secret, ip, ua, dayOne)).not.toBe(computeVisitorHash(secret, ip, ua, dayTwo));
  });

  it('differentiates visitors by IP and user agent', () => {
    expect(computeVisitorHash(secret, ip, ua, dayOne)).not.toBe(
      computeVisitorHash(secret, '203.0.113.11', ua, dayOne),
    );
    expect(computeVisitorHash(secret, ip, ua, dayOne)).not.toBe(
      computeVisitorHash(secret, ip, 'Drug UA', dayOne),
    );
  });

  it('never embeds the raw IP address in the hash or salt', () => {
    const salt = computeDailySalt(secret, dayOne);
    const hash = computeVisitorHash(secret, ip, ua, dayOne);
    expect(salt).not.toContain(ip);
    expect(hash).not.toContain(ip);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
