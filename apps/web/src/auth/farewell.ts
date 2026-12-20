const KEY = 'hs.accountDeleted';

export function markAccountDeleted(): void {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    return;
  }
}

export function accountDeletedPending(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function clearAccountDeleted(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
}
