import { errorText } from '../api/errors';
import { useLogout } from '../auth/hooks';
import { AccentPicker } from '../components/AccentPicker';
import { Button } from '../components/Button';
import { BackLink, MasterScreen } from '../components/CustomerScreen';
import { DeleteAccountSection } from '../components/DeleteAccount';
import { FormError } from '../components/FormError';
import { PasswordLink } from '../components/HelpLink';
import { LegalLinks } from '../components/LegalLinks';
import { TelegramSection } from '../components/TelegramSection';
import { useT } from '../i18n/LanguageProvider';

export default function MasterSettingsPage() {
  const t = useT();
  const logout = useLogout();
  return (
    <MasterScreen title={t.master.card.settings} headerLogout={false}>
      <BackLink to="/usta/profil">{t.master.nav.profile}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">{t.master.card.settings}</h1>
      <TelegramSection />
      <PasswordLink />
      <AccentPicker />
      <LegalLinks />
      <FormError message={logout.error ? errorText(logout.error, t) : undefined} />
      <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
        {t.header.logout}
      </Button>
      <DeleteAccountSection />
    </MasterScreen>
  );
}
