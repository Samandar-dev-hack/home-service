import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { errorText } from '../api/errors';
import { useDistricts } from '../catalog/hooks';
import { Button } from '../components/Button';
import { BackLink, MasterScreen } from '../components/CustomerScreen';
import { DistrictChecks } from '../components/DistrictChecks';
import { FormError } from '../components/FormError';
import { categoryNames } from '../components/MasterSummary';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { useMasterProfile, useSaveMasterProfile } from '../master/hooks';
import type { MasterProfile } from '../master/types';
import { pause } from '../motion';

const MAX_ABOUT = 500;

function AreaForm({ profile, onSaved }: { profile: MasterProfile; onSaved: () => void }) {
  const t = useT();
  const ids = useId();
  const districts = useDistricts();
  const save = useSaveMasterProfile();
  const [places, setPlaces] = useState<number[]>(profile.districtIds);
  const [about, setAbout] = useState(profile.about);
  const [missing, setMissing] = useState(false);
  const [saved, setSaved] = useState(false);
  const busy = save.isPending || saved;
  const errorId = `${ids}-error`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    if (places.length === 0) {
      setMissing(true);
      return;
    }
    save.mutate(
      { districtIds: [...places].sort((a, b) => a - b), about: about.trim() },
      {
        onSuccess: async () => {
          setSaved(true);
          await pause(600);
          onSaved();
        },
      },
    );
  };

  const message = missing ? t.errors.DISTRICTS_INVALID : save.error ? errorText(save.error, t) : undefined;

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <section
        aria-labelledby={`${ids}-categories`}
        className="glass box-border flex flex-col gap-1 rounded-[22px] p-4"
      >
        <h2 id={`${ids}-categories`} className="m-0 text-sm font-normal text-muted">
          {t.master.area.categories}
        </h2>
        <p className="m-0 font-display text-lg leading-snug font-semibold">
          {profile.categories.length > 0 ? categoryNames(profile.categories, t) : t.master.area.noCategories}
        </p>
        <p className="m-0 text-sm leading-snug text-muted">{t.master.area.categoriesHint}</p>
      </section>

      <fieldset
        aria-describedby={missing ? errorId : undefined}
        className="m-0 flex min-w-0 flex-col border-0 p-0"
      >
        <legend className="mb-3 p-0 font-display text-lg leading-snug font-semibold">
          {t.master.area.districts}
        </legend>
        {districts.isPending ? (
          <Loading />
        ) : districts.isError ? (
          <LoadError error={districts.error} onRetry={() => districts.refetch()} />
        ) : (
          <DistrictChecks
            districts={districts.data}
            value={places}
            onChange={(next) => {
              setPlaces(next);
              setMissing(false);
            }}
          />
        )}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-about`} className="font-display text-lg leading-snug font-semibold">
          {t.master.area.about}
        </label>
        <textarea
          id={`${ids}-about`}
          value={about}
          onChange={(event) => setAbout(event.target.value)}
          rows={4}
          maxLength={MAX_ABOUT}
          aria-describedby={`${ids}-about-hint`}
          className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface/75 px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
        <p id={`${ids}-about-hint`} className="m-0 flex justify-between gap-3 text-sm text-muted">
          <span>{t.master.area.aboutHint}</span>
          <span className="shrink-0 tabular-nums">
            {about.length}/{MAX_ABOUT}
          </span>
        </p>
      </div>

      <FormError id={errorId} message={message} />
      <Button type="submit" variant="primary" busy={save.isPending} done={saved} disabled={busy}>
        {t.master.area.submit}
      </Button>
    </form>
  );
}

export default function MasterApplicationPage() {
  const t = useT();
  const navigate = useNavigate();
  const profile = useMasterProfile();
  return (
    <MasterScreen title={t.master.area.title}>
      <BackLink to="/usta/profil">{t.master.nav.profile}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.master.area.title}
      </h1>
      {profile.isPending ? (
        <Loading />
      ) : profile.isError ? (
        <LoadError error={profile.error} onRetry={() => profile.refetch()} />
      ) : (
        <AreaForm profile={profile.data} onSaved={() => navigate('/usta/profil', { replace: true })} />
      )}
    </MasterScreen>
  );
}
