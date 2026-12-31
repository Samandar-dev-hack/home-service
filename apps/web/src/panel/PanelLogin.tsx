import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { errorText } from '../api/errors';
import { FORGOT_PATH } from '../auth/home-path';
import { useLogin } from '../auth/hooks';
import { Button } from '../components/Button';
import { ChangePassword } from '../components/ChangePassword';
import { Field } from '../components/Field';
import { ForgotPassword, ResetPassword } from '../components/PasswordReset';
import { fieldError, FormError } from '../components/FormError';
import { LegalLinks } from '../components/LegalLinks';
import { SupportContacts } from '../components/SupportContacts';
import { useT } from '../i18n/LanguageProvider';
import { appUrl } from './host';
import { useHomePath } from './mode';
import { PanelAuthLayout } from './PanelAuthLayout';

const phoneErrors = ['PHONE_INVALID', 'BAD_CREDENTIALS'];
const passwordErrors = ['PASSWORD_SHORT', 'PASSWORD_LONG', 'BAD_CREDENTIALS'];

export function PanelLogin() {
  const t = useT();
  const errorId = useId();
  const navigate = useNavigate();
  const home = useHomePath();
  const login = useLogin();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (login.isPending) {
      return;
    }
    login.mutate(
      { phone, password },
      { onSuccess: ({ user }) => navigate(home(user.role), { replace: true }) },
    );
  }

  const message = login.error ? errorText(login.error, t) : undefined;

  return (
    <PanelAuthLayout
      title={t.login.title}
      phase={login.isSuccess ? 'done' : login.isPending ? 'checking' : 'idle'}
      status={login.isSuccess ? t.login.verified : t.login.checking}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label={t.common.phone}
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder={t.common.phonePlaceholder}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          {...fieldError(login.error, phoneErrors, errorId)}
        />
        <Field
          label={t.common.password}
          name="password"
          type="password"
          autoComplete="current-password"
          revealable
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          {...fieldError(login.error, passwordErrors, errorId)}
        />
        <FormError id={errorId} message={message} />
        <Button variant="primary" type="submit" disabled={login.isPending} busy={login.isPending}>
          {t.login.submit}
        </Button>
      </form>
      <Link
        to={FORGOT_PATH}
        className="flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink"
      >
        {t.login.forgot}
      </Link>
      <div className="flex flex-col gap-1 border-t border-line pt-4">
        <p className="m-0 text-base font-semibold">{t.panel.login.noAccount}</p>
        <p className="m-0 text-sm leading-snug text-muted">{t.panel.login.noAccountHint}</p>
        <a
          href={appUrl('/royxatdan-otish?rol=usta')}
          className="flex min-h-11 items-center text-base font-semibold text-brand-ink underline underline-offset-2"
        >
          {t.panel.login.signUp}
        </a>
      </div>
      <SupportContacts title={t.help.contactTitle} />
      <LegalLinks />
    </PanelAuthLayout>
  );
}

export function PanelChangePasswordPage() {
  return <ChangePassword Layout={PanelAuthLayout} />;
}

export function PanelForgotPasswordPage() {
  return <ForgotPassword Layout={PanelAuthLayout} />;
}

export function PanelResetPasswordPage() {
  return <ResetPassword Layout={PanelAuthLayout} />;
}
