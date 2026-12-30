import { useId, useState, type FormEvent } from 'react';
import { errorText } from '../api/errors';
import { categories, type CategorySlug } from '../catalog/categories';
import { useDistricts } from '../catalog/hooks';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { MasterScreen } from '../components/CustomerScreen';
import { DistrictChecks, toggleItem } from '../components/DistrictChecks';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { CheckIcon } from '../components/icons';
import { PageTitle } from '../components/PageTitle';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { useSendApplication } from '../master/hooks';
import type { MasterProfile } from '../master/types';
import { districtName } from '../orders/format';

const MAX_ABOUT = 500;
const MAX_ADDRESS = 200;
const MIN_ADDRESS = 3;
const STEPS = 2;

type Problem = 'CATEGORY_INVALID' | 'HOME_INVALID' | 'DISTRICTS_INVALID' | null;

export default function MasterApply({ profile }: { profile: MasterProfile }) {
  const t = useT();
  const ids = useId();
  const districts = useDistricts();
  const send = useSendApplication();
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<CategorySlug[]>(profile.categories);
  const [homeDistrictId, setHomeDistrictId] = useState(
    profile.homeDistrictId === null ? '' : String(profile.homeDistrictId),
  );
  const [homeAddress, setHomeAddress] = useState(profile.homeAddress ?? '');
  const [places, setPlaces] = useState<number[]>(profile.districtIds);
  const [about, setAbout] = useState(profile.about);
  const [problem, setProblem] = useState<Problem>(null);
  const errorId = `${ids}-error`;
  const labels = t.master.apply;

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (picked.length === 0) {
      setProblem('CATEGORY_INVALID');
      return;
    }
    setProblem(null);
    setStep(2);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (send.isPending) {
      return;
    }
    const address = homeAddress.trim();
    if (homeDistrictId === '' || address.length < MIN_ADDRESS) {
      setProblem('HOME_INVALID');
      return;
    }
    if (places.length === 0) {
      setProblem('DISTRICTS_INVALID');
      return;
    }
    setProblem(null);
    send.mutate({
      categories: categories.map((category) => category.slug).filter((slug) => picked.includes(slug)),
      homeDistrictId: Number(homeDistrictId),
      homeAddress: address,
      districtIds: [...places].sort((a, b) => a - b),
      about: about.trim(),
    });
  };

  const message = problem ? t.errors[problem] : send.error ? errorText(send.error, t) : undefined;

  return (
    <MasterScreen title={labels.title}>
      <PageTitle>{labels.title}</PageTitle>
      <div className="flex flex-col gap-1">
        <p className="m-0 text-sm font-semibold text-brand-ink">{labels.step(step, STEPS)}</p>
        <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
          {step === 1 ? labels.categoriesTitle : labels.placeTitle}
        </h1>
        <div aria-hidden="true" className="mt-2 grid grid-cols-2 gap-1.5">
          {Array.from({ length: STEPS }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full ${index < step ? 'bg-brand' : 'bg-line'}`}
            />
          ))}
        </div>
      </div>

      {profile.status === 'REJECTED' && step === 1 && (
        <p className="m-0 rounded-[18px] border border-error/30 bg-error/10 p-3.5 text-base leading-snug font-medium text-error">
          {labels.rejected}
        </p>
      )}

      {step === 1 ? (
        <form noValidate onSubmit={next} className="flex flex-col gap-5">
          <fieldset
            aria-describedby={problem ? errorId : `${ids}-hint`}
            className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0"
          >
            <legend className="sr-only">{labels.categoriesTitle}</legend>
            <p id={`${ids}-hint`} className="m-0 text-sm text-muted">
              {labels.categoriesHint}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {categories.map((category) => {
                const on = picked.includes(category.slug);
                return (
                  <label
                    key={category.slug}
                    className={`press relative box-border flex min-h-[112px] cursor-pointer flex-col items-start justify-between gap-2 rounded-[20px] border p-4 transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${
                      on ? 'border-brand bg-brand text-on-brand' : 'glass border-line text-ink'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => {
                        setPicked(toggleItem(picked, category.slug));
                        setProblem(null);
                      }}
                      className="sr-only"
                    />
                    <span className="flex w-full items-center justify-between">
                      <CategoryIcon slug={category.slug} size={26} />
                      {on && <CheckIcon size={16} />}
                    </span>
                    <span className="font-display text-lg leading-tight font-semibold">
                      {t.categories.titles[category.titleKey]}
                    </span>
                    <span className={`text-xs leading-snug ${on ? 'opacity-85' : 'text-muted'}`}>
                      {t.categories.subtitles[category.subtitleKey]}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <FormError id={errorId} message={message} />
          <Button type="submit" variant="primary">
            {labels.next}
          </Button>
        </form>
      ) : districts.isPending ? (
        <Loading />
      ) : districts.isError ? (
        <LoadError error={districts.error} onRetry={() => districts.refetch()} />
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-home`} className="font-display text-lg leading-snug font-semibold">
              {labels.homeDistrict}
            </label>
            <select
              id={`${ids}-home`}
              name="homeDistrictId"
              value={homeDistrictId}
              onChange={(event) => {
                setHomeDistrictId(event.target.value);
                setProblem(null);
              }}
              aria-invalid={(problem === 'HOME_INVALID' && homeDistrictId === '') || undefined}
              aria-describedby={problem === 'HOME_INVALID' ? errorId : undefined}
              className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-3.5 text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
            >
              <option value="">{labels.chooseDistrict}</option>
              {districts.data.map((district) => (
                <option key={district.id} value={String(district.id)}>
                  {districtName(district.id, districts.data, t)}
                </option>
              ))}
            </select>
          </div>
          <Field
            label={labels.homeAddress}
            name="homeAddress"
            value={homeAddress}
            onChange={(event) => {
              setHomeAddress(event.target.value);
              setProblem(null);
            }}
            maxLength={MAX_ADDRESS}
            autoComplete="street-address"
            hint={labels.homeAddressHint}
            aria-invalid={(problem === 'HOME_INVALID' && homeAddress.trim().length < MIN_ADDRESS) || undefined}
            describedBy={problem === 'HOME_INVALID' ? errorId : undefined}
          />
          <fieldset
            aria-describedby={problem === 'DISTRICTS_INVALID' ? errorId : undefined}
            className="m-0 flex min-w-0 flex-col border-0 p-0"
          >
            <legend className="mb-3 p-0 font-display text-lg leading-snug font-semibold">{labels.districts}</legend>
            <DistrictChecks
              districts={districts.data}
              value={places}
              onChange={(value) => {
                setPlaces(value);
                setProblem(null);
              }}
            />
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-about`} className="font-display text-lg leading-snug font-semibold">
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
          <FormError id={errorId} message={message} />
          <div className="grid grid-cols-[auto_1fr] gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setProblem(null);
                setStep(1);
              }}
              disabled={send.isPending}
            >
              {labels.back}
            </Button>
            <Button type="submit" variant="primary" busy={send.isPending} disabled={send.isPending}>
              {labels.submit}
            </Button>
          </div>
        </form>
      )}
    </MasterScreen>
  );
}
