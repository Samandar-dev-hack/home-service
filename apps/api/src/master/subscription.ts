export const SUBSCRIPTION_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export type SubscriptionView = { until: string | null; active: boolean; daysLeft: number };

export function isSubscribed(until: Date | null, now = new Date()): boolean {
  return until !== null && until.getTime() > now.getTime();
}

export function subscriptionView(until: Date | null, now = new Date()): SubscriptionView {
  const active = isSubscribed(until, now);
  return {
    until: until ? until.toISOString() : null,
    active,
    daysLeft: active && until ? Math.ceil((until.getTime() - now.getTime()) / DAY_MS) : 0,
  };
}

export function extendFrom(until: Date | null, now: Date): { startsAt: Date; endsAt: Date } {
  const startsAt = isSubscribed(until, now) && until ? until : now;
  return { startsAt, endsAt: new Date(startsAt.getTime() + SUBSCRIPTION_DAYS * DAY_MS) };
}
