import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';
import { useLanguage } from '../i18n/LanguageProvider';
import { languageByCode, languages, type LanguageCode } from '../i18n/languages';
import { Flag } from './flags';

function ChevronDown() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-muted"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-brand-ink"
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function LanguageSwitcher({ placement = 'down' }: { placement?: 'down' | 'up' }) {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = languageByCode(language);

  useEffect(() => {
    if (!open) {
      return;
    }
    function closeOnOutsidePress(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return;
      }
      setOpen(false);
      if (rootRef.current?.contains(document.activeElement)) {
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutsidePress);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  function choose(code: LanguageCode) {
    setLanguage(code);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function closeWhenFocusLeaves(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (next instanceof Node && !event.currentTarget.contains(next)) {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} onBlur={closeWhenFocusLeaves}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${t.language.label}: ${current.name}`}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="box-border flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] border border-line bg-surface px-2.5 text-sm font-semibold text-ink"
      >
        <Flag code={current.code} />
        <span>{current.short}</span>
        <ChevronDown />
      </button>
      {open && (
        <ul
          id={listId}
          role="list"
          className={`absolute z-10 box-border flex w-52 max-w-full list-none flex-col gap-0.5 rounded-[16px] border border-line bg-surface p-1.5 shadow-lg ${
            placement === 'up' ? 'bottom-full left-0 mb-2' : 'top-full right-0 mt-2'
          }`}
        >
          {languages.map((item) => {
            const selected = item.code === language;
            return (
              <li key={item.code}>
                <button
                  type="button"
                  lang={item.code}
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => choose(item.code)}
                  className={`box-border flex min-h-11 w-full items-center gap-3 rounded-[12px] border-0 px-3 text-left text-base font-medium text-ink ${selected ? 'bg-brand-tint' : 'bg-transparent'}`}
                >
                  <Flag code={item.code} />
                  <span className="flex-1">{item.name}</span>
                  {selected && <Check />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
