import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadTestEnv } from './load-test-env';

loadTestEnv();
process.env.UPLOAD_DIR = join(tmpdir(), 'home-service-api-test-uploads');
process.env.GEOCODER_URL = 'http://127.0.0.1:9';
process.env.YANDEX_GEOCODER_URL = 'http://127.0.0.1:9';
delete process.env.YANDEX_GEOCODER_KEY;
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_POLLING;
process.env.SUBSCRIPTION_ENABLED = '1';
