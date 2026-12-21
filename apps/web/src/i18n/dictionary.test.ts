import { describe, expect, it } from 'vitest';
import { dictionaries } from '../testing';
import type { Dictionary } from './index';
import { languages } from './languages';
import { uz } from './uz';

type Leaf = [path: string, value: string];

function leaves(node: unknown, path = ''): Leaf[] {
  if (typeof node === 'string') {
    return [[path, node]];
  }
  if (typeof node === 'function') {
    return [[`${path}()`, String(node('Ali'))]];
  }
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    leaves(value, path ? `${path}.${key}` : key),
  );
}

describe('Dictionary', () => {
  it('accepts a dictionary with the same keys and different strings', () => {
    const other: Dictionary = {
      ...uz,
      common: { ...uz.common, retry: 'Retry' },
      customer: { ...uz.customer, greeting: (name: string) => `Hello, ${name}` },
    };
    expect(other.common.retry).toBe('Retry');
    expect(other.customer.greeting('Ali')).toBe('Hello, Ali');
  });

  it('has a dictionary for each of the six languages, uz first', () => {
    expect(languages.map((language) => language.code)).toEqual(['uz', 'kk', 'ky', 'tg', 'ru', 'en']);
    expect(Object.keys(dictionaries).sort()).toEqual(['en', 'kk', 'ky', 'ru', 'tg', 'uz']);
  });

  it.each(languages.map((language) => language.code))('%s has the same keys as uz', (code) => {
    const paths = (dictionary: Dictionary) => leaves(dictionary).map(([path]) => path);
    expect(paths(dictionaries[code])).toEqual(paths(uz));
  });

  it.each(languages.map((language) => language.code))('%s has no empty text', (code) => {
    for (const [path, value] of leaves(dictionaries[code])) {
      expect(value.trim(), path).not.toBe('');
    }
  });

  it.each(languages.map((language) => language.code))('%s keeps the name in the greeting', (code) => {
    expect(dictionaries[code].customer.greeting('Ali Valiyev')).toContain('Ali Valiyev');
  });

  it.each(languages.map((language) => language.code))('%s never mentions SMS, email or a code', (code) => {
    const dictionary = dictionaries[code];
    expect(Object.keys(dictionary)).not.toContain('code');
    expect(Object.keys(dictionary)).not.toContain('reset');
    for (const [path, value] of leaves(dictionary)) {
      expect(path).not.toMatch(/email|forgot|phoneHint|^errors\.CODE_/i);
      expect(value, path).not.toMatch(/sms|e-?mail|@|почт|пошт/i);
    }
  });

  it('uses the Uzbek texts from the phone sign-in plan', () => {
    expect(uz.login.title).toBe('Kirish');
    expect(uz.login.submit).toBe('Kirish');
    expect(uz.common.phone).toBe('Telefon raqam');
    expect(uz.common.password).toBe('Parol');
    expect(uz.register.submit).toBe("Ro'yxatdan o'tish");
    expect(uz.register.loginLink).toBe('Hisobim bor, kirish');
    expect(uz.register.fullName).toBe('Ism va familiya');
    expect(uz.register.passwordHint).toBe('Kamida 8 ta belgi');
    expect(uz.errors.PHONE_TAKEN).toBe("Bu raqam ro'yxatdan o'tgan");
    expect(uz.errors.BAD_CREDENTIALS).toBe("Telefon yoki parol noto'g'ri");
  });

  it.each(languages.map((language) => language.code))(
    '%s keeps the app name and the phone sample untranslated',
    (code) => {
      expect(dictionaries[code].common.appName).toBe('Home Service');
      expect(dictionaries[code].common.phonePlaceholder).toBe(uz.common.phonePlaceholder);
      expect(dictionaries[code].errors.PHONE_INVALID).toContain(uz.common.phonePlaceholder);
    },
  );
});
