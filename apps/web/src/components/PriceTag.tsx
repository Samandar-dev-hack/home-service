import { formatAmount } from '../catalog/categories';
import type { CatalogService } from '../catalog/hooks';
import { priceText, quote } from '../catalog/pricing';
import { useT } from '../i18n/LanguageProvider';
import { useCountUp } from '../motion';

export function PriceTag({ service, urgent }: { service: CatalogService; urgent: boolean }) {
  const t = useT();
  const { total } = quote(service, urgent);
  const shown = formatAmount(useCountUp(total));
  const exact = formatAmount(total);
  const spoken =
    service.priceKind === 'ON_SITE'
      ? `${t.categories.price.inspection} ${t.categories.price.fixed(exact)}`
      : priceText(service.priceKind, total, t);
  return (
    <>
      <span data-price className="sr-only">
        {spoken}
      </span>
      {service.priceKind === 'ON_SITE' ? (
        <span
          aria-hidden="true"
          className="flex w-[108px] shrink-0 flex-col items-center justify-center rounded-[14px] border border-accent/70 bg-accent/15 py-1.5 text-ink"
        >
          <span className="text-[11px] leading-tight font-medium opacity-80">
            {t.categories.price.inspection}
          </span>
          <span className="font-display text-[19px] leading-tight font-bold tabular-nums">{shown}</span>
        </span>
      ) : service.priceKind === 'FROM' ? (
        <span
          aria-hidden="true"
          className="relative flex w-[108px] shrink-0 flex-col items-center justify-center rounded-[14px] bg-brand-tint py-1.5 text-brand-ink"
        >
          <span className="absolute -top-2 -right-1 rounded-full bg-accent px-2 py-0.5 text-[10px] leading-none font-bold tracking-wide text-on-accent">
            {t.categories.price.fromTag}
          </span>
          <span className="font-display text-[19px] leading-tight font-bold tabular-nums">{shown}</span>
          <span className="text-[11px] leading-tight text-muted">{t.categories.price.unitFrom}</span>
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="flex w-[108px] shrink-0 flex-col items-center justify-center rounded-[14px] bg-brand py-1.5 text-on-brand shadow-[0_10px_20px_-12px_var(--color-brand)]"
        >
          <span className="font-display text-[19px] leading-tight font-bold tabular-nums">{shown}</span>
          <span className="text-[11px] leading-tight">{t.categories.price.unit}</span>
        </span>
      )}
    </>
  );
}

export function PriceLegend() {
  const t = useT();
  const items = [
    { label: t.categories.price.legendFixed, swatch: 'bg-brand' },
    { label: t.categories.price.legendFrom, swatch: 'bg-brand-tint border border-line' },
    { label: t.categories.price.onSite, swatch: 'bg-accent/20 border border-accent/70' },
  ];
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`inline-block h-3 w-4 rounded-[4px] ${item.swatch}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
