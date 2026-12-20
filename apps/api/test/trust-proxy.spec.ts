import type { NestExpressApplication } from '@nestjs/platform-express';
import { createApp } from '../src/app.factory';

function trustSetting(app: NestExpressApplication): unknown {
  return app.getHttpAdapter().getInstance().get('trust proxy');
}

describe('TRUST_PROXY', () => {
  const original = process.env.TRUST_PROXY;

  afterEach(() => {
    if (original === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = original;
  });

  it('trusts the given number of proxy hops so throttling sees the real client address', async () => {
    process.env.TRUST_PROXY = '1';
    const app = (await createApp()) as NestExpressApplication;
    expect(trustSetting(app)).toBe(1);
    await app.close();
  });

  it('trusts no proxy when it is not set', async () => {
    delete process.env.TRUST_PROXY;
    const app = (await createApp()) as NestExpressApplication;
    expect(trustSetting(app)).toBe(false);
    await app.close();
  });

  it('stops the app when it is not a small whole number', async () => {
    for (const value of ['yes', '-1', '1.5', '11']) {
      process.env.TRUST_PROXY = value;
      await expect(createApp()).rejects.toThrow(/TRUST_PROXY/);
    }
  });
});
