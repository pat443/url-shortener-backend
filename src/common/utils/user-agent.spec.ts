import { detectDevice, extractReferrerHost } from './user-agent';

describe('user-agent helpers (T2, O1)', () => {
  it('classifies common bots and preview fetchers as BOT', () => {
    expect(detectDevice('Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)')).toBe('BOT');
    expect(detectDevice('Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)')).toBe('BOT');
    expect(detectDevice('TelegramBot (like TwitterBot)')).toBe('BOT');
    expect(detectDevice('curl/8.5.0')).toBe('BOT');
    expect(detectDevice('WhatsApp/2.23')).toBe('BOT');
  });

  it('classifies mobile user agents as MOBILE', () => {
    expect(
      detectDevice(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('MOBILE');
    expect(detectDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile')).toBe(
      'MOBILE',
    );
  });

  it('falls back to DESKTOP for desktop and unknown user agents', () => {
    expect(
      detectDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'),
    ).toBe('DESKTOP');
    expect(detectDevice('')).toBe('DESKTOP');
    expect(detectDevice(undefined)).toBe('DESKTOP');
  });

  it('extracts only the referrer hostname', () => {
    expect(extractReferrerHost('https://www.Google.com/search?q=test')).toBe('www.google.com');
    expect(extractReferrerHost('https://github.com/org/repo')).toBe('github.com');
    expect(extractReferrerHost(undefined)).toBeNull();
    expect(extractReferrerHost('')).toBeNull();
    expect(extractReferrerHost('ni-url')).toBeNull();
  });
});
