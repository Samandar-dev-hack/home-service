import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { uz } from '../i18n/uz';
import { json, masterProfile, masterUser, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const anonymous = () => json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });

function contacts(phone: string, telegram: string) {
  vi.stubEnv('VITE_SUPPORT_PHONE', phone);
  vi.stubEnv('VITE_SUPPORT_TELEGRAM', telegram);
}

describe('help page', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('opens for a guest with the call and Telegram buttons', async () => {
    contacts('+998901234567', 'homeservice_uz');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/yordam');
    expect(await screen.findByRole('heading', { name: 'Yordam', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('Yordam · Home Service');
    expect(screen.getByRole('link', { name: /^Qo'ng'iroq qilish/ })).toHaveAttribute(
      'href',
      'tel:+998901234567',
    );
    expect(screen.getByRole('link', { name: /^Qo'ng'iroq qilish/ })).toHaveTextContent('+998 90 123 45 67');
    const telegram = screen.getByRole('link', { name: /^Telegramda yozish/ });
    expect(telegram).toHaveAttribute('href', 'https://t.me/homeservice_uz');
    expect(telegram).toHaveAttribute('target', '_blank');
    expect(telegram).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText(uz.help.noContacts)).not.toBeInTheDocument();
  });

  it('hides a contact that is not set', async () => {
    contacts('', 'homeservice_uz');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/yordam');
    await screen.findByRole('heading', { name: 'Yordam', level: 1 });
    expect(screen.queryByRole('link', { name: /^Qo'ng'iroq qilish/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Telegramda yozish/ })).toBeInTheDocument();
  });

  it('points to the complaint button on the order when no contact is set', async () => {
    contacts('', '');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/yordam');
    await screen.findByRole('heading', { name: 'Yordam', level: 1 });
    expect(screen.queryByRole('link', { name: /^Qo'ng'iroq qilish/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Telegramda yozish/ })).not.toBeInTheDocument();
    expect(screen.getByText(uz.help.noContacts)).toBeInTheDocument();
  });

  it('answers the common questions in an accordion that opens on tap', async () => {
    contacts('', '');
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/yordam');
    const faq = await screen.findByRole('region', { name: "Ko'p so'raladigan savollar" });
    const questions = within(faq).getAllByText((_, element) => element?.tagName === 'SUMMARY');
    expect(questions.map((question) => question.textContent)).toEqual([
      'Narx qanday belgilanadi?',
      'Shoshilinch chaqiruv nima?',
      'Usta qachon keladi?',
      'Katta ishda narx qanday kelishiladi?',
      "Pulni qanday to'layman?",
      'Kafolat bormi?',
      "Usta ishidan norozi bo'lsam-chi?",
      "Qanday qilib usta bo'lish mumkin?",
    ]);
    const prices = questions[0].closest('details')!;
    expect(prices).not.toHaveAttribute('open');
    await user.click(questions[0]);
    expect(prices).toHaveAttribute('open');
    expect(prices).toHaveTextContent('50 000');
    expect(questions[7].closest('details')).toHaveTextContent('15%');
    expect(questions[3].closest('details')).toHaveTextContent(
      "Ishni qildirsangiz, ko'rik haqi alohida olinmaydi — faqat kelishilgan ish narxini to'laysiz.",
    );
    expect(questions[5].closest('details')).toHaveTextContent(
      'Kafolat faqat ilova orqali berilgan buyurtmadagi ish uchun. Ilovadan tashqari kelishilgan ishga kafolat berilmaydi.',
    );
    expect(questions[7].closest('details')).toHaveTextContent(
      'shaxsan uchrashamiz, pasport va mahoratni tekshiramiz',
    );
  });

  it('is linked from the customer profile and leads back home', async () => {
    contacts('', '');
    mockApi(fetchMock, { 'GET /addresses': { addresses: [] } });
    renderAt('/mijoz/profil');
    const link = await screen.findByRole('link', { name: 'Yordam va savollar' });
    expect(link).toHaveAttribute('href', '/yordam');
    await user.click(link);
    expect(await screen.findByRole('heading', { name: 'Yordam', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orqaga' })).toHaveAttribute('href', '/');
  });

  it('is linked from the master profile', async () => {
    mockApi(fetchMock, { 'GET /master/profile': { profile: masterProfile() } }, masterUser);
    renderAt('/usta/profil');
    expect(await screen.findByRole('link', { name: 'Yordam va savollar' })).toHaveAttribute(
      'href',
      '/yordam',
    );
  });
});
