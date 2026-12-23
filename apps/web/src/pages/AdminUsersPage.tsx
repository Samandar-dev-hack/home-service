import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useAdminUsers, useResetPassword, type AdminUser, type UserRoleTab } from '../admin/hooks';
import { errorText } from '../api/errors';
import { Button } from '../components/Button';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { FilterTabs } from '../components/FilterTabs';
import { Dialog } from '../components/Dialog';
import { FormError } from '../components/FormError';
import { CheckIcon, CloseIcon, KeyIcon, PhoneIcon, SearchIcon } from '../components/icons';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { formatDate, formatPhone, initialsOf } from '../orders/format';

function PasswordDialog({ person, onClose }: { person: AdminUser; onClose: () => void }) {
  const t = useT();
  const reset = useResetPassword();
  const [copied, setCopied] = useState(false);
  const copyRef = useRef<HTMLButtonElement>(null);
  const passwordRef = useRef<HTMLParagraphElement>(null);
  const password = reset.data;

  useEffect(() => {
    if (password) {
      copyRef.current?.focus();
    }
  }, [password]);

  const selectPassword = () => {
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
    if (!password) {
      return;
    }
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      selectPassword();
    }
  };

  return (
    <Dialog
      title={password ? t.admin.users.passwordTitle(person.fullName) : t.admin.users.confirmTitle}
      busy={reset.isPending}
      onClose={onClose}
    >
      {password ? (
        <>
          <p
            ref={passwordRef}
            className="m-0 box-border rounded-[16px] border-2 border-dashed border-brand-ink bg-brand-tint px-4 py-5 text-center font-display text-[30px] leading-tight font-bold tracking-[0.14em] break-all text-ink select-all"
          >
            {password}
          </p>
          <p className="m-0 text-base leading-snug">{t.admin.users.passwordNote}</p>
          <div role="status" className="empty:hidden">
            {copied && (
              <p className="pop m-0 flex items-center gap-2 text-base font-semibold text-ok">
                <CheckIcon size={16} />
                {t.admin.users.copied}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onClose}>
              {t.orders.cancelClose}
            </Button>
            <Button ref={copyRef} variant="primary" onClick={() => void copy()}>
              {t.admin.users.copy}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="m-0 text-base leading-snug">{t.admin.users.confirmText(person.fullName)}</p>
          <FormError message={reset.error ? errorText(reset.error, t) : undefined} />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onClose} disabled={reset.isPending}>
              {t.orders.cancelClose}
            </Button>
            <Button
              variant="primary"
              busy={reset.isPending}
              disabled={reset.isPending}
              onClick={() => reset.mutate(person.id)}
            >
              {t.admin.users.confirm}
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}

const columns = 'lg:grid-cols-[minmax(0,2fr)_110px_minmax(0,1.4fr)_minmax(0,1.2fr)_150px]';

const roleTabs: UserRoleTab[] = ['all', 'CUSTOMER', 'MASTER'];

const SEARCH_DELAY_MS = 300;

function UserCard({ person, onReset }: { person: AdminUser; onReset: (opener: HTMLButtonElement) => void }) {
  const t = useT();
  const id = useId();
  const date = formatDate(person.createdAt, t);
  const tone = person.role === 'MASTER' ? 'bg-accent text-on-accent' : 'bg-brand-tint text-brand-ink';
  return (
    <article
      aria-labelledby={id}
      className={`box-border flex flex-wrap items-center gap-3 max-lg:glass max-lg:rounded-[20px] max-lg:p-4 lg:grid lg:gap-4 lg:px-6 lg:py-3 ${columns}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 lg:contents">
        <div className="flex flex-wrap items-center gap-2 lg:contents">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className={`hidden size-10 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold lg:flex ${tone}`}
            >
              {initialsOf(person.fullName)}
            </span>
            <h2 id={id} className="m-0 truncate text-base leading-snug font-semibold">
              {person.fullName}
            </h2>
          </div>
          <span>
            <span
              className={`inline-flex h-6 items-center rounded-full px-2.5 text-[13px] font-semibold ${tone}`}
            >
              {t.admin.users.roles[person.role]}
            </span>
          </span>
        </div>
        <a
          href={`tel:${person.phone}`}
          className="flex min-h-11 items-center gap-2 self-start text-base font-semibold whitespace-nowrap text-brand-ink tabular-nums no-underline lg:self-auto"
        >
          <span className="lg:hidden">
            <PhoneIcon />
          </span>
          {formatPhone(person.phone)}
        </a>
        <p className="m-0 text-sm text-muted lg:text-[15px]">
          <span className="lg:hidden">{t.admin.users.registered(date)}</span>
          <span className="hidden lg:inline">{date}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={(event) => onReset(event.currentTarget)}
        className="press box-border flex h-11 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-4 text-base font-semibold text-brand-ink lg:h-10 lg:justify-self-end lg:text-sm"
      >
        <KeyIcon size={16} />
        {t.admin.users.newPassword}
      </button>
    </article>
  );
}

export default function AdminUsersPage() {
  const t = useT();
  const ids = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<UserRoleTab>('all');
  const [target, setTarget] = useState<AdminUser | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const users = useAdminUsers(query, role);
  const counts = users.data?.counts;
  const head = t.admin.users.columns;

  useEffect(() => {
    const next = text.trim();
    const timer = window.setTimeout(() => setQuery(next), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setQuery(text.trim());
  };

  const clear = () => {
    setText('');
    setQuery('');
    inputRef.current?.focus();
  };

  return (
    <AdminScreen title={t.admin.users.title}>
      <div className="lg:hidden">
        <BackLink to="/admin">{t.admin.back}</BackLink>
      </div>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight lg:text-[32px]">
        {t.admin.users.title}
      </h1>
      <form
        role="search"
        onSubmit={search}
        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
      >
        <label htmlFor={`${ids}-q`} className="sr-only">
          {t.admin.users.search}
        </label>
        <div className="relative w-full sm:max-w-[560px]">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-brand-ink">
            <SearchIcon size={20} />
          </span>
          <input
            ref={inputRef}
            id={`${ids}-q`}
            type="search"
            value={text}
            placeholder={t.admin.users.search}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
            enterKeyHint="search"
            className="box-border h-[52px] w-full rounded-[16px] border-[1.5px] border-line-strong bg-surface pr-12 pl-12 font-sans text-base text-ink outline-none placeholder:text-muted focus:border-brand-ink focus:ring-4 focus:ring-brand/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {text !== '' && (
            <button
              type="button"
              onClick={clear}
              aria-label={t.admin.users.clear}
              className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-[10px] border-0 bg-line/60 text-muted"
            >
              <CloseIcon size={16} />
            </button>
          )}
        </div>
        {query !== '' && users.data && users.data.users.length > 0 && (
          <p role="status" className="m-0 text-sm font-semibold text-muted">
            {t.admin.users.found(String(counts?.[role] ?? users.data.users.length))}
          </p>
        )}
      </form>
      <FilterTabs
        label={head.role}
        value={role}
        onChange={setRole}
        items={roleTabs.map((key) => ({ key, label: t.admin.users.tabs[key], count: counts?.[key] }))}
      />
      {users.isPending ? (
        <Loading />
      ) : users.isError ? (
        <LoadError error={users.error} onRetry={() => users.refetch()} />
      ) : users.data.users.length === 0 ? (
        <p role="status" className="m-0 text-base text-muted">
          {t.admin.users.empty}
        </p>
      ) : (
        <div className="lg:glass lg:overflow-hidden lg:rounded-[22px]">
          <div
            aria-hidden="true"
            className={`hidden gap-4 border-b border-line px-6 py-3.5 text-[13px] font-semibold text-muted lg:grid ${columns}`}
          >
            <span>{head.name}</span>
            <span>{head.role}</span>
            <span>{head.phone}</span>
            <span>{head.registered}</span>
            <span />
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-line/70">
            {users.data.users.map((person) => (
              <UserCard
                key={person.id}
                person={person}
                onReset={(opener) => {
                  openerRef.current = opener;
                  setTarget(person);
                }}
              />
            ))}
          </div>
        </div>
      )}
      {target && (
        <PasswordDialog
          person={target}
          onClose={() => {
            setTarget(null);
            openerRef.current?.focus();
          }}
        />
      )}
    </AdminScreen>
  );
}
