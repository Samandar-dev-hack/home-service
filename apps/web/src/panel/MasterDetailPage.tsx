import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { useResetPassword, type AdminMaster, type AdminMasterDetail } from '../admin/hooks';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { formatAmount, type CategorySlug } from '../catalog/categories';
import { homePlace, useDistricts, useRegions } from '../catalog/hooks';
import { Button } from '../components/Button';
import { BackLink, Screen } from '../components/CustomerScreen';
import { Dialog } from '../components/Dialog';
import { SUBSCRIPTION_PRICE } from '../components/SubscriptionNotice';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { CheckIcon, WarningIcon } from '../components/icons';
import { categoryNames, districtNames } from '../components/MasterSummary';
import { PersonPhone } from '../components/PersonPhone';
import { LoadError, Loading } from '../components/QueryState';
import { ReasonDialog } from '../components/ReasonDialog';
import { RatingLine } from '../components/Stars';
import { useT } from '../i18n/LanguageProvider';
import { digitsOnly } from '../master/format';
import { formatDate, formatDay } from '../orders/format';
import {
  allChecked,
  masterDocumentUrl,
  noChecks,
  SUBSCRIPTION_AMOUNT_MAX,
  useAddSubscription,
  useMaster,
  useMasterStep,
  useUpdateMaster,
  type Checks,
} from './hooks';
import {
  CategoryChecks,
  CheckBoxes,
  ConfirmDialog,
  MasterStatusChip,
  OneTimePassword,
  orderedCategories,
} from './parts';

type Open = 'edit' | 'password' | 'suspend' | 'resume' | 'approve' | 'reject' | 'subscription';

const outlineButton =
  'press box-border flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-4 text-base font-semibold text-brand-ink';
const dangerButton =
  'press box-border flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-error bg-surface px-4 text-base font-semibold text-error';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="m-0 text-base">{children}</dd>
    </div>
  );
}

