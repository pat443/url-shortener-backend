import { randomInt as cryptoRandomInt } from 'node:crypto';

export const BASE62_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export const CUSTOM_CODE_REGEX = /^[A-Za-z0-9-]{4,20}$/;
export const GENERATED_CODE_LENGTH = 7;
export const MAX_TARGET_URL_LENGTH = 2048;

/** R1: reserved route words and common names are never allowed as custom short codes. */
export const RESERVED_CODES: ReadonlySet<string> = new Set([
  'admin',
  'admins',
  'api',
  'assets',
  'auth',
  'about',
  'cdn',
  'create',
  'delete',
  'docs',
  'edit',
  'error',
  'errors',
  'favicon',
  'favicon.ico',
  'ftp',
  'graphql',
  'health',
  'help',
  'internal',
  'jobs',
  'link',
  'links',
  'login',
  'logout',
  'mail',
  'me',
  'metrics',
  'new',
  'privacy',
  'private',
  'public',
  'r',
  'register',
  'report',
  'reports',
  'robots.txt',
  'sitemap',
  'sitemap.xml',
  'signin',
  'signup',
  'static',
  'stats',
  'status',
  'support',
  'swagger',
  'system',
  'terms',
  'u',
  'unlock',
  'user',
  'users',
  'webhook',
  'webhooks',
  'www',
]);

export function isReservedCode(code: string): boolean {
  return RESERVED_CODES.has(code.toLowerCase());
}

/** Returns an error message when the custom code violates R1, otherwise null. */
export function getCustomCodeError(code: string): string | null {
  if (!CUSTOM_CODE_REGEX.test(code)) {
    return 'Lastna koda mora imeti 4–20 znakov (dovoljene so črke A–Z, a–z, števke 0–9 in vezaj).';
  }
  if (isReservedCode(code)) {
    return 'Ta koda je rezervirana. Izberite drugo kodo.';
  }
  return null;
}

export function generateBase62Code(length: number = GENERATED_CODE_LENGTH, randomInt?: (max: number) => number): string {
  const pick = randomInt ?? defaultRandomInt;
  let code = '';
  for (let index = 0; index < length; index += 1) {
    code += BASE62_ALPHABET[pick(BASE62_ALPHABET.length)];
  }
  return code;
}

function defaultRandomInt(max: number): number {
  // crypto.randomInt is cryptographically secure and unbiased.
  return cryptoRandomInt(0, max);
}

/**
 * R2: only http/https targets, never links back to our own hostnames (loop protection).
 * Returns an error message or null when the target URL is allowed.
 */
export function getTargetUrlError(rawValue: string, ownHostnames: string[]): string | null {
  const value = rawValue.trim();
  if (value.length === 0) {
    return 'Ciljni URL je obvezen.';
  }
  if (value.length > MAX_TARGET_URL_LENGTH) {
    return `Ciljni URL je lahko dolg največ ${MAX_TARGET_URL_LENGTH} znakov.`;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return 'Ciljni URL ni veljaven URL.';
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'Dovoljeni sta samo shemi http in https.';
  }
  if (!parsed.hostname) {
    return 'Ciljni URL mora vsebovati veljavno domene.';
  }

  const host = parsed.hostname.toLowerCase();
  for (const ownHost of ownHostnames) {
    const normalized = ownHost.toLowerCase();
    if (host === normalized || host.endsWith(`.${normalized}`)) {
      return 'Ciljni URL ne sme kazati na lastno domeno (preprečitev zanke).';
    }
  }

  return null;
}

export function normalizeOwnHostnames(hosts: string[]): string[] {
  return [...new Set(hosts.map((host) => host.trim().toLowerCase()).filter((host) => host.length > 0))];
}
