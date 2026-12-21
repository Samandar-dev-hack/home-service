import { Link, useParams, useSearchParams } from 'react-router';
import { categories } from '../catalog/categories';
import { isServiceKey, useCatalog } from '../catalog/hooks';
import { AccentPicker } from '../components/AccentPicker';
import { BackLink, CustomerScreen } from '../components/CustomerScreen';
import { PriceLegend, PriceTag } from '../components/PriceTag';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import NotFound from './NotFound';

export default function CategoryPage() {
  const t = useT();
  const { slug } = useParams();
  const [params] = useSearchParams();
  const urgent = params.get('shoshilinch') === '1';
  const catalog = useCatalog();
  const category = categories.find((c) => c.slug === slug);
  if (!category) {
    return <NotFound />;
  }
  const services = (catalog.data ?? []).filter(
    (service) => service.category === category.slug && isServiceKey(service.key),
  );
  const titleId = `category-${category.slug}`;
  return (
    <CustomerScreen title={t.categories.titles[category.titleKey]}>
      <BackLink to={urgent ? '/mijoz/shoshilinch' : '/mijoz'}>{t.categories.back}</BackLink>
      <h1 id={titleId} className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.categories.titles[category.titleKey]}
      </h1>
      {urgent && (
        <p className="sos-ring rise relative m-0 flex items-center gap-2.5 rounded-[18px] bg-gradient-to-br from-[#dc2626] to-[#a51616] px-4 py-3 text-sm leading-snug font-semibold text-white">
          <span className="flex h-7 shrink-0 items-center rounded-full bg-white/20 px-2.5 text-[13px] font-bold">
            +30%
          </span>
          {t.urgent.banner}
        </p>
      )}
      {catalog.isPending ? (
        <Loading />
      ) : catalog.isError ? (
        <LoadError error={catalog.error} onRetry={() => catalog.refetch()} />
      ) : (
        <ul
          aria-labelledby={titleId}
          className="glass rise m-0 box-border flex list-none flex-col overflow-hidden rounded-[22px] p-0"
        >
          {services.map((service, index) => (
            <li key={service.key} className="border-b border-line last:border-b-0">
              <Link
                to={`/mijoz/buyurtma?xizmat=${service.key}${urgent ? '&shoshilinch=1' : ''}`}
                className="press box-border flex min-h-[76px] w-full items-center gap-3 px-4 py-3 text-left text-ink no-underline transition-colors active:bg-brand-tint/60"
              >
                <span aria-hidden="true" className="w-5 shrink-0 font-mono text-[11px] text-muted">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span data-name className="min-w-0 flex-1 text-[15px] leading-snug font-semibold">
                  {isServiceKey(service.key) && t.categories.services[service.key]}
                </span>
                <PriceTag service={service} urgent={urgent} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PriceLegend />
      <p className="m-0 text-sm leading-snug text-muted">{t.categories.priceNote}</p>
      {services.some((service) => service.priceKind === 'ON_SITE') && (
        <p className="m-0 text-sm leading-snug text-muted">{t.order.feeNote}</p>
      )}
      <AccentPicker />
    </CustomerScreen>
  );
}
