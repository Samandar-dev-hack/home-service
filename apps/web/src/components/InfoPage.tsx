import { useId, type ReactNode } from 'react';
import { useT } from '../i18n/LanguageProvider';
import { BackLink, Screen } from './CustomerScreen';

export function InfoPage({
  title,
  lead,
  children,
  action,
}: {
  title: string;
  lead: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const t = useT();
  return (
    <Screen title={title} headerLogout={false}>
      <div className="flex lg:hidden">
        <BackLink to="/">{t.categories.back}</BackLink>
      </div>
      <section className="rise relative box-border flex flex-col gap-4 overflow-hidden rounded-[28px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_78%,black)] px-5 py-6 text-on-brand lg:gap-5 lg:rounded-[32px] lg:px-14 lg:py-14">
        <h1 className="m-0 font-display text-[30px] leading-[1.08] font-bold tracking-tight lg:text-[56px] lg:leading-[1.02]">
          {title}
        </h1>
        <p className="m-0 max-w-[40em] text-base leading-snug text-on-brand lg:text-xl lg:leading-relaxed">
          {lead}
        </p>
        {action && <div className="flex flex-wrap gap-3">{action}</div>}
      </section>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">{children}</div>
    </Screen>
  );
}

export function InfoSection({
  title,
  children,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`glass box-border flex flex-col gap-3 rounded-[22px] p-5 lg:rounded-[26px] lg:p-8 ${wide ? 'lg:col-span-2' : ''}`}
    >
      <h2 id={id} className="m-0 font-display text-xl leading-snug font-semibold lg:text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function InfoText({ children }: { children: ReactNode }) {
  return <p className="m-0 text-base leading-relaxed text-ink lg:text-[17px]">{children}</p>;
}

export function InfoList({ items, ordered = false }: { items: readonly string[]; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((item, index) => (
        <li key={item} className="flex gap-3 text-base leading-relaxed lg:text-[17px]">
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-brand-ink"
          >
            {ordered ? index + 1 : '•'}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </Tag>
  );
}
