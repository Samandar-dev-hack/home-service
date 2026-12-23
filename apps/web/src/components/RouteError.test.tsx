import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { uz } from '../i18n/uz';
import { RouteError } from './RouteError';

function Broken(): never {
  throw new TypeError('Failed to fetch dynamically imported module: /assets/admin-old.js');
}

describe('RouteError', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows our own message with reload and home actions', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const router = createMemoryRouter([{ path: '/', element: <Broken />, errorElement: <RouteError /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('heading', { name: uz.routeError.title })).toBeTruthy();
    expect(screen.getByText(uz.routeError.text)).toBeTruthy();
    expect(screen.queryByText(/Unexpected Application Error/)).toBeNull();
    expect(screen.getByRole('link', { name: uz.routeError.home }).getAttribute('href')).toBe('/');
    fireEvent.click(screen.getByRole('button', { name: uz.routeError.reload }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
