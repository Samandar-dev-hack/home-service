import { useId } from 'react';
import { formatAmount } from '../catalog/categories';
import { useT } from '../i18n/LanguageProvider';

export function WorkReport({
  finalPrice = null,
  materialsAmount,
  note,
}: {
  finalPrice?: number | null;
  materialsAmount: number | null;
  note: string | null;
}) {
  const t = useT();
  const id = useId();
  if (finalPrice === null && materialsAmount === null && !note) {
    return null;
  }
  return (
    <section aria-labelledby={id} className="glass box-border flex flex-col gap-2.5 rounded-[22px] p-4">
      <h2 id={id} className="m-0 text-base font-semibold">
        {t.orders.report}
      </h2>
      {finalPrice !== null && (
        <p className="m-0 font-display text-xl font-bold text-brand-ink tabular-nums">
          {t.orders.finalPrice(formatAmount(finalPrice))}
        </p>
      )}
      {materialsAmount !== null && (
        <p className="m-0 text-base font-medium tabular-nums">
          {t.orders.materialsLine(formatAmount(materialsAmount))}
        </p>
      )}
      {note && (
        <div className="flex flex-col gap-0.5">
          <p className="m-0 text-sm text-muted">{t.orders.masterNote}</p>
          <p className="m-0 text-base break-words whitespace-pre-line">{note}</p>
        </div>
      )}
    </section>
  );
}
