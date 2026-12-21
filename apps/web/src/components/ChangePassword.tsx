import { useId, useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { errorText } from '../api/errors';
import { useChangePassword, useLogout, useMe } from '../auth/hooks';
import { clearWelcome } from '../auth/welcome';
import { useT } from '../i18n/LanguageProvider';
import { useHomePath } from '../panel/mode';
import type { AuthPhase } from './AuthLayout';
import { Button } from './Button';
import { Field } from './Field';
import { fieldError, FormError } from './FormError';
import { PasswordStrength } from './PasswordStrength';

export type PasswordLayout = ComponentType<{
  title: string;
  children: ReactNode;
  phase?: AuthPhase;
  status?: string;
  shake?: number;
}>;

const currentErrors = ['PASSWORD_WRONG'];
const nextErrors = ['PASSWORD_SHORT', 'PASSWORD_LONG', 'PASSWORD_SAME'];

export function ChangePassword({ Layout }: { Layout: PasswordLayout }) {
  const t = useT();
  const errorId = useId();
  const navigate = useNavigate();
  const home = useHomePath();
  const me = useMe();
  const change = useChangePassword();
  const logout = useLogout();
  const [forced] = useState(() => me.data?.mustChangePassword ?? false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (change.isPending) {
      return;
    }
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: ({ user }) => {
          clearWelcome();
          navigate(home(user.role), { replace: true });
        },
      },
    );
  }

  const failure = change.error ?? logout.error;
  const message = failure ? errorText(failure, t) : undefined;
  const phase: AuthPhase = change.isSuccess ? 'done' : change.isPending ? 'checking' : 'idle';

  return (
    <Layout
      title={forced ? t.password.forcedTitle : t.password.title}
      phase={phase}
      status={change.isSuccess ? t.password.saved : t.password.saving}
      shake={change.isError ? change.submittedAt : 0}
    >
      {forced && <p className="m-0 text-center text-base leading-snug text-muted">{t.password.forcedHint}</p>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label={t.password.current}
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          revealable
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          {...fieldError(change.error, currentErrors, errorId)}
        />
        <Field
          label={t.password.next}
          name="newPassword"
          type="password"
          autoComplete="new-password"
          revealable
          hint={t.register.passwordHint}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          {...fieldError(change.error, nextErrors, errorId)}
        />
        <PasswordStrength password={newPassword} />
        <p className="m-0 text-sm leading-snug text-muted">{t.password.otherDevices}</p>
        <FormError id={errorId} message={message} />
        <Button
          variant="primary"
          type="submit"
          disabled={change.isPending || change.isSuccess}
          busy={phase === 'checking'}
          done={phase === 'done'}
        >
          {t.password.submit}
        </Button>
      </form>
      {forced ? (
        <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
          {t.header.logout}
        </Button>
      ) : (
        me.data && (
          <Link
            to={home(me.data.role)}
            className="flex min-h-11 items-center justify-center text-base font-semibold text-brand-ink"
          >
            {t.categories.back}
          </Link>
        )
      )}
    </Layout>
  );
}
