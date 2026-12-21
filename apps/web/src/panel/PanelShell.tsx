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
import { Logo } from '../components/Logo';
import { Loading } from '../components/QueryState';
import { ThemeToggle } from '../components/ThemeToggle';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';
import { initialsOf } from '../orders/format';
import { appUrl } from './host';
import { DESKTOP, useMediaQuery } from './media';
import { InShell } from './mode';

type Item = {
  key: string;
  label: string;
  short: string;
  icon: ReactNode;
  to?: string;
  href?: string;
  active: boolean;
};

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

const sideLink =
  'flex min-h-12 items-center gap-3 rounded-[16px] px-3.5 py-2 text-[15px] leading-snug font-semibold no-underline transition-colors duration-200';
const sideOn =
  'bg-brand text-on-brand shadow-[0_12px_24px_-14px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]';
const sideOff = 'text-ink hover:bg-brand-tint';

function SideItem({ item, hint }: { item: Item; hint: string }) {
  if (item.href) {
    return (
      <a href={item.href} className={`${sideLink} ${sideOff}`}>
        <span className="text-brand-ink">{item.icon}</span>
        <span className="min-w-0 flex-1">
          {item.label}
          <span className="sr-only">{` (${hint})`}</span>
        </span>
      </a>
    );
  }
  return (
    <Link
      to={item.to ?? '/'}
      aria-current={item.active ? 'page' : undefined}
      className={`${sideLink} ${item.active ? sideOn : sideOff}`}
    >
      <span className={item.active ? '' : 'text-brand-ink'}>{item.icon}</span>
      <span className="min-w-0 flex-1">{item.label}</span>
    </Link>
  );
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

function Brand({ compact = false }: { compact?: boolean }) {
  const t = useT();
  return (
    <Link to="/" className="flex min-h-11 min-w-0 items-center gap-3 text-ink no-underline">
      <Logo size={compact ? 34 : 42} />
      <span className={compact ? 'hidden min-w-0 flex-col min-[430px]:flex' : 'flex min-w-0 flex-col'}>
        <span className="truncate font-display text-[17px] leading-tight font-bold tracking-tight">
          {t.common.appName}
        </span>
        <span className="truncate text-[13px] leading-tight font-semibold text-brand-ink">
          {t.panel.title}
        </span>
      </span>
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
        <aside className="glass fixed inset-y-4 left-4 z-20 box-border flex w-[240px] flex-col gap-5 rounded-[26px] p-4 font-sans text-ink">
          <Brand />
          <nav aria-label={t.panel.nav.label} className="min-h-0 flex-1 overflow-y-auto">
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {items.map((item) => (
                <li key={item.key}>
                  <SideItem item={item} hint={hint} />
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <div className="relative flex items-center gap-2">
              <LanguageSwitcher placement="up" />
              <ThemeToggle />
            </div>
            {user && (
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_85%,white)] to-[color-mix(in_srgb,var(--color-brand)_60%,black)] font-display text-sm font-bold text-white"
                >
                  {initialsOf(user.fullName)}
                </span>
                <div className="flex min-w-0 flex-col">
                  <p className="m-0 truncate text-[15px] leading-snug font-semibold">{user.fullName}</p>
                  <p className="m-0 text-[13px] leading-snug text-muted">{t.panel.roles[user.role]}</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="box-border flex h-11 items-center justify-center gap-2 rounded-[14px] border border-line bg-surface px-4 text-sm font-semibold text-ink disabled:opacity-60"
            >
              <LogoutIcon size={18} />
              {t.header.logout}
            </button>
            <FormError message={failure} />
          </div>
        </aside>
      ) : (
        <header className="sticky top-0 z-20 px-3 pt-[max(12px,env(safe-area-inset-top))] font-sans text-ink">
          <div className="glass relative mx-auto box-border flex min-h-14 max-w-[720px] items-center justify-between gap-2 rounded-[20px] px-3 py-1.5">
            <Brand compact />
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
