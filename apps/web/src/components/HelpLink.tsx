import { Link } from 'react-router';
import { useT } from '../i18n/LanguageProvider';
import { Chevron } from './icons';

export function HelpLink() {
  const t = useT();
  return (
    <Link
      to="/yordam"
      className="glass press box-border flex min-h-14 items-center gap-3 rounded-[22px] py-2 pr-3 pl-4 text-base font-semibold text-ink no-underline"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-tint font-display text-lg font-bold text-brand-ink"
      >
        ?
      </span>
      <span className="min-w-0 flex-1">{t.help.link}</span>
      <Chevron className="text-brand-ink" />
    </Link>
  );
}
