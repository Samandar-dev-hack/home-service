import { useId } from 'react';
import { useLanguage } from '../i18n/LanguageProvider';
import { oneDecimal } from '../master/format';
import type { Rating } from '../master/types';
import { StarIcon } from './icons';

const STARS = [1, 2, 3, 4, 5];

export function StarsView({ value, size = 18 }: { value: number; size?: number }) {
  const { language, t } = useLanguage();
  const filled = Math.round(value);
  return (
    <span role="img" aria-label={t.review.stars(oneDecimal(value, language))} className="flex gap-0.5">
      {STARS.map((star) => (
        <span key={star} className={star <= filled ? 'text-accent' : 'text-line-strong'}>
          <StarIcon size={size} filled={star <= filled} />
        </span>
      ))}
    </span>
  );
}

export function StarPicker({
  value,
  onChange,
  labelId,
  invalid,
  describedBy,
}: {
  value: number | null;
  onChange: (stars: number) => void;
  labelId: string;
  invalid: boolean;
  describedBy?: string;
}) {
  const { t } = useLanguage();
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="flex gap-1.5"
    >
      {STARS.map((star) => {
        const on = value !== null && star <= value;
        return (
          <label
            key={star}
            className={`press flex size-12 cursor-pointer items-center justify-center rounded-[14px] border transition-colors duration-200 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-brand ${
              on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface text-line-strong'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              className="sr-only"
            />
            <StarIcon size={28} filled={on} />
            <span className="sr-only">{t.review.star(String(star))}</span>
          </label>
        );
      })}
    </div>
  );
}

export function RatingLine({ rating }: { rating: Rating }) {
  const { language, t } = useLanguage();
  if (rating.average === null || rating.count === 0) {
    return <p className="m-0 text-base text-muted">{t.review.none}</p>;
  }
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <StarsView value={rating.average} size={20} />
      <span aria-hidden="true" className="font-display text-xl font-bold tabular-nums">
        {oneDecimal(rating.average, language)}
      </span>
      <span className="text-sm text-muted">{t.review.count(String(rating.count))}</span>
    </p>
  );
}
