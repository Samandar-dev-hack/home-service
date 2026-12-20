import { NavLink } from 'react-router';
import { useT } from '../i18n/LanguageProvider';

export function LegalLinks({ withDeletion = false }: { withDeletion?: boolean }) {
  const t = useT();
  const links = [
    { to: '/maxfiylik', label: t.legal.privacy.title },
    { to: '/shartlar', label: t.legal.terms.title },
    ...(withDeletion ? [{ to: '/hisobni-ochirish', label: t.legal.deletion.title }] : []),
  ];
  return (
    <nav aria-label={t.legal.linksLabel}>
      <ul className="m-0 flex list-none flex-wrap justify-center gap-x-5 gap-y-1 p-0">
        {links.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              end
              className="flex min-h-11 items-center text-sm font-semibold text-brand-ink underline underline-offset-4 aria-[current=page]:text-muted aria-[current=page]:no-underline"
            >
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
