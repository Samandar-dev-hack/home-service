import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RouteFocus } from './RouteFocus';

describe('RouteFocus', () => {
  it('moves focus to the visible page heading, skipping a hidden desktop copy', async () => {
    const router = createMemoryRouter([
      {
        element: (
          <>
            <RouteFocus />
            <Outlet />
          </>
        ),
        children: [
          { path: '/', element: <Link to="/keyingi">Keyingi</Link> },
          {
            path: '/keyingi',
            element: (
              <main>
                <div className="hidden">
                  <h1>Kompyuter sarlavhasi</h1>
                </div>
                <h1>Telefon sarlavhasi</h1>
              </main>
            ),
          },
        ],
      },
    ]);
    render(<RouterProvider router={router} />);
    await userEvent.setup().click(screen.getByRole('link', { name: 'Keyingi' }));
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Telefon sarlavhasi'));
  });
});
