import { useId } from 'react';
import { Link } from 'react-router';
import { priceText } from '../catalog/pricing';
import { useT } from '../i18n/LanguageProvider';
import type { MasterDebt } from '../master/types';
import { WarningIcon } from './icons';
import { SupportContacts } from './SupportContacts';

export type DebtLevel = 'none' | 'warn' | 'blocked';

export function debtLevel(debt: MasterDebt | undefined): DebtLevel {
  if (!debt) {
    return 'none';
  }
  if (debt.blocked) {
    return 'blocked';
  }
  return debt.amount * 10 >= debt.limit * 7 ? 'warn' : 'none';
}

export function DebtNotice({ debt, link = true }: { debt: MasterDebt | undefined; link?: boolean }) {
  const t = useT();
  const id = useId();
  const level = debtLevel(debt);
  if (!debt || level === 'none') {
    return null;
  }
  const amount = priceText('FIXED', debt.amount, t);
  const limit = priceText('FIXED', debt.limit, t);
  if (level === 'warn') {
    return (
      <div
        role="note"
        className="box-border flex items-start gap-2.5 rounded-[18px] border border-accent/70 bg-accent/15 p-3.5 text-ink"
      >
        <WarningIcon size={20} />
        <div className="flex min-w-0 flex-col">
          <p className="m-0 text-base leading-snug font-medium">{t.debt.warn(amount, limit)}</p>
          {link && (
            <Link
              to="/usta/daromad"
              className="flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-ink underline underline-offset-4"
            >
              {t.debt.toEarnings}
            </Link>
          )}
        </div>
      </div>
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
          {t.debt.blockedTitle(amount, limit)}
        </h2>
        <p className="m-0 text-base leading-snug font-medium">{t.debt.blockedText}</p>
        <p className="m-0 text-base leading-snug">{t.debt.howToPay}</p>
      </section>
      <SupportContacts title={t.help.contactTitle} />
    </>
  );
}
