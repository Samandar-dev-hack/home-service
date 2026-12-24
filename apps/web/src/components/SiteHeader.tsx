import { Link, NavLink, useLocation } from 'react-router';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import { safeNext, withNext } from '../auth/next';
import type { Role } from '../auth/types';
import { useT } from '../i18n/LanguageProvider';
import { siteCallLink, siteNavItems } from '../site/nav';
import { FormError } from './FormError';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export function SiteHeader({ withLogout = true }: { withLogout?: boolean }) {
  const me = useMe();
  return (
    <SiteHeaderBar
      role={me.data?.role}
      pending={me.isPending}
      signedIn={Boolean(me.data)}
      withLogout={withLogout}
    />
  );
}

export function GuestSiteHeader() {
  return <SiteHeaderBar role={undefined} pending={false} signedIn={false} withLogout={false} />;
}

function SiteHeaderBar({
  role,
  pending,
  signedIn,
  withLogout,
}: {
  role: Role | undefined;
  pending: boolean;
  signedIn: boolean;
  withLogout: boolean;
}) {
  const t = useT();
  const logout = useLogout();
  const items = pending ? [] : siteNavItems(role, t);
  const { pathname, search } = useLocation();
  const target = pending ? null : siteCallLink(role);
  const call = target === pathname ? null : target;
  const next = safeNext(new URLSearchParams(search).get('next'));
  const loginTo = withNext('/kirish', next);
  return (
    <header className="relative z-10 border-b border-line bg-surface font-sans text-ink">
      <div className="mx-auto flex min-h-[76px] max-w-[1280px] items-center gap-6 px-8 xl:gap-8 xl:px-10">
        <Link
          to="/"
          aria-label={t.common.appName}
          className="flex shrink-0 items-center gap-3 text-ink no-underline"
        >
          <Logo />
          <span className="hidden font-display text-[21px] font-bold tracking-tight 2xl:inline">
            {t.common.appName}
          </span>
        </Link>
        <nav aria-label={t.site.nav.label} className="min-w-0 flex-1">
          <ul className="m-0 flex list-none gap-x-3 overflow-x-auto p-0 [scrollbar-width:none] xl:gap-x-6">
            {items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end
                  className="flex min-h-11 items-center text-[14px] font-medium whitespace-nowrap text-ink no-underline xl:text-[15px] hover:text-brand-ink aria-[current=page]:font-semibold aria-[current=page]:text-brand-ink"
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          {!pending && !signedIn && (
            <Link
              to={loginTo}
              className="flex h-11 items-center px-2 text-[15px] font-semibold whitespace-nowrap text-brand-ink no-underline xl:px-3"
            >
              {t.site.nav.login}
            </Link>
          )}
          {call && (
            <Link
              to={call}
              className="press flex h-11 items-center rounded-[12px] bg-accent px-4 text-[15px] font-bold whitespace-nowrap text-on-accent no-underline xl:px-5"
            >
              {t.site.nav.call}
            </Link>
          )}
          {signedIn && withLogout && (
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="box-border h-11 rounded-[12px] border border-line bg-surface px-4 text-sm font-semibold text-ink disabled:opacity-60"
            >
              {t.site.nav.logout}
            </button>
          )}
        </div>
      </div>
      {logout.error && (
        <div className="mx-auto max-w-[1280px] px-8 pb-2 xl:px-10">
          <FormError message={errorText(logout.error, t)} />
        </div>
      )}
    </header>
  );
}
