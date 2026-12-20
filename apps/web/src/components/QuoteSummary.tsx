import { useId } from 'react';
import { priceText } from '../catalog/pricing';
import { useT } from '../i18n/LanguageProvider';
import { formatDate } from '../orders/format';
import type { OrderQuote } from '../orders/types';

const tones = {
  SENT: 'bg-accent text-on-accent',
  APPROVED: 'bg-ok/12 text-ok',
  DECLINED: 'bg-error/10 text-error',
};

export function QuoteSummary({ quote }: { quote: OrderQuote }) {
  const t = useT();
  const id = useId();
  return (
    <section aria-labelledby={id} className="glass box-border flex flex-col gap-2.5 rounded-[22px] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="m-0 text-base font-semibold">
          {t.quote.title}
        </h2>
        <span
          className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${tones[quote.status]}`}
        >
          {t.quote.status[quote.status]}
        </span>
      </div>
      <p className="m-0 font-display text-xl font-bold text-brand-ink tabular-nums">
        {priceText('FIXED', quote.amount, t)}
      </p>
      <p className="m-0 text-base break-words whitespace-pre-line">{quote.note}</p>
      <p className="m-0 text-sm text-muted tabular-nums">{formatDate(quote.sentAt, t)}</p>
    </section>
  );
}
