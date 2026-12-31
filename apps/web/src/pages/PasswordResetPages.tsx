import { AuthLayout } from '../components/AuthLayout';
import { ForgotPassword, ResetPassword } from '../components/PasswordReset';

export function ForgotPasswordPage() {
  return <ForgotPassword Layout={AuthLayout} />;
}

export function ResetPasswordPage() {
  return <ResetPassword Layout={AuthLayout} />;
}
