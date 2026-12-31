import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { errorText } from '../api/errors';
import { FORGOT_PATH } from '../auth/home-path';
import { useLogin } from '../auth/hooks';
import { nextFor, withNext } from '../auth/next';
import { clearWelcome, markWelcome } from '../auth/welcome';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { fieldError, FormError } from '../components/FormError';
import { useT } from '../i18n/LanguageProvider';
import { pause } from '../motion';

const phoneErrors = ['PHONE_INVALID', 'BAD_CREDENTIALS'];
const passwordErrors = ['PASSWORD_SHORT', 'PASSWORD_LONG', 'BAD_CREDENTIALS'];

export default function Login() {
  const t = useT();
  const errorId = useId();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [verified, setVerified] = useState(false);
  const login = useLogin({
    minMs: 900,
    beforeSession: async (user) => {
      setVerified(true);
      await pause(900);
      if (!nextFor(user.role, next)) {
        markWelcome();
      }
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (login.isPending) {
      return;
    }
    login.mutate(
      { phone, password },
      {
        onSuccess: ({ user }) => navigate(nextFor(user.role, next) ?? '/salom', { replace: true }),
        onError: clearWelcome,
      },
    );
  }

  const message = login.error ? errorText(login.error, t) : undefined;
  const phase = verified ? 'done' : login.isPending ? 'checking' : 'idle';
  const stillWrong =
    login.isError && login.variables?.phone === phone && login.variables?.password === password;

  return (
    <AuthLayout
      title={t.login.title}
      phase={phase}
      status={verified ? t.login.verified : t.login.checking}
      mood={stillWrong ? 'sad' : undefined}
      shake={login.isError ? login.submittedAt : 0}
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
        <Button
          variant="primary"
          type="submit"
          disabled={login.isPending}
          busy={phase === 'checking'}
          done={phase === 'done'}
        >
          {t.login.submit}
        </Button>
      </form>
      <Link
        to={FORGOT_PATH}
        className="flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink"
      >
        {t.login.forgot}
      </Link>
      <Link
        to={withNext('/royxatdan-otish', next)}
        className="flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink"
      >
        {t.login.registerLink}
      </Link>
    </AuthLayout>
  );
}
