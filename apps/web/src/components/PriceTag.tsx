import { formatAmount } from '../catalog/categories';
import type { CatalogService } from '../catalog/hooks';
import { priceText } from '../catalog/pricing';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';

export function servicePriceText(service: CatalogService, t: Dictionary): string {
  return service.priceKind === 'ON_SITE' || service.amount === null
    ? t.categories.price.onSite
    : priceText(service.priceKind, service.amount, t);
}

export function PriceTag({ service }: { service: CatalogService }) {
  const t = useT();
  const spoken = servicePriceText(service, t);
  const shown = service.amount === null ? '' : formatAmount(service.amount);
  return (
    <>
      <span data-price className="sr-only">
        {spoken}
      </span>
      {service.priceKind === 'ON_SITE' || service.amount === null ? (
        <span
          aria-hidden="true"
          className="flex w-[108px] shrink-0 items-center justify-center rounded-[14px] border border-accent/70 bg-accent/15 px-2 py-1.5 text-center text-[12px] leading-tight font-semibold text-ink"
        >
          {t.categories.price.onSite}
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
