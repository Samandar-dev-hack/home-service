import { useId } from 'react';
import { Link } from 'react-router';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import { useDistricts } from '../catalog/hooks';
import { Button } from '../components/Button';
import { MasterScreen } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { DeleteAccountSection } from '../components/DeleteAccount';
import { HelpLink, PasswordLink } from '../components/HelpLink';
import { LegalLinks } from '../components/LegalLinks';
import { MasterSummary } from '../components/MasterSummary';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { useMasterProfile } from '../master/hooks';
import { PayoutCardForm } from '../components/PayoutCardForm';
import { formatPhone, initialsOf } from '../orders/format';
import { AccentPicker } from '../components/AccentPicker';
import { RatingLine } from '../components/Stars';

const statusTones = {
  PENDING: 'bg-brand-tint text-brand-ink',
  APPROVED: 'bg-ok/15 text-ok',
  REJECTED: 'bg-error/12 text-error',
  SUSPENDED: 'bg-error/12 text-error',
};

export default function MasterProfilePage() {
  const t = useT();
  const me = useMe();
  const profile = useMasterProfile();
  const districts = useDistricts();
  const logout = useLogout();
  const ratingId = useId();
  const user = me.data;

  return (
    <MasterScreen title={t.master.nav.profile} headerLogout={false}>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.master.nav.profile}
      </h1>

      {user && (
        <section className="glass rise box-border flex items-center gap-3.5 rounded-[22px] p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_85%,white)] to-[color-mix(in_srgb,var(--color-brand)_60%,black)] font-display text-xl font-bold text-white">
            {initialsOf(user.fullName)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="m-0 truncate text-lg font-semibold">{user.fullName}</p>
            <p className="m-0 text-base text-muted tabular-nums">{formatPhone(user.phone)}</p>
          </div>
          {profile.data && (
            <span
              className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold ${
                statusTones[profile.data.status]
              }`}
            >
              {t.master.status[profile.data.status]}
            </span>
          )}
        </section>
      )}

      {profile.isPending ? (
        <Loading />
      ) : profile.isError ? (
        <LoadError error={profile.error} onRetry={() => profile.refetch()} />
      ) : (
        <>
          <section
            aria-labelledby={ratingId}
            className="glass rise box-border flex flex-col gap-2 rounded-[22px] p-4"
          >
            <h2 id={ratingId} className="m-0 text-base font-semibold">
              {t.review.ratingTitle}
            </h2>
            <RatingLine rating={profile.data.rating} />
            <Link
              to="/usta/daromad"
              className="flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-ink underline underline-offset-4"
            >
              {t.earnings.title}
            </Link>
          </section>
          <section className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4">
            <h2 className="m-0 text-base font-semibold">{t.master.summary.title}</h2>
            <MasterSummary
              categories={profile.data.categories}
              districtIds={profile.data.districtIds}
              about={profile.data.about}
              appliedAt={profile.data.appliedAt}
              districts={districts.data}
            />
            <Link
              to="/usta/ariza"
              className="press box-border flex h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-5 text-base font-semibold text-brand-ink no-underline"
            >
              {t.master.area.edit}
            </Link>
          </section>
          {profile.data.status === 'APPROVED' && <PayoutCardForm profile={profile.data} />}
        </>
      )}

      <PasswordLink />
      <HelpLink />
      <LegalLinks />
      <AccentPicker />
      <FormError message={logout.error ? errorText(logout.error, t) : undefined} />
      <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
        {t.header.logout}
      </Button>
      <DeleteAccountSection />
    </MasterScreen>
  );
}
