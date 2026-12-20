import { useId, useRef, useState } from 'react';
import { errorText } from '../api/errors';
import { useT } from '../i18n/LanguageProvider';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { FormError } from './FormError';

const MIN_REASON = 3;
const MAX_REASON = 300;

export function ReasonDialog({
  title,
  label,
  hint,
  confirmLabel,
  closeLabel,
  requiredText,
  optional = false,
  minLength = MIN_REASON,
  maxLength = MAX_REASON,
  tone = 'danger',
  pending,
  error,
  onSubmit,
  onClose,
}: {
  title: string;
  label: string;
  hint?: string;
  confirmLabel: string;
  closeLabel: string;
  requiredText?: string;
  optional?: boolean;
  minLength?: number;
  maxLength?: number;
  tone?: 'danger' | 'primary';
  pending: boolean;
  error: unknown;
  onSubmit: (reason: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ids = useId();
  const [reason, setReason] = useState('');
  const [tooShort, setTooShort] = useState(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  const close = () => {
    if (!pending) {
      onClose();
    }
  };

  const submit = () => {
    if (pending) {
      return;
    }
    const text = reason.trim();
    if (!optional && text.length < minLength) {
      setTooShort(true);
      reasonRef.current?.focus();
      return;
    }
    setTooShort(false);
    onSubmit(text);
  };

  const message = tooShort ? requiredText : error ? errorText(error, t) : undefined;
  const errorId = `${ids}-error`;

  return (
    <Dialog title={title} busy={pending} onClose={onClose} initialFocus={reasonRef}>
      {hint && <p className="m-0 text-base leading-snug text-muted">{hint}</p>}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${ids}-reason`}
          className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
        >
          {label}
        </label>
        <textarea
          ref={reasonRef}
          id={`${ids}-reason`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          maxLength={maxLength}
          aria-invalid={tooShort || undefined}
          aria-describedby={message ? errorId : undefined}
          className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
      </div>
      <FormError id={errorId} message={message} />
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={close} disabled={pending}>
          {closeLabel}
        </Button>
        {tone === 'primary' ? (
          <Button variant="primary" onClick={submit} disabled={pending} busy={pending}>
            {confirmLabel}
          </Button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            className="press box-border flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-0 bg-[#dc2626] px-4 text-base font-semibold text-white disabled:opacity-70"
          >
            {pending && (
              <span
                aria-hidden="true"
                className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
              />
            )}
            {confirmLabel}
          </button>
        )}
      </div>
    </Dialog>
  );
}
