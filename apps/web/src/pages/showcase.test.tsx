import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { HomeStats, RecentJob } from '../components/Showcase';
import { json, mockApi, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const anonymous = () => json(401, { code: 'UNAUTHENTICATED', message: 'Avval tizimga kiring' });

const jobs: RecentJob[] = [
  {
    serviceKey: 'santexnikaTap',
    category: 'santexnika',
    district: 'chilonzor',
    price: 120_000,
    stars: 5,
    confirmedAt: '2026-12-22T09:00:00.000Z',
  },
  {
    serviceKey: 'elektrSocket',
    category: 'elektr',
    district: 'yunusobod',
    price: 60_000,
    stars: null,
    confirmedAt: '2026-12-20T09:00:00.000Z',
  },
];

function withJobs(stats: HomeStats) {
  mockApi(fetchMock, { 'GET /auth/me': anonymous, 'GET /recent-jobs': { jobs, stats } });
}

describe('home page showcase', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows recently finished jobs with service, district, date, price and stars', async () => {
    withJobs({ jobs: 2, masters: 1, rating: 5, reviews: 1 });
    renderAt('/');
    const list = await screen.findByRole('list', { name: "So'nggi bajarilgan ishlar" });
    const cards = within(list).getAllByRole('listitem');
    expect(cards.map((card) => card.textContent?.replace(/\s/g, ' '))).toEqual([
      "Kran almashtirish yoki ta'mirlashChilonzor · 22-dekIsh narxi: 120 000 so'm",
      "Rozetka yoki kalit almashtirishYunusobod · 20-dekIsh narxi: 60 000 so'm",
    ]);
    expect(within(cards[0]).getByRole('img', { name: /5/ })).toBeInTheDocument();
    expect(within(cards[1]).queryByRole('img')).not.toBeInTheDocument();
  });

  it('hides the numbers while there are fewer than 10 jobs and shows them after', async () => {
    withJobs({ jobs: 9, masters: 3, rating: 4.8, reviews: 5 });
    renderAt('/');
    await screen.findByRole('list', { name: "So'nggi bajarilgan ishlar" });
    expect(screen.queryByRole('list', { name: 'Raqamlarda' })).not.toBeInTheDocument();
  });

  it('shows jobs, masters and the average rating once there are enough jobs', async () => {
    withJobs({ jobs: 1250, masters: 14, rating: 4.8, reviews: 320 });
    renderAt('/');
    const stats = await screen.findByRole('list', { name: 'Raqamlarda' });
    expect(
      within(stats)
        .getAllByRole('listitem')
        .map((item) => item.textContent?.replace(/\s/g, ' ')),
    ).toEqual(['1 250bajarilgan ish', '14tekshirilgan usta', "4,8 ★o'rtacha baho, 320 ta fikr"]);
  });

  it('leaves the jobs and numbers out when the server has none', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    await screen.findByRole('list', { name: 'Qaysi tumanlarda ishlaymiz' });
    expect(screen.queryByRole('list', { name: "So'nggi bajarilgan ishlar" })).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Raqamlarda' })).not.toBeInTheDocument();
  });

  it('lists the districts, answers common questions and invites masters', async () => {
    mockApi(fetchMock, { 'GET /auth/me': anonymous });
    renderAt('/');
    const districts = await screen.findByRole('list', { name: 'Qaysi tumanlarda ishlaymiz' });
    expect(within(districts).getAllByRole('listitem')[0]).toHaveTextContent('Bektemir');
    expect(screen.getByText('Narx qanday belgilanadi?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Barcha savollar' })).toHaveAttribute('href', '/yordam');
    const masters = screen.getByRole('region', { name: "Usta bo'lib ishlamoqchimisiz?" });
    expect(masters).toHaveTextContent("69 000 so'm");
    expect(within(masters).getByRole('link', { name: 'Batafsil' })).toHaveAttribute('href', '/ustalar-uchun');
  });
});
