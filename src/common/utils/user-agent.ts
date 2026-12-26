export type DeviceType = 'MOBILE' | 'DESKTOP' | 'BOT';

export const DEVICE_TYPES: readonly DeviceType[] = ['MOBILE', 'DESKTOP', 'BOT'];

const BOT_PATTERN =
  /bot|crawler|spider|crawling|slurp|facebookexternalhit|whatsapp|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|embedly|preview|curl\/|wget\/|python-requests|python-urllib|go-http-client|okhttp|axios\/|node-fetch|headlesschrome|phantomjs|lighthouse|pagespeed/i;

const MOBILE_PATTERN = /mobile|android|iphone|ipad|ipod|windows phone|blackberry|opera mini|iemobile/i;

/** Classifies a User-Agent into the T2 device enum (O1: bots are stored as BOT). */
export function detectDevice(userAgent: string | undefined): DeviceType {
  const ua = userAgent ?? '';
  if (BOT_PATTERN.test(ua)) {
    return 'BOT';
  }
  if (MOBILE_PATTERN.test(ua)) {
    return 'MOBILE';
  }
  return 'DESKTOP';
}

/** Extracts only the referrer hostname (never the full URL) or null when absent/invalid. */
export function extractReferrerHost(referer: string | undefined): string | null {
  if (!referer || referer.trim().length === 0) {
    return null;
  }
  try {
    const parsed = new URL(referer);
    const host = parsed.hostname.toLowerCase();
    return host.length > 0 ? host.slice(0, 255) : null;
  } catch {
    return null;
  }
}
