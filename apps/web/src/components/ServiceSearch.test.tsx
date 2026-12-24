import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import { withNext } from '../auth/next';
import { uz } from '../i18n/uz';
import { json, mockApi, renderAt, stubFetch } from '../testing';
import { ServiceSearch } from './ServiceSearch';

let fetchMock: Mock;
const user = userEvent.setup();

function renderSearch(role: 'CUSTOMER' | undefined) {
  return renderAt('/', [
    { path: '/', element: <ServiceSearch role={role} /> },
    { path: '*', element: <p>moved</p> },
  ]);
}

describe('service search panel', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
    mockApi(fetchMock, {});
  });

  it('lists the catalog services grouped by trade', async () => {
    renderSearch(undefined);
    const select = await screen.findByRole('combobox', { name: uz.site.home.searchService });
    expect(within(select).getByRole('group', { name: uz.categories.titles.elektr })).toBeInTheDocument();
    expect(
      await within(select).findByRole('option', { name: uz.categories.services.elektrSocket }),
    ).toBeInTheDocument();
  });

  it('asks for a service instead of moving on when none is chosen', async () => {
    const router = renderSearch(undefined);
    await screen.findByRole('option', { name: uz.categories.services.elektrSocket });
    await user.click(screen.getByRole('button', { name: uz.site.home.searchSubmit }));
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('combobox', { name: uz.site.home.searchService })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByText(uz.site.home.searchMissing)).toBeInTheDocument();
  });

  it('sends a guest to registration and then to the order', async () => {
    const router = renderSearch(undefined);
    await screen.findByRole('option', { name: uz.categories.services.elektrSocket });
    await user.selectOptions(
      screen.getByRole('combobox', { name: uz.site.home.searchService }),
      'elektrSocket',
    );
    await user.click(screen.getByRole('button', { name: uz.site.home.searchSubmit }));
    const expected = withNext('/royxatdan-otish', '/mijoz/buyurtma?xizmat=elektrSocket');
    expect(router.state.location.pathname + router.state.location.search).toBe(expected);
  });

  it('sends a customer straight to the order', async () => {
    const router = renderSearch('CUSTOMER');
    await screen.findByRole('option', { name: uz.categories.services.elektrSocket });
    await user.selectOptions(
      screen.getByRole('combobox', { name: uz.site.home.searchService }),
      'elektrSocket',
    );
    await user.click(screen.getByRole('button', { name: uz.site.home.searchSubmit }));
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/mijoz/buyurtma?xizmat=elektrSocket',
    );
  });
});

describe('service search focus and errors', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('moves focus to the service field when nothing is chosen', async () => {
    mockApi(fetchMock, {});
    renderSearch(undefined);
    await screen.findByRole('option', { name: uz.categories.services.elektrSocket });
    await user.click(screen.getByRole('button', { name: uz.site.home.searchSubmit }));
    expect(screen.getByRole('combobox', { name: uz.site.home.searchService })).toHaveFocus();
  });

  it('offers a retry inside the panel when the services cannot load', async () => {
    mockApi(fetchMock, { 'GET /catalog': () => json(500, { code: 'INTERNAL', message: 'x' }) });
    renderSearch(undefined);
    expect(await screen.findByRole('button', { name: uz.common.retry })).toBeInTheDocument();
  });
});
