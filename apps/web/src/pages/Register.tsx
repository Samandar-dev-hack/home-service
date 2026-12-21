import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { errorText } from '../api/errors';
import { useRegister } from '../auth/hooks';
import { nextFor, withNext } from '../auth/next';
import { clearWelcome, markWelcome } from '../auth/welcome';
import { AuthLayout } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { fieldError, FormError } from '../components/FormError';
import { PasswordStrength } from '../components/PasswordStrength';
import { useT } from '../i18n/LanguageProvider';
import { pause } from '../motion';

const nameErrors = ['NAME_INVALID'];
const phoneErrors = ['PHONE_INVALID', 'PHONE_TAKEN'];
const passwordErrors = ['PASSWORD_SHORT', 'PASSWORD_LONG'];

export default function Register() {
  const t = useT();
  const errorId = useId();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [created, setCreated] = useState(false);
  const register = useRegister({
    minMs: 900,
    beforeSession: async (user) => {
      setCreated(true);
      await pause(900);
      if (!nextFor(user.role, next)) {
        markWelcome();
      }
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (register.isPending) {
      return;
    }
    register.mutate(
      { phone, password, fullName },
      {
        onSuccess: ({ user }) => navigate(nextFor(user.role, next) ?? '/salom', { replace: true }),
        onError: clearWelcome,
      },
    );
  }

  const message = register.error ? errorText(register.error, t) : undefined;
  const phase = created ? 'done' : register.isPending ? 'checking' : 'idle';

  return (
    <AuthLayout
      title={t.register.title}
      phase={phase}
      status={created ? t.register.created : t.register.creating}
      shake={register.isError ? register.submittedAt : 0}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label={t.register.fullName}
          name="fullName"
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          {...fieldError(register.error, nameErrors, errorId)}
        />
        <Field
          label={t.common.phone}
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder={t.common.phonePlaceholder}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          {...fieldError(register.error, phoneErrors, errorId)}
        />
        <Field
          label={t.common.password}
          name="password"
          type="password"
          autoComplete="new-password"
          revealable
          hint={t.register.passwordHint}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          {...fieldError(register.error, passwordErrors, errorId)}
        />
        <PasswordStrength password={password} />
        <FormError id={errorId} message={message} />
        <Button
          variant="primary"
          type="submit"
          disabled={register.isPending}
          busy={phase === 'checking'}
          done={phase === 'done'}
        >
          {t.register.submit}
        </Button>
        <p className="m-0 text-center text-sm leading-snug text-muted">
          {t.legal.consent.before}
          <Link to="/shartlar" className="font-semibold text-brand-ink underline underline-offset-2">
            {t.legal.consent.terms}
          </Link>
          {t.legal.consent.middle}
          <Link to="/maxfiylik" className="font-semibold text-brand-ink underline underline-offset-2">
            {t.legal.consent.privacy}
          </Link>
          {t.legal.consent.after}
        </p>
      </form>
      <Link
        to={withNext('/kirish', next)}
        className="flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink"
      >
        {t.register.loginLink}
      </Link>
    </AuthLayout>
  );
}
