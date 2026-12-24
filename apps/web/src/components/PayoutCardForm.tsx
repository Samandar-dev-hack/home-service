import { useId, useState, type FormEvent } from 'react';
import { errorText } from '../api/errors';
import { useT } from '../i18n/LanguageProvider';
import { useSaveMasterProfile } from '../master/hooks';
import type { MasterProfile } from '../master/types';
import { Button } from './Button';
import { FormError } from './FormError';

const CARD_DIGITS = 16;

function grouped(digits: string): string {
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function PayoutCardForm({ profile }: { profile: MasterProfile }) {
  const t = useT();
  const ids = useId();
  const save = useSaveMasterProfile();
  const [card, setCard] = useState(profile.payoutCard ?? '');
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (card !== '' && card.length !== CARD_DIGITS) {
      setInvalid(true);
      return;
    }
    setSaved(false);
    save.mutate(
      { districtIds: profile.districtIds, about: profile.about, payoutCard: card === '' ? null : card },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <form onSubmit={submit} className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4">
      <h2 className="m-0 text-base font-semibold">
        <label htmlFor={`${ids}-card`}>{t.payment.profileTitle}</label>
      </h2>
      <input
        id={`${ids}-card`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={grouped(card)}
        onChange={(event) => {
          setCard(event.target.value.replace(/\D/g, '').slice(0, CARD_DIGITS));
          setInvalid(false);
          setSaved(false);
        }}
        placeholder="8600 0000 0000 0000"
        aria-describedby={`${ids}-hint`}
        aria-invalid={invalid || undefined}
        className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-4 text-lg font-semibold tracking-wide text-ink tabular-nums outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
      />
      <p id={`${ids}-hint`} className="m-0 text-sm text-muted">
        {t.payment.profileHint}
      </p>
      <FormError
        message={invalid ? t.errors.CARD_INVALID : save.error ? errorText(save.error, t) : undefined}
      />
      <div role="status" className="empty:hidden">
        {saved && <p className="pop m-0 text-base font-semibold text-ok">{t.payment.saved}</p>}
      </div>
      <Button type="submit" variant="outline" busy={save.isPending} disabled={save.isPending}>
        {t.master.area.submit}
      </Button>
    </form>
  );
}
