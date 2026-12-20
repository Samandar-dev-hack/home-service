import { describe, expect, it } from 'vitest';
import { supportContacts } from './contacts';

describe('support contacts', () => {
  it('reads the phone and the Telegram username from the build settings', () => {
    expect(
      supportContacts({ VITE_SUPPORT_PHONE: '+998901234567', VITE_SUPPORT_TELEGRAM: 'homeservice_uz' }),
    ).toEqual({ phone: '+998901234567', telegram: 'homeservice_uz', mail: null });
  });

  it('reads the support mail address from the build settings', () => {
    expect(supportContacts({ VITE_SUPPORT_EMAIL: ' yordam@homeservice.uz ' }).mail).toBe(
      'yordam@homeservice.uz',
    );
  });

  it.each([
    'yordam',
    'yordam@homeservice',
    'a b@homeservice.uz',
    'yordam@homeservice.uz?subject=x',
    'javascript:alert(1)//@x.uz',
  ])('drops the mail value %s that would make a broken or foreign link', (value) => {
    expect(supportContacts({ VITE_SUPPORT_EMAIL: value }).mail).toBeNull();
  });

  it('treats a missing or empty value as no contact', () => {
    expect(supportContacts({})).toEqual({ phone: null, telegram: null, mail: null });
    expect(
      supportContacts({ VITE_SUPPORT_PHONE: ' ', VITE_SUPPORT_TELEGRAM: '', VITE_SUPPORT_EMAIL: '' }),
    ).toEqual({
      phone: null,
      telegram: null,
      mail: null,
    });
  });

  it('tidies spaces in the phone and a leading at sign in the username', () => {
    expect(
      supportContacts({ VITE_SUPPORT_PHONE: '+998 90 123 45 67', VITE_SUPPORT_TELEGRAM: '@homeservice_uz' }),
    ).toEqual({ phone: '+998901234567', telegram: 'homeservice_uz', mail: null });
  });

  it('drops values that would make a broken or foreign link', () => {
    expect(
      supportContacts({
        VITE_SUPPORT_PHONE: 'call me',
        VITE_SUPPORT_TELEGRAM: 'https://evil.example/x',
      }),
    ).toEqual({ phone: null, telegram: null, mail: null });
  });
});
