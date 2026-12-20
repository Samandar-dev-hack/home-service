import { describe, expect, it } from 'vitest';
import { supportContacts } from './contacts';

describe('support contacts', () => {
  it('reads the phone and the Telegram username from the build settings', () => {
    expect(
      supportContacts({ VITE_SUPPORT_PHONE: '+998901234567', VITE_SUPPORT_TELEGRAM: 'homeservice_uz' }),
    ).toEqual({ phone: '+998901234567', telegram: 'homeservice_uz' });
  });

  it('treats a missing or empty value as no contact', () => {
    expect(supportContacts({})).toEqual({ phone: null, telegram: null });
    expect(supportContacts({ VITE_SUPPORT_PHONE: ' ', VITE_SUPPORT_TELEGRAM: '' })).toEqual({
      phone: null,
      telegram: null,
    });
  });

  it('tidies spaces in the phone and a leading at sign in the username', () => {
    expect(
      supportContacts({ VITE_SUPPORT_PHONE: '+998 90 123 45 67', VITE_SUPPORT_TELEGRAM: '@homeservice_uz' }),
    ).toEqual({ phone: '+998901234567', telegram: 'homeservice_uz' });
  });

  it('drops values that would make a broken or foreign link', () => {
    expect(
      supportContacts({
        VITE_SUPPORT_PHONE: 'call me',
        VITE_SUPPORT_TELEGRAM: 'https://evil.example/x',
      }),
    ).toEqual({ phone: null, telegram: null });
  });
});
