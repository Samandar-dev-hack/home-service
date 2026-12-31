import type { Role } from './types';

export const PASSWORD_PATH = '/yangi-parol';
export const FORGOT_PATH = '/parolni-unutdim';
export const RESET_PATH = '/parolni-tiklash';

export function homePathFor(role: Role): '/mijoz' | '/usta' | '/admin' {
  switch (role) {
    case 'CUSTOMER':
      return '/mijoz';
    case 'MASTER':
      return '/usta';
    case 'ADMIN':
      return '/admin';
  }
}

export function panelHomePathFor(role: Role): '/' | '/usta' | '/admin/ustalar' {
  switch (role) {
    case 'CUSTOMER':
      return '/';
    case 'MASTER':
      return '/usta';
    case 'ADMIN':
      return '/admin/ustalar';
  }
}
