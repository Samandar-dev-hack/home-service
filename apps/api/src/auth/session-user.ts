import { MasterProfile, MasterStatus, Role, User } from '@prisma/client';

export type SessionUser = {
  id: number;
  phone: string;
  fullName: string;
  role: Role;
  masterStatus: MasterStatus | null;
  mustChangePassword: boolean;
};

export function toSessionUser(user: User & { masterProfile: MasterProfile | null }): SessionUser {
  return {
    id: user.id,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    masterStatus: user.masterProfile?.status ?? null,
    mustChangePassword: user.mustChangePassword,
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}