function EditDialog({
  master,
  onSaved,
  onClose,
}: {
  master: AdminMaster;
  onSaved: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const ids = useId();
  const update = useUpdateMaster(master.userId);
  const [fullName, setFullName] = useState(master.fullName);
  const [chosen, setChosen] = useState<CategorySlug[]>(master.categories);
  const [problem, setProblem] = useState<'name' | 'categories' | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const errorId = `${ids}-error`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) {
      return;
    }
    const name = fullName.trim();
    if (name.length < 2) {
      setProblem('name');
      nameRef.current?.focus();
      return;
    }
    if (chosen.length === 0) {
      setProblem('categories');
      categoryRef.current?.focus();
      return;
    }
    setProblem(null);
    update.mutate({ fullName: name, categories: orderedCategories(chosen) }, { onSuccess: onSaved });
  };

  const code = update.error instanceof ApiError ? update.error.code : null;
  const nameWrong = problem === 'name' || code === 'NAME_INVALID';
  const categoriesWrong = problem === 'categories' || code === 'CATEGORY_INVALID';
  const message =
    problem === 'name'
      ? t.panel.newMaster.nameRequired
      : problem === 'categories'
        ? t.errors.CATEGORY_INVALID
        : update.error
          ? errorText(update.error, t)
          : undefined;

  return (
    <Dialog title={t.panel.detail.editTitle} busy={update.isPending} onClose={onClose} initialFocus={nameRef}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field
          ref={nameRef}
          label={t.register.fullName}
          name="fullName"
          type="text"
          autoComplete="off"
          value={fullName}
          onChange={(event) => {
            setFullName(event.target.value);
            setProblem(null);
          }}
          aria-invalid={nameWrong ? true : undefined}
          describedBy={nameWrong ? errorId : undefined}
        />
        <fieldset
          aria-describedby={categoriesWrong ? errorId : undefined}
          className="m-0 flex min-w-0 flex-col border-0 p-0"
        >
          <legend className="mb-2 p-0 text-sm font-semibold text-muted">
            {t.panel.newMaster.categories}
          </legend>
          <CategoryChecks
            value={chosen}
            firstRef={categoryRef}
            invalid={categoriesWrong}
            onChange={(next) => {
              setChosen(next);
              setProblem(null);
            }}
          />
        </fieldset>
        <FormError id={errorId} message={message} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>
            {t.orders.cancelClose}
          </Button>
          <Button type="submit" variant="primary" busy={update.isPending} disabled={update.isPending}>
            {t.panel.detail.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ master, onClose }: { master: AdminMaster; onClose: () => void }) {
  const t = useT();
  const reset = useResetPassword();
  const password = reset.data;
  return (
    <Dialog
      title={password ? t.admin.users.passwordTitle(master.fullName) : t.admin.users.confirmTitle}
      busy={reset.isPending || Boolean(password)}
      onClose={onClose}
    >
      {password ? (
        <OneTimePassword password={password} onDone={onClose} />
      ) : (
        <>
          <p className="m-0 text-base leading-snug">{t.admin.users.confirmText(master.fullName)}</p>
          <FormError message={reset.error ? errorText(reset.error, t) : undefined} />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onClose} disabled={reset.isPending}>
              {t.orders.cancelClose}
            </Button>
            <Button
              variant="primary"
              busy={reset.isPending}
              disabled={reset.isPending}
              onClick={() => reset.mutate(master.userId)}
            >
              {t.admin.users.confirm}
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}

function ApproveDialog({
  pending,
  error,
  onApprove,
  onClose,
}: {
  pending: boolean;
  error: unknown;
  onApprove: (checks: Checks) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ids = useId();
  const [checks, setChecks] = useState<Checks>(noChecks);
  const [missing, setMissing] = useState(false);
  const errorId = `${ids}-error`;
  const message = missing ? t.errors.CHECKS_REQUIRED : error ? errorText(error, t) : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) {
      return;
    }
    if (!allChecked(checks)) {
      setMissing(true);
      return;
    }
    onApprove(checks);
  };

  return (
    <Dialog title={t.panel.detail.approveTitle} busy={pending} onClose={onClose}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <fieldset
          aria-describedby={`${ids}-hint ${missing ? errorId : ''}`.trim()}
          className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0"
        >
          <legend className="sr-only">{t.panel.newMaster.checks}</legend>
          <p id={`${ids}-hint`} className="m-0 text-base leading-snug text-muted">
            {t.panel.detail.approveHint}
          </p>
          <CheckBoxes
            value={checks}
            invalid={missing}
            onChange={(next) => {
              setChecks(next);
              if (allChecked(next)) {
                setMissing(false);
              }
            }}
          />
        </fieldset>
        <FormError id={errorId} message={message} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t.orders.cancelClose}
          </Button>
          <Button type="submit" variant="primary" busy={pending} disabled={pending}>
            {t.panel.detail.approve}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function SubscriptionDialog({
  master,
  onDone,
  onClose,
}: {
  master: AdminMasterDetail;
  onDone: (next: AdminMasterDetail) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ids = useId();
  const add = useAddSubscription(master.userId);
  const [amount, setAmount] = useState(String(SUBSCRIPTION_PRICE));
  const [invalid, setInvalid] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const errorId = `${ids}-error`;
  const refused =
    invalid || (add.error instanceof ApiError && add.error.code === 'SUBSCRIPTION_AMOUNT_INVALID');
  const message = invalid
    ? t.errors.SUBSCRIPTION_AMOUNT_INVALID
    : add.error
      ? errorText(add.error, t)
      : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (add.isPending) {
      return;
    }
    const value = Number(amount);
    if (amount === '' || value > SUBSCRIPTION_AMOUNT_MAX) {
      setInvalid(true);
      fieldRef.current?.focus();
      return;
    }
    add.mutate(value, { onSuccess: onDone });
  };

  return (
    <Dialog title={t.subscription.addTitle} busy={add.isPending} onClose={onClose} initialFocus={fieldRef}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p className="m-0 text-base leading-snug font-semibold">{master.fullName}</p>
        <Field
          ref={fieldRef}
          label={t.subscription.amount}
          name="amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={amount ? formatAmount(Number(amount)) : ''}
          onChange={(event) => {
            setAmount(digitsOnly(event.target.value));
            setInvalid(false);
          }}
          hint={t.subscription.amountHint}
          aria-invalid={refused || undefined}
          describedBy={refused ? errorId : undefined}
        />
        <FormError id={errorId} message={message} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose} disabled={add.isPending}>
            {t.orders.cancelClose}
          </Button>
          <Button type="submit" variant="primary" busy={add.isPending} disabled={add.isPending}>
            {t.subscription.enable}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function SubscriptionSection({
  master,
  onAdd,
}: {
  master: AdminMasterDetail;
  onAdd: (event: { currentTarget: HTMLButtonElement }) => void;
}) {
  const t = useT();
  const ids = useId();
  const labels = t.subscription;
  const { active, until } = master.subscription;
  const payments = master.payments ?? [];
  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="glass box-border flex flex-col gap-4 rounded-[22px] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={`${ids}-title`} className="m-0 font-display text-lg leading-snug font-semibold">
            {labels.title}
          </h2>
          <p className={`m-0 text-base font-semibold tabular-nums ${active ? 'text-ok' : 'text-error'}`}>
            {active && until
              ? labels.activeUntil(formatDay(until, t))
              : until
                ? labels.endedOn(formatDay(until, t))
                : labels.none}
          </p>
        </div>
        <button type="button" onClick={onAdd} className={`${outlineButton} sm:w-auto sm:px-6`}>
          {labels.add}
        </button>
      </div>
      <div className="flex flex-col gap-2">
        <h3 id={`${ids}-history`} className="m-0 text-sm font-normal text-muted">
          {labels.history}
        </h3>
        {payments.length === 0 ? (
          <p className="m-0 text-base text-muted">{labels.noPayments}</p>
        ) : (
          <ul aria-labelledby={`${ids}-history`} className="m-0 flex list-none flex-col gap-2 p-0">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="box-border flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-[16px] border border-line bg-surface px-4 py-3"
              >
                <span className="font-display text-lg font-bold tabular-nums">
                  {payment.amount === 0
                    ? labels.free
                    : t.categories.price.fixed(formatAmount(payment.amount))}
                </span>
                <span className="text-base tabular-nums">
                  {labels.period(formatDay(payment.startsAt, t), formatDay(payment.endsAt, t))}
                </span>
                <span className="w-full text-sm text-muted tabular-nums">
                  {formatDate(payment.createdAt, t)}
                  {payment.createdBy && ` · ${labels.by(payment.createdBy)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Details({ master }: { master: AdminMasterDetail }) {
  const t = useT();
  const ids = useId();
  const districts = useDistricts();
  const regions = useRegions();
  const step = useMasterStep(master.userId);
  const [open, setOpen] = useState<Open | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const labels = t.panel.detail;
  const places = districtNames(master.districtIds, districts.data, t);
  const suspended = master.status === 'SUSPENDED';
  const canApprove =
    master.status === 'PENDING' ||
    master.status === 'REJECTED' ||
    (master.status === 'APPROVED' && !master.verifiedAt);

  const show = (dialog: Open) => (event: { currentTarget: HTMLButtonElement }) => {
    openerRef.current = event.currentTarget;
    step.reset();
    setNotice(null);
    setOpen(dialog);
  };

  const refocus = () => {
    const opener = openerRef.current;
    window.setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body && active.isConnected) {
        return;
      }
      (opener?.isConnected ? opener : headingRef.current)?.focus();
    }, 0);
  };

  const close = () => {
    setOpen(null);
    refocus();
  };

  const finish = (text: string) => {
    setOpen(null);
    setNotice(text);
    refocus();
  };

  return (
    <>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="m-0 font-display text-[30px] leading-tight font-bold tracking-tight break-words"
      >
        {master.fullName}
      </h1>

      {suspended && (
        <section
          aria-label={t.master.status.SUSPENDED}
          className="box-border flex items-start gap-3 rounded-[22px] border-2 border-error bg-error/10 p-4 text-ink sm:p-5"
        >
          <span className="mt-0.5 text-error">
            <WarningIcon size={26} />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="m-0 font-display text-xl leading-snug font-bold text-error">
              {master.suspendedAt
                ? labels.suspendedAt(formatDate(master.suspendedAt, t))
                : t.master.status.SUSPENDED}
            </p>
            {master.suspendReason && (
              <p className="m-0 text-base leading-snug break-words whitespace-pre-line">
                <span className="font-semibold">{`${labels.reason}: `}</span>
                {master.suspendReason}
              </p>
            )}
          </div>
        </section>
      )}

      <div role="status" className="empty:hidden">
        {notice && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {notice}
          </p>
        )}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section
          aria-labelledby={`${ids}-summary`}
          className="glass box-border flex flex-col gap-4 rounded-[22px] p-4 sm:p-5"
        >
          <h2 id={`${ids}-summary`} className="m-0 font-display text-lg leading-snug font-semibold">
            {labels.summary}
          </h2>
          <dl className="m-0 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Row label={t.panel.masters.status}>
              <MasterStatusChip status={master.status} />
            </Row>
            <Row label={t.panel.masters.phone}>
              <PersonPhone phone={master.phone} />
            </Row>
            <Row label={t.master.summary.categories}>
              <span className="font-medium">{categoryNames(master.categories, t)}</span>
            </Row>
            <Row label={t.master.summary.districts}>
              <span>{places}</span>
            </Row>
            <Row label={labels.home}>
              {master.appliedAt === null ? (
                <span className="font-medium text-error">{labels.notApplied}</span>
              ) : (
                <span className="break-words">
                  {[
                    homePlace(master.homeRegion, master.homeDistrict, regions.data, t.regions),
                    master.homeAddress ?? '',
                  ]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </span>
              )}
            </Row>
            <Row label={t.panel.masters.rating}>
              <RatingLine rating={master.rating} />
            </Row>
            <Row label={t.panel.masters.activeOrders}>
              <span className="font-display text-xl font-bold tabular-nums">{master.activeOrders}</span>
            </Row>
            <Row label={labels.registered}>
              <span className="tabular-nums">{formatDay(master.createdAt, t)}</span>
            </Row>
            <Row label={t.panel.masters.verified}>
              {master.verifiedAt ? (
                <span className="tabular-nums">{formatDay(master.verifiedAt, t)}</span>
              ) : (
                <span className="font-medium text-error">{t.panel.masters.notVerified}</span>
              )}
            </Row>
          </dl>
          {master.about && (
            <div className="flex flex-col gap-0.5">
              <h3 className="m-0 text-sm font-normal text-muted">{labels.about}</h3>
              <p className="m-0 text-base break-words whitespace-pre-line">{master.about}</p>
            </div>
          )}
          {master.documents.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 id={`${ids}-documents`} className="m-0 text-sm font-normal text-muted">
                {labels.documents}
              </h3>
              <ul
                aria-labelledby={`${ids}-documents`}
                className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-4"
              >
                {master.documents.map((document, index) => {
                  const url = masterDocumentUrl(master.userId, document.id);
                  return (
                    <li
                      key={document.id}
                      className="aspect-square overflow-hidden rounded-[14px] bg-brand-tint"
                    >
                      <a href={url} target="_blank" rel="noopener noreferrer" className="block size-full">
                        <img
                          src={url}
                          alt={labels.document(String(index + 1))}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                        <span className="sr-only">{` (${t.help.newTab})`}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section
          aria-labelledby={`${ids}-actions`}
          className="glass box-border flex flex-col gap-3 rounded-[22px] p-4 sm:p-5"
        >
          <h2 id={`${ids}-actions`} className="m-0 font-display text-lg leading-snug font-semibold">
            {labels.actions}
          </h2>
          {canApprove && (
            <Button variant="primary" onClick={show('approve')}>
              {labels.approve}
            </Button>
          )}
          {master.status === 'PENDING' && (
            <button type="button" onClick={show('reject')} className={dangerButton}>
              {labels.reject}
            </button>
          )}
          <button type="button" onClick={show('edit')} className={outlineButton}>
            {labels.edit}
          </button>
          <button type="button" onClick={show('password')} className={outlineButton}>
            {t.admin.users.newPassword}
          </button>
          {master.status === 'APPROVED' && (
            <button type="button" onClick={show('suspend')} className={dangerButton}>
              {labels.suspend}
            </button>
          )}
          {suspended && (
            <Button variant="primary" onClick={show('resume')}>
              {labels.resume}
            </Button>
          )}
        </section>
      </div>

      {master.subscription.enabled && <SubscriptionSection master={master} onAdd={show('subscription')} />}

      {open === 'subscription' && (
        <SubscriptionDialog
          master={master}
          onDone={(next) =>
            finish(t.subscription.added(next.subscription.until ? formatDay(next.subscription.until, t) : ''))
          }
          onClose={close}
        />
      )}
      {open === 'edit' && <EditDialog master={master} onSaved={() => finish(labels.saved)} onClose={close} />}
      {open === 'password' && <PasswordDialog master={master} onClose={close} />}
      {open === 'suspend' && (
        <ReasonDialog
          title={labels.suspendTitle}
          hint={labels.suspendHint}
          label={labels.suspendReason}
          confirmLabel={labels.suspendConfirm}
          closeLabel={t.orders.cancelClose}
          requiredText={t.errors.REASON_INVALID}
          pending={step.isPending}
          error={step.error}
          onSubmit={(reason) =>
            step.mutate(
              { action: 'suspend', reason },
              { onSuccess: (next) => finish(labels.suspendedDone(next.fullName)) },
            )
          }
          onClose={close}
        />
      )}
      {open === 'resume' && (
        <ConfirmDialog
          title={labels.resumeTitle}
          text={labels.resumeText}
          confirmLabel={labels.resumeConfirm}
          pending={step.isPending}
          error={step.error}
          onConfirm={() =>
            step.mutate(
              { action: 'resume' },
              { onSuccess: (next) => finish(labels.resumedDone(next.fullName)) },
            )
          }
          onClose={close}
        />
      )}
      {open === 'approve' && (
        <ApproveDialog
          pending={step.isPending}
          error={step.error}
          onApprove={(checks) =>
            step.mutate(
              { action: 'approve', checks },
              { onSuccess: (next) => finish(labels.approvedDone(next.fullName)) },
            )
          }
          onClose={close}
        />
      )}
      {open === 'reject' && (
        <ConfirmDialog
          title={labels.rejectTitle}
          text={labels.rejectText}
          confirmLabel={labels.rejectConfirm}
          tone="danger"
          pending={step.isPending}
          error={step.error}
          onConfirm={() =>
            step.mutate(
              { action: 'reject' },
              { onSuccess: (next) => finish(labels.rejectedDone(next.fullName)) },
            )
          }
          onClose={close}
        />
      )}
    </>
  );
}

export function MasterDetailPage() {
  const t = useT();
  const id = Number(useParams().id);
  const master = useMaster(id);
  const valid = Number.isInteger(id) && id > 0;
  const missing = !valid || (master.error instanceof ApiError && master.error.status === 404);
  const title = master.data?.fullName ?? (missing ? t.panel.detail.notFound : t.panel.nav.masters);
  return (
    <Screen title={title} wide>
      <BackLink to="/admin/ustalar">{t.panel.detail.back}</BackLink>
      {missing ? (
        <h1 className="m-0 font-display text-[30px] leading-tight font-bold tracking-tight">
          {t.panel.detail.notFound}
        </h1>
      ) : master.isPending ? (
        <Loading />
      ) : master.isError && !master.data ? (
        <LoadError error={master.error} onRetry={() => master.refetch()} />
      ) : (
        master.data && <Details master={master.data} />
      )}
    </Screen>
  );
}
