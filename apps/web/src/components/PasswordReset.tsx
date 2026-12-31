import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { FORGOT_PATH } from '../auth/home-path';
import { useResetPassword } from '../auth/hooks';
import { clearWelcome } from '../auth/welcome';
import { useSettings } from '../catalog/hooks';
import { useT } from '../i18n/LanguageProvider';
import { useHomePath } from '../panel/mode';
import type { AuthPhase } from './AuthLayout';
import { Button } from './Button';
import type { PasswordLayout } from './ChangePassword';
import { Field } from './Field';
import { fieldError, FormError } from './FormError';
import { PasswordStrength } from './PasswordStrength';
import { SupportContacts } from './SupportContacts';

const linkClass = 'flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink';

export function ForgotPassword({ Layout }: { Layout: PasswordLayout }) {
  const t = useT();
  const settings = useSettings();
  const bot = settings.data?.telegramBot ?? null;

  return (
    <Layout title={t.reset.title}>
      {settings.isPending ? null : bot ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-base leading-snug">{t.reset.intro}</p>
          <p className="m-0 text-sm leading-snug text-muted">{t.reset.sameNumber}</p>
          <a
            href={`https://t.me/${bot}?start=reset`}
            target="_blank"
            rel="noopener noreferrer"
            className="press sheen box-border flex h-12 w-full items-center justify-center rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
          >
            {t.reset.openTelegram}
          </a>
        </div>
      ) : (
        <p className="m-0 text-base leading-snug">{t.reset.unavailable}</p>
      )}
      <SupportContacts title={bot ? t.reset.noTelegram : t.help.contactTitle} />
      <Link to="/kirish" className={linkClass}>
        {t.reset.backToLogin}
      </Link>
    </Layout>
  );
}

const passwordErrors = ['PASSWORD_SHORT', 'PASSWORD_LONG'];

export function ResetPassword({ Layout }: { Layout: PasswordLayout }) {
  const t = useT();
  const errorId = useId();
  const navigate = useNavigate();
  const home = useHomePath();
  const { token = '' } = useParams();
  const reset = useResetPassword();
  const [password, setPassword] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (reset.isPending || reset.isSuccess) {
      return;
    }
    reset.mutate(
      { token, password },
      {
        onSuccess: ({ user }) => {
          clearWelcome();
          navigate(home(user.role), { replace: true });
        },
      },
    );
  }

  const message = reset.error ? errorText(reset.error, t) : undefined;
  const phase: AuthPhase = reset.isSuccess ? 'done' : reset.isPending ? 'checking' : 'idle';
  const expired = reset.error instanceof ApiError && reset.error.code === 'RESET_INVALID';

  return (
    <Layout
      title={t.reset.newTitle}
      phase={phase}
      status={reset.isSuccess ? t.reset.saved : t.reset.saving}
      shake={reset.isError ? reset.submittedAt : 0}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label={t.password.next}
          name="newPassword"
          type="password"
          autoComplete="new-password"
          revealable
          hint={t.register.passwordHint}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          {...fieldError(reset.error, passwordErrors, errorId)}
        />
        <PasswordStrength password={password} />
        <p className="m-0 text-sm leading-snug text-muted">{t.password.otherDevices}</p>
        <FormError id={errorId} message={message} />
        <Button
          variant="primary"
          type="submit"
          disabled={reset.isPending || reset.isSuccess}
          busy={phase === 'checking'}
          done={phase === 'done'}
        >
          {t.reset.submit}
        </Button>
      </form>
      <Link to={expired ? FORGOT_PATH : '/kirish'} className={linkClass}>
        {expired ? t.reset.newLink : t.reset.backToLogin}
      </Link>
    </Layout>
  );
}
