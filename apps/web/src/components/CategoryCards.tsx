import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { categories, type CategorySlug } from '../catalog/categories';
import { useT } from '../i18n/LanguageProvider';
import { CategoryIcon } from './CategoryIcon';
import { Chevron } from './icons';

const cardStyles: Record<CategorySlug, { card: string; subtitle: string; icon: string; chevron: string }> = {
  elektr: {
    card: 'bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]',
    subtitle: 'text-on-brand',
    icon: 'bg-accent text-on-accent',
    chevron: 'text-on-brand',
  },
  santexnika: {
    card: 'glass text-ink',
    subtitle: 'text-muted',
    icon: 'bg-brand-tint text-brand-ink',
    chevron: 'text-brand-ink',
  },
  kafel: {
    card: 'glass text-ink',
    subtitle: 'text-muted',
    icon: 'bg-accent/25 text-ink',
    chevron: 'text-brand-ink',
  },
  eshik: {
    card: 'glass text-ink',
    subtitle: 'text-muted',
    icon: 'bg-brand-tint text-brand-ink',
    chevron: 'text-brand-ink',
  },
  dezinfeksiya: {
    card: 'glass text-ink',
    subtitle: 'text-muted',
    icon: 'bg-ok/15 text-ok',
    chevron: 'text-brand-ink',
  },
  mebel: {
    card: 'glass text-ink',
    subtitle: 'text-muted',
    icon: 'bg-brand-tint text-brand-ink',
    chevron: 'text-brand-ink',
  },
  malyarka: {
    card: 'glass text-ink',
    subtitle: 'text-muted',
    icon: 'bg-accent/25 text-ink',
    chevron: 'text-brand-ink',
  },
};

export function CategoryCards({ urgent = false, offset = 0 }: { urgent?: boolean; offset?: number }) {
  const t = useT();
  return (
    <nav aria-label={t.customer.title} className="flex flex-col gap-3">
      {categories.map((category, index) => {
        const styles = cardStyles[category.slug];
        return (
          <Link
            key={category.slug}
            to={`/mijoz/xizmat/${category.slug}${urgent ? '?shoshilinch=1' : ''}`}
            style={{ '--i': index + offset } as CSSProperties}
            className={`press rise box-border flex min-h-[72px] w-full items-center gap-3.5 rounded-[22px] p-3.5 no-underline ${styles.card}`}
          >
            <span
              className={`flex size-12 shrink-0 items-center justify-center rounded-[14px] ${styles.icon}`}
            >
              <CategoryIcon slug={category.slug} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-display text-lg leading-snug font-semibold">
                {t.categories.titles[category.titleKey]}
              </span>
              <span className={`text-sm leading-snug ${styles.subtitle}`}>
                {t.categories.subtitles[category.subtitleKey]}
              </span>
            </span>
            <Chevron className={styles.chevron} />
          </Link>
        );
      })}
    </nav>
  );
}
