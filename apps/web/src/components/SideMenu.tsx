import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import { useT } from '../i18n/LanguageProvider';
import { initialsOf } from '../orders/format';
import { FormError } from './FormError';
import { LogoutIcon } from './icons';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export type SideMenuItem = {
  key: string;
  label: string;
  short: string;
  icon: ReactNode;
  to?: string;
  href?: string;
  active: boolean;
};

const sideLink =
  'flex min-h-12 items-center gap-3 rounded-[16px] px-3.5 py-2 text-[15px] leading-snug font-semibold no-underline transition-colors duration-200';
const sideOn =
  'bg-brand text-on-brand shadow-[0_12px_24px_-14px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]';
const sideOff = 'text-ink hover:bg-brand-tint';

function SideItem({ item, hint }: { item: SideMenuItem; hint?: string }) {
  if (item.href) {
    return (
      <a href={item.href} className={`${sideLink} ${sideOff}`}>
        <span className="text-brand-ink">{item.icon}</span>
        <span className="min-w-0 flex-1">
          {item.label}
          {hint && <span className="sr-only">{` (${hint})`}</span>}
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

export function Brand({
  compact = false,
  subtitle,
  to,
}: {
  compact?: boolean;
  subtitle: string;
  to: string;
}) {
  const t = useT();
  return (
    <Link to={to} className="flex min-h-11 min-w-0 items-center gap-3 text-ink no-underline">
      <Logo size={compact ? 34 : 42} />
      <span className={compact ? 'hidden min-w-0 flex-col min-[430px]:flex' : 'flex min-w-0 flex-col'}>
        <span className="truncate font-display text-[17px] leading-tight font-bold tracking-tight">
          {t.common.appName}
        </span>
        <span className="truncate text-[13px] leading-tight font-semibold text-brand-ink">{subtitle}</span>
      </span>
    </Link>
  );
}

export function SideMenu({
  items,
  label,
  subtitle,
  home,
  hint,
  withLogout = true,
}: {
  items: SideMenuItem[];
  label: string;
  subtitle: string;
  home: string;
  hint?: string;
  withLogout?: boolean;
}) {
  const t = useT();
  const me = useMe();
  const logout = useLogout();
  const user = me.data;
  return (
    <aside className="glass fixed inset-y-4 left-4 z-20 box-border flex w-[240px] flex-col gap-5 rounded-[26px] p-4 font-sans text-ink">
      <Brand subtitle={subtitle} to={home} />
      <nav aria-label={label} className="min-h-0 flex-1 overflow-y-auto">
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
        {withLogout && (
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="box-border flex h-11 items-center justify-center gap-2 rounded-[14px] border border-line bg-surface px-4 text-sm font-semibold text-ink disabled:opacity-60"
          >
            <LogoutIcon size={18} />
            {t.header.logout}
          </button>
        )}
        <FormError message={logout.error ? errorText(logout.error, t) : undefined} />
      </div>
    </aside>
  );
}
