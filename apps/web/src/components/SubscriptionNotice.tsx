import { useId } from 'react';
import { useT } from '../i18n/LanguageProvider';
import type { Subscription } from '../master/types';
import { formatDayMonth } from '../orders/format';
import { formatAmount } from '../catalog/categories';
import { CheckIcon, WarningIcon } from './icons';
import { SupportContacts } from './SupportContacts';

export const SUBSCRIPTION_WARN_DAYS = 3;

export const SUBSCRIPTION_PRICE = 69_000;

export type SubscriptionLevel = 'ok' | 'soon' | 'ended';

export function subscriptionLevel(subscription: Subscription): SubscriptionLevel {
  if (!subscription.active) {
    return 'ended';
  }
  return subscription.daysLeft <= SUBSCRIPTION_WARN_DAYS ? 'soon' : 'ok';
}

export function SubscriptionNotice({ subscription }: { subscription: Subscription | undefined }) {
  const t = useT();
  const id = useId();
  if (!subscription || !subscription.enabled) {
    return null;
  }
  const level = subscriptionLevel(subscription);
  const until = subscription.until ? formatDayMonth(subscription.until, t) : '';
  if (level === 'ok') {
    return (
      <p className="m-0 flex items-center gap-2 text-sm font-medium text-ok">
        <CheckIcon size={16} />
        {t.subscription.until(until)}
      </p>
    );
  }
  if (level === 'soon') {
    return (
      <p
        role="note"
        className="m-0 box-border flex items-start gap-2.5 rounded-[18px] border border-accent/70 bg-accent/15 p-3.5 text-base leading-snug font-medium text-ink"
      >
        <WarningIcon size={20} />
        {t.subscription.soon(String(subscription.daysLeft), until)}
      </p>
    );
  }
  return (
    <>
      <section
        aria-labelledby={id}
        className="box-border flex flex-col gap-2 rounded-[18px] border border-error/40 bg-error/10 p-4 text-ink"
      >
        <h2 id={id} className="m-0 flex items-start gap-2.5 font-display text-lg leading-snug font-semibold">
          <span className="mt-0.5 flex text-error">
            <WarningIcon size={22} />
          </span>
          {t.subscription.endedTitle}
        </h2>
        <p className="m-0 text-base leading-snug font-medium">
          {t.subscription.endedText(formatAmount(SUBSCRIPTION_PRICE))}
        </p>
        <p className="m-0 text-base leading-snug">{t.subscription.ongoing}</p>
      </section>
      <SupportContacts title={t.help.contactTitle} />
    </>
  );
}
