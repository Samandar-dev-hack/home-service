export const PERSON_SELECT = { id: true, fullName: true, phone: true, deletedAt: true } as const;

export type Person = { id: number; fullName: string; phone: string | null };

type PersonRow = { id: number; fullName: string; phone: string; deletedAt: Date | null };

export function livePhone(user: { phone: string; deletedAt: Date | null }): string | null {
  return user.deletedAt ? null : user.phone;
}

export function toPerson(user: PersonRow): Person {
  return { id: user.id, fullName: user.fullName, phone: livePhone(user) };
}
