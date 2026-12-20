import { describe, expect, it } from 'vitest';
import { nextFor, safeNext, withNext } from './next';

describe('next path after sign-in', () => {
  it('keeps a same-site path with its query', () => {
    expect(safeNext('/mijoz/buyurtma?xizmat=elektrSocket')).toBe('/mijoz/buyurtma?xizmat=elektrSocket');
  });

  it.each([
    null,
    '',
    'mijoz',
    'https://evil.example/mijoz',
    '//evil.example/mijoz',
    '/\\evil.example',
    '/\t/evil.example',
    'javascript:alert(1)',
  ])('rejects %j', (value) => {
    expect(safeNext(value)).toBeNull();
  });

  it("only lets a user continue inside their own role's pages", () => {
    const order = '/mijoz/buyurtma?xizmat=elektrSocket';
    expect(nextFor('CUSTOMER', order)).toBe(order);
    expect(nextFor('CUSTOMER', '/mijoz')).toBe('/mijoz');
    expect(nextFor('MASTER', order)).toBeNull();
    expect(nextFor('ADMIN', order)).toBeNull();
    expect(nextFor('CUSTOMER', '/mijozlar')).toBeNull();
    expect(nextFor('CUSTOMER', '//evil.example/mijoz')).toBeNull();
  });

  it('adds the next path to a link as one encoded parameter', () => {
    expect(withNext('/royxatdan-otish', '/mijoz/buyurtma?xizmat=elektrSocket')).toBe(
      '/royxatdan-otish?next=%2Fmijoz%2Fbuyurtma%3Fxizmat%3DelektrSocket',
    );
    expect(withNext('/kirish', null)).toBe('/kirish');
    expect(withNext('/kirish', '//evil.example')).toBe('/kirish');
  });
});
