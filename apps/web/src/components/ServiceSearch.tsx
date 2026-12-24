import { useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { withNext } from '../auth/next';
import type { Role } from '../auth/types';
import { categories } from '../catalog/categories';
import { isServiceKey, useCatalog } from '../catalog/hooks';
import { useT } from '../i18n/LanguageProvider';
import { LoadError } from './QueryState';

export function ServiceSearch({ role }: { role: Role | undefined }) {
  const t = useT();
  const catalog = useCatalog();
  const navigate = useNavigate();
  const id = useId();
  const [key, setKey] = useState('');
  const [missing, setMissing] = useState(false);
  const services = catalog.data ?? [];
  const field = useRef<HTMLSelectElement>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!key) {
      setMissing(true);
      field.current?.focus();
      return;
    }
    const order = `/mijoz/buyurtma?xizmat=${key}`;
    navigate(role === 'CUSTOMER' ? order : withNext('/royxatdan-otish', order));
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex max-w-[980px] flex-wrap items-stretch gap-2 rounded-[22px] bg-surface p-2.5 text-ink shadow-[0_30px_60px_-20px_rgb(5_20_70/0.55)]"
    >
      <div className="flex min-w-[280px] flex-[2_1_320px] flex-col gap-0.5 rounded-[14px] px-4 py-2.5">
        <label htmlFor={id} className="text-[13px] font-semibold text-muted">
          {t.site.home.searchService}
        </label>
        <select
          ref={field}
          id={id}
          value={key}
          aria-invalid={missing ? 'true' : undefined}
          aria-describedby={missing ? `${id}-error` : undefined}
          onChange={(event) => {
            setKey(event.target.value);
            setMissing(false);
          }}
          className="h-8 border-0 bg-transparent p-0 font-sans text-[17px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <option value="">{t.site.home.searchPlaceholder}</option>
          {categories.map((category) => (
            <optgroup key={category.slug} label={t.categories.titles[category.titleKey]}>
              {services
                .filter((service) => service.category === category.slug && isServiceKey(service.key))
                .map((service) => (
                  <option key={service.key} value={service.key}>
                    {isServiceKey(service.key) ? t.categories.services[service.key] : service.key}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        {catalog.isError && (
          <div className="pt-2">
            <LoadError error={catalog.error} onRetry={() => catalog.refetch()} />
          </div>
        )}
        {missing && (
          <p id={`${id}-error`} role="alert" className="m-0 text-sm font-semibold text-error">
            {t.site.home.searchMissing}
          </p>
        )}
      </div>
      <button
        type="submit"
        className="press min-h-16 flex-none rounded-[14px] border-0 bg-accent px-8 font-sans text-[17px] font-bold text-on-accent"
      >
        {t.site.home.searchSubmit}
      </button>
    </form>
  );
}
