import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { uz } from '../i18n/uz';
import { json, masterProfile, masterUser, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const anonymous = () => json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });

function contacts(mail: string, phone = '', telegram = '') {
  vi.stubEnv('VITE_SUPPORT_EMAIL', mail);
  vi.stubEnv('VITE_SUPPORT_PHONE', phone);
  vi.stubEnv('VITE_SUPPORT_TELEGRAM', telegram);
}

function pageText(): string {
  return screen.getByRole('main').textContent ?? '';
}

describe('legal pages', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('shows the privacy policy to a guest with the date and the real facts', async () => {
    contacts('yordam@homeservice.uz');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/maxfiylik');
    expect(await screen.findByRole('heading', { name: 'Maxfiylik siyosati', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Maxfiylik siyosati · Home Service');
    expect(screen.getByText('2026-12-24')).toHaveAttribute('datetime', '2026-12-24');
    const text = pageText();
    for (const fact of [
      'bcrypt',
      'OpenStreetMap Nominatim',
      'Yandex',
      'Germaniya',
      '18',
      'cookie',
      '14 kun',
    ]) {
      expect(text).toContain(fact);
    }
    expect(text).toMatch(/reklama yo'q/i);
    expect(screen.getByRole('link', { name: /yordam@homeservice\.uz/ })).toHaveAttribute(
      'href',
      'mailto:yordam@homeservice.uz',
    );
    expect(screen.getByRole('link', { name: "Hisobni o'chirish" })).toHaveAttribute(
      'href',
      '/hisobni-ochirish',
    );
  });

  it('shows the terms with the price, warranty and subscription rules', async () => {
    contacts('');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/shartlar');
    expect(
      await screen.findByRole('heading', { name: 'Foydalanish shartlari', level: 1 }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Foydalanish shartlari · Home Service');
    const text = pageText();
    for (const fact of ['Toshkent', 'bepul', '30 kun', 'oylik abonement', 'narxni joyida aytadi']) {
      expect(text).toContain(fact);
    }
    expect(text).not.toMatch(/15%|50 000|30%|naqd|kartasiga/);
    expect(text).toContain(
      'Kafolat faqat ilova orqali berilgan buyurtmadagi ish uchun. Ilovadan tashqari kelishilgan ishga kafolat berilmaydi.',
    );
    expect(screen.getByText('2026-12-24')).toBeInTheDocument();
  });

  it('explains how to delete the account on a public page', async () => {
    contacts('yordam@homeservice.uz');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/hisobni-ochirish');
    expect(await screen.findByRole('heading', { name: "Hisobni o'chirish", level: 1 })).toBeInTheDocument();
    expect(document.title).toBe("Hisobni o'chirish · Home Service");
    expect(pageText()).toContain("Profil → Hisobni o'chirish");
    expect(screen.getByRole('link', { name: /yordam@homeservice\.uz/ })).toHaveAttribute(
      'href',
      'mailto:yordam@homeservice.uz',
    );
  });

  it('opens for a signed-in user too', async () => {
    contacts('');
    mockApi(fetchMock, { 'GET /master/profile': { profile: masterProfile() } }, masterUser);
    renderAt('/maxfiylik');
    expect(await screen.findByRole('heading', { name: 'Maxfiylik siyosati', level: 1 })).toBeInTheDocument();
  });

  it('shows the phone and Telegram when no mail is set', async () => {
    contacts('', '+998901234567', 'homeservice_uz');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/maxfiylik');
    await screen.findByRole('heading', { name: 'Maxfiylik siyosati', level: 1 });
    expect(screen.queryByRole('link', { name: /homeservice\.uz$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Qo'ng'iroq qilish/ })).toHaveAttribute(
      'href',
      'tel:+998901234567',
    );
    expect(screen.getByRole('link', { name: /^Telegramda yozish/ })).toHaveAttribute(
      'href',
      'https://t.me/homeservice_uz',
    );
  });

  it('points to the complaint button when no contact is set', async () => {
    contacts('');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/hisobni-ochirish');
    await screen.findByRole('heading', { name: "Hisobni o'chirish", level: 1 });
    expect(screen.getByText(uz.help.noContacts)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Qo'ng'iroq qilish/ })).not.toBeInTheDocument();
  });
});

describe('links to the legal pages', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  function expectLegalLinks(scope: HTMLElement = document.body) {
    const nav = within(scope).getByRole('navigation', { name: 'Hujjatlar' });
    expect(within(nav).getByRole('link', { name: 'Maxfiylik siyosati' })).toHaveAttribute(
      'href',
      '/maxfiylik',
    );
    expect(within(nav).getByRole('link', { name: 'Foydalanish shartlari' })).toHaveAttribute(
      'href',
      '/shartlar',
    );
  }

  it('are in the guest home footer', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    await screen.findByRole('heading', { name: 'Elektrik va santexnik uyingizga keladi', level: 1 });
    expectLegalLinks(screen.getByRole('contentinfo'));
  });

  it('are on the help page', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/yordam');
    await screen.findByRole('heading', { name: 'Yordam', level: 1 });
    expectLegalLinks();
  });

  it('are on the customer profile', async () => {
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/profil');
    await screen.findByRole('heading', { name: 'Profil', level: 1 });
    expectLegalLinks();
  });

  it('are on the master settings page', async () => {
    mockApi(fetchMock, { 'GET /master/profile': { profile: masterProfile() } }, masterUser);
    renderAt('/usta/profil/sozlamalar');
    await screen.findByRole('heading', { name: 'Sozlamalar', level: 1 });
    expectLegalLinks();
  });

  it('are in the consent line under the register button', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/royxatdan-otish');
    const submit = await screen.findByRole('button', { name: "Ro'yxatdan o'tish" });
    const consent = screen.getByText(
      (_, element) => element?.tagName === 'P' && /rozilik bildirasiz/.test(element.textContent ?? ''),
    );
    expect(consent).toHaveTextContent(
      "Ro'yxatdan o'tib, foydalanish shartlari va maxfiylik siyosatiga rozilik bildirasiz",
    );
    expect(within(consent).getByRole('link', { name: 'foydalanish shartlari' })).toHaveAttribute(
      'href',
      '/shartlar',
    );
    expect(within(consent).getByRole('link', { name: 'maxfiylik siyosatiga' })).toHaveAttribute(
      'href',
      '/maxfiylik',
    );
    expect(submit.compareDocumentPosition(consent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
