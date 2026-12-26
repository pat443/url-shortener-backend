import { createHmac } from 'node:crypto';

/** Daily salt derived from HMAC_SECRET and the UTC date (ADR-005, R6). */
export function computeDailySalt(secret: string, date: Date): string {
  const day = date.toISOString().slice(0, 10);
  return createHmac('sha256', secret).update(`salt:${day}`).digest('hex');
}

/**
 * R6: visitorHash = HMAC-SHA256(dailySalt, IP + "|" + userAgent).
 * Raw IP addresses are never stored.
 */
export function computeVisitorHash(secret: string, ip: string, userAgent: string, date: Date): string {
  const dailySalt = computeDailySalt(secret, date);
  return createHmac('sha256', dailySalt).update(`${ip}|${userAgent}`).digest('hex');
}
