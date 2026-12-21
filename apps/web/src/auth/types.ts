export type Role = 'CUSTOMER' | 'MASTER' | 'ADMIN';

export type MasterStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type SessionUser = {
  id: number;
  phone: string;
  fullName: string;
  role: Role;
  masterStatus: MasterStatus | null;
  mustChangePassword: boolean;
};
