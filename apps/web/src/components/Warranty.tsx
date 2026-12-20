import { useId } from 'react';
import { Link } from 'react-router';
import { useT } from '../i18n/LanguageProvider';
import { ShieldIcon } from './icons';

export function WarrantyBadge({ onBrand = false }: { onBrand?: boolean }) {
  const t = useT();
  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] leading-none font-semibold whitespace-nowrap ${
        onBrand ? 'bg-white text-[#166534]' : 'bg-ok/15 text-ok'
      }`}
    >
      <ShieldIcon size={14} />
      {t.warranty.badge}
    </span>
  );
}

export function WarrantyLinks({
  base,
  warrantyOf,
  warrantyOrderId,
}: {
  base: string;
  warrantyOf: number | null;
  warrantyOrderId: number | null;
}) {
  const t = useT();
  if (warrantyOf === null && warrantyOrderId === null) {
    return null;
  }
  const link =
    'flex min-h-11 items-center gap-2 self-start text-[15px] font-semibold text-brand-ink underline underline-offset-4';
  return (
    <div className="flex flex-col">
      {warrantyOf !== null && (
        <Link to={`${base}/${warrantyOf}`} className={link}>
          {t.warranty.of(String(warrantyOf))}
        </Link>
      )}
      {warrantyOrderId !== null && (
        <Link to={`${base}/${warrantyOrderId}`} className={link}>
          {t.warranty.open(String(warrantyOrderId))}
        </Link>
      )}
    </div>
  );
}

export function FreeWarrantyPrice() {
  const t = useT();
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="glass box-border flex items-center gap-3 rounded-[22px] p-4 text-ok"
    >
      <ShieldIcon size={24} />
      <h2 id={id} className="m-0 font-display text-xl font-bold">
        {t.warranty.free}
      </h2>
    </section>
  );
}
