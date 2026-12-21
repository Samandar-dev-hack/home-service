import { useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import type { CategorySlug } from '../catalog/categories';
import { useDistricts } from '../catalog/hooks';
import { Button } from '../components/Button';
import { BackLink, Screen } from '../components/CustomerScreen';
import { Dialog } from '../components/Dialog';
import { DistrictChecks } from '../components/DistrictChecks';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { allChecked, checkKeys, noChecks, useCreateMaster, type Checks } from './hooks';
import {
  boxInput,
  boxLabel,
  CategoryChecks,
  CheckBoxes,
  FieldNote,
  legendClass,
  OneTimePassword,
  orderedCategories,
} from './parts';

const MAX_ABOUT = 500;

const fieldOrder = ['name', 'phone', 'categories', 'districts', 'checks'] as const;

type FieldKey = (typeof fieldOrder)[number];

type Problems = Partial<Record<FieldKey, string>>;

const serverFields: Record<string, FieldKey> = {
  NAME_INVALID: 'name',
  PHONE_INVALID: 'phone',
  PHONE_TAKEN: 'phone',
  CATEGORY_INVALID: 'categories',
  DISTRICTS_INVALID: 'districts',
  CHECKS_REQUIRED: 'checks',
};

export function NewMasterPage() {
  const t = useT();
  const ids = useId();
  const navigate = useNavigate();
  const districts = useDistricts();
  const create = useCreateMaster();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [chosen, setChosen] = useState<CategorySlug[]>([]);
  const [places, setPlaces] = useState<number[]>([]);
  const [about, setAbout] = useState('');
  const [checks, setChecks] = useState<Checks>(noChecks);
  const [problems, setProblems] = useState<Problems>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const allRef = useRef<HTMLInputElement>(null);
  const checkRefs = useRef<Partial<Record<keyof Checks, HTMLInputElement | null>>>({}).current;
  const labels = t.panel.newMaster;
  const everyDistrict = districts.data ?? [];
  const allChosen =
    everyDistrict.length > 0 && everyDistrict.every((district) => places.includes(district.id));

  const focusField = (key: FieldKey) => {
    const firstOpenCheck = checkKeys.find((check) => !checks[check]) ?? checkKeys[0];
    const targets: Record<FieldKey, HTMLElement | null | undefined> = {
      name: nameRef.current,
      phone: phoneRef.current,
      categories: categoryRef.current,
      districts: allRef.current,
      checks: checkRefs[firstOpenCheck],
    };
    targets[key]?.focus();
  };

  const clear = (key: FieldKey) => {
    if (problems[key]) {
      setProblems((current) => ({ ...current, [key]: undefined }));
    }
  };

  const validate = (): Problems => {
    const found: Problems = {};
    if (fullName.trim().length < 2) {
      found.name = labels.nameRequired;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      found.phone = t.errors.PHONE_INVALID;
    }
    if (chosen.length === 0) {
      found.categories = t.errors.CATEGORY_INVALID;
    }
    if (places.length === 0) {
      found.districts = t.errors.DISTRICTS_INVALID;
    }
    if (!allChecked(checks)) {
      found.checks = t.errors.CHECKS_REQUIRED;
    }
    return found;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending || create.isSuccess) {
      return;
    }
    const found = validate();
    setProblems(found);
    const first = fieldOrder.find((key) => found[key]);
    if (first) {
      create.reset();
      focusField(first);
      return;
    }
    const text = about.trim();
    create.mutate(
      {
        fullName: fullName.trim(),
        phone: phone.trim(),
        categories: orderedCategories(chosen),
        districtIds: [...places].sort((a, b) => a - b),
        ...(text ? { about: text } : {}),
        checks,
      },
      {
        onError: (error) => {
          const key = error instanceof ApiError ? serverFields[error.code] : undefined;
          if (key) {
            setProblems({ [key]: errorText(error, t) });
            focusField(key);
          }
        },
      },
    );
  };

  const listed = fieldOrder.filter((key) => problems[key]);
  const serverField = create.error instanceof ApiError ? serverFields[create.error.code] : undefined;
  const generalError = create.error && !serverField ? errorText(create.error, t) : undefined;
  const noteId = (key: FieldKey) => `${ids}-${key}-error`;
  const described = (key: FieldKey) => (problems[key] ? noteId(key) : undefined);
  const result = create.data;

  return (
    <Screen title={t.panel.nav.newMaster}>
      <BackLink to="/admin/ustalar">{t.panel.detail.back}</BackLink>
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-[30px] leading-tight font-bold tracking-tight">
          {t.panel.nav.newMaster}
        </h1>
        <p className="m-0 text-base leading-snug text-muted">{labels.lead}</p>
      </div>

      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
          <legend className="sr-only">{labels.person}</legend>
          <div className="glass box-border grid gap-3 rounded-[22px] p-4 sm:grid-cols-2 sm:p-5">
            <div className="flex flex-col gap-1.5">
              <Field
                ref={nameRef}
                label={t.register.fullName}
                name="fullName"
                type="text"
                autoComplete="off"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  clear('name');
                }}
                aria-invalid={problems.name ? true : undefined}
                describedBy={described('name')}
              />
              <FieldNote id={noteId('name')} message={problems.name} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Field
                ref={phoneRef}
                label={t.common.phone}
                name="phone"
                type="tel"
                autoComplete="off"
                placeholder={t.common.phonePlaceholder}
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  clear('phone');
                }}
                aria-invalid={problems.phone ? true : undefined}
                describedBy={described('phone')}
              />
              <FieldNote id={noteId('phone')} message={problems.phone} />
            </div>
          </div>
        </fieldset>

        <fieldset
          aria-describedby={described('categories')}
          className="m-0 flex min-w-0 flex-col border-0 p-0"
        >
          <legend className={legendClass}>{labels.categories}</legend>
          <div className="glass box-border flex flex-col gap-3 rounded-[22px] p-4 sm:p-5">
            <CategoryChecks
              value={chosen}
              firstRef={categoryRef}
              invalid={Boolean(problems.categories)}
              onChange={(next) => {
                setChosen(next);
                clear('categories');
              }}
            />
            <FieldNote id={noteId('categories')} message={problems.categories} />
          </div>
        </fieldset>

        <fieldset
          aria-describedby={described('districts')}
          className="m-0 flex min-w-0 flex-col border-0 p-0"
        >
          <legend className={legendClass}>{labels.districts}</legend>
          {districts.isPending ? (
            <Loading />
          ) : districts.isError ? (
            <LoadError error={districts.error} onRetry={() => districts.refetch()} />
          ) : (
            <div className="glass box-border flex flex-col gap-3 rounded-[22px] p-4 sm:p-5">
              <label className={`${boxLabel} self-start`}>
                <input
                  ref={allRef}
                  type="checkbox"
                  checked={allChosen}
                  aria-invalid={problems.districts ? true : undefined}
                  onChange={() => {
                    setPlaces(allChosen ? [] : everyDistrict.map((district) => district.id));
                    clear('districts');
                  }}
                  className={boxInput}
                />
                {labels.allDistricts}
              </label>
              <DistrictChecks
                districts={districts.data}
                value={places}
                onChange={(next) => {
                  setPlaces(next);
                  clear('districts');
                }}
              />
              <FieldNote id={noteId('districts')} message={problems.districts} />
            </div>
          )}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-about`} className={legendClass}>
            {labels.about}
          </label>
          <textarea
            id={`${ids}-about`}
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            rows={3}
            maxLength={MAX_ABOUT}
            aria-describedby={`${ids}-about-hint`}
            className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface/75 px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
          />
          <p id={`${ids}-about-hint`} className="m-0 flex justify-between gap-3 text-sm text-muted">
            <span>{labels.aboutHint}</span>
            <span className="shrink-0 tabular-nums">
              {about.length}/{MAX_ABOUT}
            </span>
          </p>
        </div>

        <fieldset
          aria-describedby={`${ids}-checks-hint ${described('checks') ?? ''}`.trim()}
          className="m-0 flex min-w-0 flex-col border-0 p-0"
        >
          <legend className={legendClass}>{labels.checks}</legend>
          <div className="box-border flex flex-col gap-3 rounded-[22px] border-2 border-brand-ink/40 bg-brand-tint/60 p-4 sm:p-5">
            <p id={`${ids}-checks-hint`} className="m-0 text-sm leading-snug text-muted">
              {labels.checksHint}
            </p>
            <CheckBoxes
              value={checks}
              refs={checkRefs}
              invalid={Boolean(problems.checks)}
              onChange={(next) => {
                setChecks(next);
                if (allChecked(next)) {
                  clear('checks');
                }
              }}
            />
            <FieldNote id={noteId('checks')} message={problems.checks} />
          </div>
        </fieldset>

        {listed.length > 0 && (
          <div
            role="alert"
            className="box-border flex flex-col gap-1.5 rounded-[18px] border border-error/30 bg-error/10 p-4 text-error"
          >
            <p className="m-0 text-base font-semibold">{labels.problems}</p>
            <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[15px] leading-snug font-medium">
              {listed.map((key) => (
                <li key={key}>{problems[key]}</li>
              ))}
            </ul>
          </div>
        )}
        <FormError message={generalError} />
        <Button
          type="submit"
          variant="primary"
          busy={create.isPending}
          disabled={create.isPending || create.isSuccess}
        >
          {labels.submit}
        </Button>
      </form>

      {result && (
        <Dialog title={labels.created(result.master.fullName)} busy onClose={() => undefined}>
          <OneTimePassword
            password={result.password}
            onDone={() => navigate(`/admin/ustalar/${result.master.userId}`, { replace: true })}
          />
        </Dialog>
      )}
    </Screen>
  );
}
