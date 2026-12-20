import { useId, useRef, useState, type FormEvent } from 'react';
import { errorText } from '../api/errors';
import { useDeleteAccount } from '../auth/hooks';
import { useT } from '../i18n/LanguageProvider';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field } from './Field';
import { FormError } from './FormError';

function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const ids = useId();
  const remove = useDeleteAccount();
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const errorId = `${ids}-error`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (remove.isPending) {
      return;
    }
    if (password === '') {
      setMissing(true);
      passwordRef.current?.focus();
      return;
    }
    setMissing(false);
    remove.mutate(password);
  };

  const message = missing
    ? t.account.passwordRequired
    : remove.error
      ? errorText(remove.error, t)
      : undefined;

  return (
    <Dialog
      title={t.account.dialogTitle}
      busy={remove.isPending}
      onClose={onClose}
      initialFocus={passwordRef}
    >
      <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-base leading-snug">
        <li>{t.account.deletedList}</li>
        <li className="text-muted">{t.account.keptList}</li>
      </ul>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field
          ref={passwordRef}
          label={t.common.password}
          name="password"
          type="password"
          autoComplete="current-password"
          revealable
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setMissing(false);
          }}
          aria-invalid={message ? true : undefined}
          describedBy={message ? errorId : undefined}
        />
        <FormError id={errorId} message={message} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose} disabled={remove.isPending}>
            {t.account.keep}
          </Button>
          <button
            type="submit"
            disabled={remove.isPending}
            className="press box-border flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-0 bg-[#dc2626] px-4 text-base font-semibold text-white disabled:opacity-70"
          >
            {remove.isPending && (
              <span
                aria-hidden="true"
                className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
              />
            )}
            {t.account.confirm}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeleteAccountSection() {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-labelledby={id}
      className="box-border flex flex-col gap-3 rounded-[22px] border border-error/30 p-4"
    >
      <h2 id={id} className="m-0 text-base font-semibold">
        {t.account.deleteTitle}
      </h2>
      <p className="m-0 text-sm leading-snug text-muted">{t.account.deleteHint}</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press box-border flex h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-error bg-surface px-4 text-base font-semibold text-error"
      >
        {t.account.deleteButton}
      </button>
      {open && <DeleteAccountDialog onClose={() => setOpen(false)} />}
    </section>
  );
}
