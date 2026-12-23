import type { ComponentProps } from 'react';
import { AuthLayout } from '../components/AuthLayout';
import { ChangePassword } from '../components/ChangePassword';

function MemberLayout(props: ComponentProps<typeof AuthLayout>) {
  return <AuthLayout {...props} member />;
}

export default function ChangePasswordPage() {
  return <ChangePassword Layout={MemberLayout} />;
}
