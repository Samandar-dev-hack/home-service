export type SupportContacts = { phone: string | null; telegram: string | null; mail: string | null };

type SupportEnv = {
  VITE_SUPPORT_PHONE?: string;
  VITE_SUPPORT_TELEGRAM?: string;
  VITE_SUPPORT_EMAIL?: string;
};

const MAIL = /^[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,24}$/;

export function supportContacts(env: SupportEnv = import.meta.env): SupportContacts {
  const phone = (env.VITE_SUPPORT_PHONE ?? '').replace(/[\s()-]/g, '');
  const telegram = (env.VITE_SUPPORT_TELEGRAM ?? '').trim().replace(/^@/, '');
  const mail = (env.VITE_SUPPORT_EMAIL ?? '').trim();
  return {
    phone: /^\+?\d{7,15}$/.test(phone) ? phone : null,
    telegram: /^[A-Za-z0-9_]{5,32}$/.test(telegram) ? telegram : null,
    mail: mail.length <= 254 && MAIL.test(mail) ? mail : null,
  };
}
