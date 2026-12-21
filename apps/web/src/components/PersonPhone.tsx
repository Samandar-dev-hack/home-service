import { PhoneIcon } from './icons';
import { useT } from '../i18n/LanguageProvider';
import { formatPhone } from '../orders/format';

export function PersonPhone({ phone }: { phone: string | null }) {
  const t = useT();
  if (phone === null) {
    return <span className="text-sm text-muted">{t.admin.deletedAccount}</span>;
  }
  return (
    <a
      href={`tel:${phone}`}
      className="flex min-h-11 items-center gap-2 self-start text-base font-semibold text-brand-ink tabular-nums no-underline"
    >
      <PhoneIcon />
      {formatPhone(phone)}
    </a>
  );
}
