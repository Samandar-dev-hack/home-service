import { Link } from 'react-router';
import { useT } from '../i18n/LanguageProvider';

export function SiteFooter() {
  const t = useT();
  const links = [
    { to: '/yordam', label: t.site.nav.help },
    { to: '/kafolat', label: t.site.nav.warranty },
    { to: '/ustalar-uchun', label: t.site.nav.masters },
    { to: '/maxfiylik', label: t.legal.privacy.title },
    { to: '/shartlar', label: t.legal.terms.title },
  ];
  return (
    <footer className="relative z-[1] border-t border-line bg-surface font-sans text-ink">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-10 py-10">
        <p className="m-0 flex items-baseline gap-2">
          <span className="font-display text-lg font-bold">{t.common.appName}</span>
          <span className="text-[15px] text-muted">{t.site.nav.city}</span>
        </p>
        <nav aria-label={t.site.nav.footerLabel}>
          <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
            {links.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="flex min-h-11 items-center text-[15px] font-medium text-brand-ink underline-offset-4 hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
