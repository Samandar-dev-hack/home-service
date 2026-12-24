import { useId, useState, type FormEvent } from 'react';
import { ADDRESS_LIMIT, useAddresses, useCreateAddress, useDeleteAddress } from '../addresses/hooks';
import { errorText } from '../api/errors';
import { useLogout, useMe } from '../auth/hooks';
import { useDistricts } from '../catalog/hooks';
import {
  AddressFields,
  addressProblem,
  emptyAddress,
  toNewAddress,
  type AddressDraft,
  type AddressProblem,
} from '../components/AddressFields';
import { Button } from '../components/Button';
import { CustomerScreen } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { DeleteAccountSection } from '../components/DeleteAccount';
import { HelpLink, PasswordLink } from '../components/HelpLink';
import { LegalLinks } from '../components/LegalLinks';
import { CheckIcon } from '../components/icons';
import { LoadError, Loading } from '../components/QueryState';
import { TelegramSection } from '../components/TelegramSection';
import { useT } from '../i18n/LanguageProvider';
import { addressLine, formatPhone, initialsOf } from '../orders/format';
import { AccentPicker } from '../components/AccentPicker';

export default function ProfilePage() {
  const t = useT();
  const ids = useId();
  const me = useMe();
  const addresses = useAddresses();
  const districts = useDistricts();
  const create = useCreateAddress();
  const remove = useDeleteAddress();
  const logout = useLogout();
  const [draft, setDraft] = useState<AddressDraft>(emptyAddress);
  const [problem, setProblem] = useState<AddressProblem | null>(null);
  const [added, setAdded] = useState(false);
  const user = me.data;
  const saved = addresses.data ?? [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (create.isPending) {
      return;
    }
    setAdded(false);
    const issue = addressProblem(draft);
    setProblem(issue);
    if (issue) {
      return;
    }
    create.mutate(toNewAddress(draft), {
      onSuccess: () => {
        setDraft(emptyAddress);
        setAdded(true);
      },
    });
  };

  return (
    <CustomerScreen title={t.profile.title} headerLogout={false}>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.profile.title}
      </h1>

      {user && (
        <section className="glass rise box-border flex items-center gap-3.5 rounded-[22px] p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_85%,white)] to-[color-mix(in_srgb,var(--color-brand)_60%,black)] font-display text-xl font-bold text-white">
            {initialsOf(user.fullName)}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="m-0 truncate text-lg font-semibold">{user.fullName}</p>
            <p className="m-0 text-base text-muted tabular-nums">{formatPhone(user.phone)}</p>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 id={`${ids}-saved`} className="m-0 font-display text-lg leading-snug font-semibold">
          {t.profile.addresses}
        </h2>
        {addresses.isPending ? (
          <Loading />
        ) : addresses.isError ? (
          <LoadError error={addresses.error} onRetry={() => addresses.refetch()} />
        ) : saved.length === 0 ? (
          <p className="m-0 text-base text-muted">{t.profile.noAddresses}</p>
        ) : (
          <ul
            aria-labelledby={`${ids}-saved`}
            className="glass m-0 box-border flex list-none flex-col overflow-hidden rounded-[22px] p-0"
          >
            {saved.map((address) => {
              const text = addressLine(address, districts.data, t);
              return (
                <li
                  key={address.id}
                  className="flex min-h-14 items-center gap-3 border-b border-line py-2 pr-2 pl-4 last:border-b-0"
                >
                  <span className="min-w-0 flex-1 text-base leading-snug">{text}</span>
                  <button
                    type="button"
                    onClick={() => remove.mutate(address.id)}
                    disabled={remove.isPending && remove.variables === address.id}
                    aria-label={t.profile.remove(text)}
                    className="box-border h-11 shrink-0 rounded-[12px] border border-line bg-surface px-3 text-sm font-semibold text-error disabled:opacity-60"
                  >
                    {t.profile.removeShort}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <FormError message={remove.error ? errorText(remove.error, t) : undefined} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="m-0 font-display text-lg leading-snug font-semibold">{t.profile.addTitle}</h2>
        {saved.length >= ADDRESS_LIMIT ? (
          <p className="m-0 text-base text-muted">{t.errors.ADDRESS_LIMIT}</p>
        ) : (
          <form
            noValidate
            onSubmit={submit}
            className="glass box-border flex flex-col gap-3 rounded-[22px] p-4"
          >
            <AddressFields
              value={draft}
              onChange={(value) => {
                setDraft(value);
                setAdded(false);
                if (problem && !addressProblem(value)) {
                  setProblem(null);
                }
              }}
              districts={districts.data}
              problem={problem}
            />
            <FormError message={create.error ? errorText(create.error, t) : undefined} />
            <Button type="submit" variant="primary" busy={create.isPending} disabled={create.isPending}>
              {t.profile.add}
            </Button>
            <div role="status">
              {added && (
                <p className="pop m-0 flex items-center gap-2 text-sm font-semibold text-ok">
                  <CheckIcon size={16} />
                  {t.profile.added}
                </p>
              )}
            </div>
          </form>
        )}
      </section>

      <TelegramSection />
      <PasswordLink />
      <HelpLink />
      <LegalLinks />
      <AccentPicker />
      <FormError message={logout.error ? errorText(logout.error, t) : undefined} />
      <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
        {t.header.logout}
      </Button>
      <DeleteAccountSection />
    </CustomerScreen>
  );
}
