import {
  generateBase62Code,
  getCustomCodeError,
  getTargetUrlError,
  isReservedCode,
  RESERVED_CODES,
} from './link-rules';

describe('link-rules (R1, R2, K3)', () => {
  describe('R2 target URL validation', () => {
    const ownHosts = ['localhost', 'url-shortener.example.com'];

    it('accepts http and https URLs', () => {
      expect(getTargetUrlError('https://example.com/clanek', ownHosts)).toBeNull();
      expect(getTargetUrlError('http://example.org/pot?x=1', ownHosts)).toBeNull();
    });

    it('rejects javascript: and data: schemes (K3)', () => {
      expect(getTargetUrlError('javascript:alert(1)', ownHosts)).not.toBeNull();
      expect(getTargetUrlError('JavaScript:alert(1)', ownHosts)).not.toBeNull();
      expect(getTargetUrlError('data:text/html,<script>alert(1)</script>', ownHosts)).not.toBeNull();
      expect(getTargetUrlError('file:///etc/passwd', ownHosts)).not.toBeNull();
    });

    it('rejects malformed URLs', () => {
      expect(getTargetUrlError('ni-url', ownHosts)).not.toBeNull();
      expect(getTargetUrlError('', ownHosts)).not.toBeNull();
    });

    it('rejects redirect loops to own hostnames and subdomains', () => {
      expect(getTargetUrlError('https://url-shortener.example.com/r/abc', ownHosts)).not.toBeNull();
      expect(getTargetUrlError('https://app.url-shortener.example.com/x', ownHosts)).not.toBeNull();
      expect(getTargetUrlError('http://localhost:3000/r/abc', ownHosts)).not.toBeNull();
    });

    it('rejects targets longer than 2048 characters', () => {
      const longUrl = `https://example.com/${'a'.repeat(2050)}`;
      expect(getTargetUrlError(longUrl, ownHosts)).not.toBeNull();
    });
  });

  describe('R1 short code rules', () => {
    it('accepts custom codes with 4-20 base62/hyphen characters', () => {
      expect(getCustomCodeError('moja-koda')).toBeNull();
      expect(getCustomCodeError('Ab12')).toBeNull();
      expect(getCustomCodeError('a'.repeat(20))).toBeNull();
    });

    it('rejects custom codes that are too short, too long or contain invalid characters', () => {
      expect(getCustomCodeError('abc')).not.toBeNull();
      expect(getCustomCodeError('a'.repeat(21))).not.toBeNull();
      expect(getCustomCodeError('koda_z_podcrtajem')).not.toBeNull();
      expect(getCustomCodeError('koda s presledkom')).not.toBeNull();
      expect(getCustomCodeError('koda/č')).not.toBeNull();
    });

    it('rejects reserved words case-insensitively', () => {
      expect(isReservedCode('ADMIN')).toBe(true);
      expect(isReservedCode('Docs')).toBe(true);
      expect(getCustomCodeError('Admin')).not.toBeNull();
      expect(getCustomCodeError('health')).not.toBeNull();
      expect(RESERVED_CODES.has('r')).toBe(true);
    });

    it('generates 7-character base62 codes', () => {
      for (let index = 0; index < 50; index += 1) {
        expect(generateBase62Code()).toMatch(/^[A-Za-z0-9]{7}$/);
      }
    });

    it('maps random indexes through the base62 alphabet', () => {
      const zeroPicker = (): number => 0;
      const lastPicker = (max: number): number => max - 1;
      expect(generateBase62Code(7, zeroPicker)).toBe('AAAAAAA');
      expect(generateBase62Code(7, lastPicker)).toBe('9999999');
    });
  });
});
