import { useId } from 'react';
import { useT } from '../i18n/LanguageProvider';
import { formatDate } from '../orders/format';
import type { OrderReview } from '../orders/types';
import { StarsView } from './Stars';

export function ReviewCard({
  title,
  review,
  author,
}: {
  title: string;
  review: OrderReview;
  author?: string;
}) {
  const t = useT();
  const id = useId();
  return (
    <section aria-labelledby={id} className="glass box-border flex flex-col gap-2.5 rounded-[22px] p-4">
      <h2 id={id} className="m-0 text-base font-semibold">
        {title}
      </h2>
      <StarsView value={review.stars} size={22} />
      {review.comment && <p className="m-0 text-base break-words whitespace-pre-line">{review.comment}</p>}
      <p className="m-0 text-sm text-muted">
        {author ? `${author} · ` : ''}
        <span className="tabular-nums">{formatDate(review.createdAt, t)}</span>
      </p>
    </section>
  );
}
