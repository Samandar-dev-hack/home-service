import { Suspense, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import type { Role } from '../auth/types';
import { Backdrop } from '../components/Backdrop';
import { FormError } from '../components/FormError';
import {
  ExternalIcon,
  HomeIcon,
  ListIcon,
  LogoutIcon,
  PeopleIcon,
  PersonIcon,
  PersonPlusIcon,
  WalletIcon,
} from '../components/icons';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Brand, SideMenu, type SideMenuItem } from '../components/SideMenu';
import { Loading } from '../components/QueryState';
import { ThemeToggle } from '../components/ThemeToggle';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';
import { appUrl } from './host';
import { DESKTOP, useMediaQuery } from './media';
import { InShell } from './mode';

type Item = SideMenuItem;

function adminItems(t: Dictionary, pathname: string): Item[] {
  const fresh = pathname === '/admin/ustalar/yangi';
  return [
    {
      key: 'masters',
      label: t.panel.nav.masters,
      short: t.panel.nav.masters,
      icon: <PeopleIcon size={22} />,
      to: '/admin/ustalar',
      active: pathname.startsWith('/admin/ustalar') && !fresh,
    },
    {
      key: 'new',
      label: t.panel.nav.newMaster,
      short: t.panel.nav.newMaster,
      icon: <PersonPlusIcon size={22} />,
      to: '/admin/ustalar/yangi',
      active: fresh,
    },
    {
      key: 'app',
      label: t.panel.nav.app,
      short: t.admin.ordersLink,
      icon: <ExternalIcon size={22} />,
      href: appUrl('/admin'),
      active: false,
    },
  ];
}

function masterItems(t: Dictionary, pathname: string): Item[] {
  const orders = pathname.startsWith('/usta/buyurtmalar');
  const earnings = pathname.startsWith('/usta/daromad');
  const profile = pathname.startsWith('/usta/profil') || pathname.startsWith('/usta/ariza');
  return [
    {
      key: 'available',
      label: t.master.nav.available,
      short: t.master.nav.available,
      icon: <HomeIcon size={22} />,
      to: '/usta',
      active: !orders && !earnings && !profile,
    },
    {
      key: 'orders',
      label: t.master.nav.orders,
      short: t.master.nav.orders,
      icon: <ListIcon size={22} />,
      to: '/usta/buyurtmalar',
      active: orders,
    },
    {
      key: 'earnings',
      label: t.earnings.nav,
      short: t.earnings.nav,
      icon: <WalletIcon size={22} />,
      to: '/usta/daromad',
      active: earnings,
    },
    {
      key: 'profile',
      label: t.master.nav.profile,
      short: t.master.nav.profile,
      icon: <PersonIcon size={22} />,
      to: '/usta/profil',
      active: profile,
    },
  ];
}

function itemsFor(role: Role | undefined, t: Dictionary, pathname: string): Item[] {
  if (role === 'ADMIN') {
    return adminItems(t, pathname);
  }
  return role === 'MASTER' ? masterItems(t, pathname) : [];
}

const barLink =
  'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-center text-xs leading-tight font-semibold no-underline transition-colors duration-300';

function BarItem({ item, hint }: { item: Item; hint: string }) {
  if (item.href) {
    return (
      <a href={item.href} className={`${barLink} text-muted`}>
        {item.icon}
        <span aria-hidden="true">{item.short}</span>
        <span className="sr-only">{`${item.label} (${hint})`}</span>
      </a>
    );
  }
  return (
    <Link
      to={item.to ?? '/'}
      aria-current={item.active ? 'page' : undefined}
      className={`${barLink} ${
        item.active
          ? 'bg-brand text-on-brand shadow-[0_10px_22px_-12px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]'
          : 'text-muted'
      }`}
    >
      {item.icon}
      {item.short}
    </Link>
  );
}

export function PanelShell({ children }: { children: ReactNode }) {
  const t = useT();
  const me = useMe();
  const logout = useLogout();
  const desktop = useMediaQuery(DESKTOP);
  const { pathname } = useLocation();
  const user = me.data;
  const items = itemsFor(user?.role, t, pathname);
  const hint = t.panel.nav.appHint;
  const failure = logout.error ? errorText(logout.error, t) : undefined;

  return (
    <InShell>
      <a
        href="#panel-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[12px] focus:bg-surface focus:px-4 focus:py-3 focus:font-sans focus:text-base focus:font-semibold focus:text-brand-ink focus:shadow-lg"
      >
        {t.panel.skip}
      </a>
      <Backdrop />
      {desktop ? (
        <SideMenu items={items} label={t.panel.nav.label} subtitle={t.panel.title} home="/" hint={hint} />
      ) : (
        <header className="sticky top-0 z-20 px-3 pt-[max(12px,env(safe-area-inset-top))] font-sans text-ink">
          <div className="glass relative mx-auto box-border flex min-h-14 max-w-[720px] items-center justify-between gap-2 rounded-[20px] px-3 py-1.5">
            <Brand compact subtitle={t.panel.title} to="/" />
            <div className="flex shrink-0 items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
              <button
                type="button"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                aria-label={t.header.logout}
                className="box-border flex size-11 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface text-ink disabled:opacity-60"
              >
                <LogoutIcon />
              </button>
            </div>
          </div>
          {failure && (
            <div className="mx-auto mt-2 max-w-[720px] px-1">
              <FormError message={failure} />
            </div>
          )}
        </header>
      )}
      <div className={desktop ? 'pl-[272px]' : ''}>
        <main
          id="panel-main"
          tabIndex={-1}
          className={`relative z-[1] mx-auto box-border w-full max-w-[1160px] font-sans text-ink outline-none ${
            desktop ? 'px-6 pt-8 pb-12' : 'px-4 pt-5 pb-32'
          }`}
        >
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </main>
      </div>
      {!desktop && items.length > 0 && (
        <nav
          aria-label={t.panel.nav.label}
          className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))] font-sans"
        >
          <ul className="glass m-0 mx-auto box-border flex max-w-[520px] list-none gap-1 rounded-[24px] p-1.5">
            {items.map((item) => (
              <li key={item.key} className="min-w-0 flex-1">
                <BarItem item={item} hint={hint} />
              </li>
            ))}
          </ul>
        </nav>
      )}
    </InShell>
  );
}
