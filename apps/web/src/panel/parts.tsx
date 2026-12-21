import { useRef, useState, type ReactNode, type Ref } from 'react';
import { errorText } from '../api/errors';
import type { MasterStatus } from '../auth/types';
import { categories, type CategorySlug } from '../catalog/categories';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { toggleItem } from '../components/DistrictChecks';
import { FormError } from '../components/FormError';
import { CheckIcon, CopyIcon } from '../components/icons';
import { useT } from '../i18n/LanguageProvider';
import { checkKeys, type Checks } from './hooks';

const statusTones: Record<MasterStatus, string> = {
  PENDING: 'bg-accent text-on-accent',
  APPROVED: 'bg-ok/15 text-ok',
  REJECTED: 'bg-error/12 text-error',
  SUSPENDED: 'bg-ink text-surface',
};

export function MasterStatusChip({ status }: { status: MasterStatus }) {
  const t = useT();
  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[13px] leading-none font-semibold whitespace-nowrap ${statusTones[status]}`}
    >
      {t.master.status[status]}
    </span>
  );
}

export const legendClass = 'mb-3 p-0 font-display text-lg leading-snug font-semibold';

export const boxLabel =
  'box-border flex min-h-12 cursor-pointer items-center gap-3 rounded-[14px] border border-line bg-surface/75 px-3.5 py-2 text-base leading-snug font-semibold has-[:checked]:border-brand-ink has-[:checked]:bg-brand-tint has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand';

export const boxInput = 'size-5 shrink-0 accent-brand';

export function FieldNote({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="m-0 text-sm font-medium text-error">
      {message}
    </p>
  );
}

export function CategoryChecks({
  value,
  onChange,
  invalid = false,
  firstRef,
}: {
  value: CategorySlug[];
  onChange: (next: CategorySlug[]) => void;
  invalid?: boolean;
  firstRef?: Ref<HTMLInputElement>;
}) {
  const t = useT();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {categories.map((category, index) => (
        <label key={category.slug} className={boxLabel}>
          <input
            ref={index === 0 ? firstRef : undefined}
            type="checkbox"
            checked={value.includes(category.slug)}
            aria-invalid={invalid || undefined}
            onChange={() => onChange(toggleItem(value, category.slug))}
            className={boxInput}
          />
          {t.categories.titles[category.titleKey]}
        </label>
      ))}
    </div>
  );
}

export function orderedCategories(chosen: CategorySlug[]): CategorySlug[] {
  return categories.map((category) => category.slug).filter((slug) => chosen.includes(slug));
}

export function CheckBoxes({
  value,
  onChange,
  invalid = false,
  refs,
}: {
  value: Checks;
  onChange: (next: Checks) => void;
  invalid?: boolean;
  refs?: Partial<Record<keyof Checks, HTMLInputElement | null>>;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      {checkKeys.map((key) => (
        <label key={key} className={boxLabel}>
          <input
            ref={(node) => {
              if (refs) {
                refs[key] = node;
              }
            }}
            type="checkbox"
            checked={value[key]}
            aria-required="true"
            aria-invalid={(invalid && !value[key]) || undefined}
            onChange={() => onChange({ ...value, [key]: !value[key] })}
            className={boxInput}
          />
          {t.panel.newMaster[key]}
        </label>
      ))}
    </div>
  );
}

export function OneTimePassword({ password, onDone }: { password: string; onDone: () => void }) {
  const t = useT();
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const passwordRef = useRef<HTMLParagraphElement>(null);

  const select = () => {
    const node = passwordRef.current;
    const selection = window.getSelection();
    if (!node || !selection) {
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied('yes');
    } catch {
      select();
      setCopied('failed');
    }
  };

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <p className="m-0 text-sm font-semibold text-muted">{t.panel.secret.label}</p>
        <p
          ref={passwordRef}
          className="m-0 box-border rounded-[16px] border-2 border-dashed border-brand-ink bg-brand-tint px-4 py-5 text-center font-mono text-[32px] leading-tight font-bold tracking-[0.12em] break-all text-ink select-all"
        >
          {password}
        </p>
      </div>
      <p className="m-0 text-base leading-snug">{t.panel.secret.note}</p>
      <div role="status" className="empty:hidden">
        {copied === 'yes' && (
          <p className="pop m-0 flex items-center gap-2 text-base font-semibold text-ok">
            <CheckIcon size={16} />
            {t.admin.users.copied}
          </p>
        )}
        {copied === 'failed' && (
          <p className="m-0 text-base font-medium text-error">{t.panel.secret.copyFailed}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={() => void copy()}>
          <CopyIcon size={18} />
          {t.admin.users.copy}
        </Button>
        <Button variant="primary" onClick={onDone}>
          {t.panel.secret.done}
        </Button>
      </div>
    </>
  );
}

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  tone = 'primary',
  pending,
  error,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  pending: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <Dialog title={title} busy={pending} onClose={onClose}>
      <p className="m-0 text-base leading-snug">{text}</p>
      {children}
      <FormError message={error ? errorText(error, t) : undefined} />
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          {t.orders.cancelClose}
        </Button>
        {tone === 'danger' ? (
          <button
            type="button"
            onClick={onConfirm}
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
        ) : (
          <Button variant="primary" onClick={onConfirm} busy={pending} disabled={pending}>
            {confirmLabel}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
