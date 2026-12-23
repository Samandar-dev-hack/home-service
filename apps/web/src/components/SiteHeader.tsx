import { Link, NavLink } from 'react-router';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import { useT } from '../i18n/LanguageProvider';
import { siteCallLink, siteNavItems } from '../site/nav';
import { FormError } from './FormError';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export function SiteHeader({ withLogout = true }: { withLogout?: boolean }) {
  const t = useT();
  const me = useMe();
  const logout = useLogout();
  const role = me.data?.role;
  const items = me.isPending ? [] : siteNavItems(role, t);
  const call = me.isPending ? null : siteCallLink(role);
  const signedIn = Boolean(me.data);
  return (
    <header className="relative z-10 border-b border-line bg-surface font-sans text-ink">
      <div className="mx-auto flex h-[76px] max-w-[1200px] items-center gap-8 px-10">
        <Link to="/" className="flex shrink-0 items-center gap-3 text-ink no-underline">
          <Logo />
          <span className="font-display text-[21px] font-bold tracking-tight">{t.common.appName}</span>
        </Link>
        <nav aria-label={t.site.nav.label} className="min-w-0 flex-1">
          <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
            {items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end
                  className="flex min-h-11 items-center text-[15px] font-medium text-ink no-underline hover:text-brand-ink aria-[current=page]:font-semibold aria-[current=page]:text-brand-ink"
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          {!me.isPending && !signedIn && (
            <Link
              to="/kirish"
              className="flex h-11 items-center px-3 text-[15px] font-semibold text-brand-ink no-underline"
            >
              {t.site.nav.login}
            </Link>
          )}
          {call && (
            <Link
              to={call}
              className="press flex h-11 items-center rounded-[12px] bg-accent px-5 text-[15px] font-bold text-on-accent no-underline"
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
        <div className="mx-auto max-w-[1200px] px-10 pb-2">
          <FormError message={errorText(logout.error, t)} />
        </div>
      )}
    </header>
  );
}
