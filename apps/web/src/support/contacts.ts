export type SupportContacts = { phone: string | null; telegram: string | null };

type SupportEnv = { VITE_SUPPORT_PHONE?: string; VITE_SUPPORT_TELEGRAM?: string };

export function supportContacts(env: SupportEnv = import.meta.env): SupportContacts {
  const phone = (env.VITE_SUPPORT_PHONE ?? '').replace(/[\s()-]/g, '');
  const telegram = (env.VITE_SUPPORT_TELEGRAM ?? '').trim().replace(/^@/, '');
  return {
    phone: /^\+?\d{7,15}$/.test(phone) ? phone : null,
    telegram: /^[A-Za-z0-9_]{5,32}$/.test(telegram) ? telegram : null,
  };
}
