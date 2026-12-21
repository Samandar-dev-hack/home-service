import { AddressInfo } from 'node:net';
import { createServer, IncomingMessage, Server } from 'node:http';
import { chooseGeocoder, NominatimGeocoder, YandexGeocoder, yandexAddress } from '../src/geo/geocoder';
import { matchDistrict, pickStreet } from '../src/geo/place-match';

type Seen = { url: string; userAgent: string | undefined; at: number };

describe('Nominatim geocoder', () => {
  let server: Server;
  let seen: Seen[] = [];
  let answer: { status: number; body: string } = { status: 200, body: '{}' };
  let previousUrl: string | undefined;
  const geocoder = new NominatimGeocoder();

  beforeAll(async () => {
    server = createServer((req: IncomingMessage, res) => {
      seen.push({ url: req.url ?? '', userAgent: req.headers['user-agent'], at: Date.now() });
      res.writeHead(answer.status, { 'Content-Type': 'application/json' });
      res.end(answer.body);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    previousUrl = process.env.GEOCODER_URL;
    process.env.GEOCODER_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  beforeEach(() => {
    seen = [];
    answer = { status: 200, body: '{}' };
  });

  afterAll(async () => {
    process.env.GEOCODER_URL = previousUrl;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('asks the reverse endpoint in Uzbek with our User-Agent and returns the text parts of the address', async () => {
    answer = {
      status: 200,
      body: JSON.stringify({
        place_id: 1,
        address: { road: 'Navoiy', house_number: '5', district: 'Olmazor tumani', bad: 7 },
      }),
    };
    const address = await geocoder.reverse(41.3112, 69.2797);
    expect(address).toEqual({ road: 'Navoiy', house_number: '5', district: 'Olmazor tumani' });
    expect(seen).toHaveLength(1);
    const url = new URL(seen[0].url, 'http://x');
    expect(url.pathname).toBe('/reverse');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      format: 'jsonv2',
      lat: '41.3112',
      lon: '69.2797',
      zoom: '18',
      addressdetails: '1',
      'accept-language': 'uz',
    });
    expect(seen[0].userAgent).toBe('HomeService/0.1 (+https://github.com/Samandar-dev-hack/home-service)');
  });

  it('refuses at once instead of growing the queue when five lookups are already waiting', async () => {
    const calls = Array.from({ length: 6 }, (_, index) => geocoder.reverse(41.3 + index / 1000, 69.2));
    await expect(calls[5]).rejects.toThrow('Geocoder queue is full');
    await Promise.all(calls.slice(0, 5));
    expect(seen).toHaveLength(5);
  }, 15000);

  it('returns an empty address when Nominatim cannot geocode the point', async () => {
    answer = { status: 200, body: JSON.stringify({ error: 'Unable to geocode' }) };
    await expect(geocoder.reverse(0, 0)).resolves.toEqual({});
  });

  it('fails on a non-200 answer or a broken body', async () => {
    answer = { status: 503, body: '{}' };
    await expect(geocoder.reverse(41.3, 69.2)).rejects.toThrow();
    answer = { status: 200, body: 'not json' };
    await expect(geocoder.reverse(41.3, 69.2)).rejects.toThrow();
  });

  it('sends at most one request per second, even when asked in parallel', async () => {
    await Promise.all([
      geocoder.reverse(41.1, 69.1),
      geocoder.reverse(41.2, 69.2),
      geocoder.reverse(41.3, 69.3),
    ]);
    expect(seen).toHaveLength(3);
    expect(seen[1].at - seen[0].at).toBeGreaterThanOrEqual(990);
    expect(seen[2].at - seen[1].at).toBeGreaterThanOrEqual(990);
  });
});

describe('Yandex geocoder', () => {
  let server: Server;
  let seen: string[] = [];
  let answer: { status: number; body: string } = { status: 200, body: '{}' };
  let previousUrl: string | undefined;

  const yandexBody = (components: Array<{ kind: string; name: string }>) =>
    JSON.stringify({
      response: {
        GeoObjectCollection: {
          featureMember: [
            {
              GeoObject: { metaDataProperty: { GeocoderMetaData: { Address: { Components: components } } } },
            },
          ],
        },
      },
    });

  beforeAll(async () => {
    server = createServer((req: IncomingMessage, res) => {
      seen.push(req.url ?? '');
      res.writeHead(answer.status, { 'Content-Type': 'application/json' });
      res.end(answer.body);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    previousUrl = process.env.YANDEX_GEOCODER_URL;
    process.env.YANDEX_GEOCODER_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  beforeEach(() => {
    seen = [];
  });

  afterAll(async () => {
    process.env.YANDEX_GEOCODER_URL = previousUrl;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('asks with the key, longitude first, and turns districts and the street into our address fields', async () => {
    answer = {
      status: 200,
      body: yandexBody([
        { kind: 'country', name: 'Узбекистан' },
        { kind: 'locality', name: 'Ташкент' },
        { kind: 'district', name: 'Юнусабадский район' },
        { kind: 'district', name: 'массив Юнусабад' },
        { kind: 'street', name: 'улица Амира Темура' },
        { kind: 'house', name: '1' },
      ]),
    };
    const geocoder = new YandexGeocoder('test-key');
    expect(geocoder.source).toBe('yandex');
    const address = await geocoder.reverse(41.3647, 69.287);
    expect(address).toEqual({
      district: 'Юнусабадский район',
      suburb: 'массив Юнусабад',
      road: 'улица Амира Темура',
    });
    const url = new URL(seen[0], 'http://x');
    expect(url.pathname).toBe('/1.x/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      apikey: 'test-key',
      geocode: '69.287,41.3647',
      format: 'json',
      lang: 'ru_RU',
      kind: 'house',
      results: '1',
    });
    expect(matchDistrict(address)).toBe('yunusobod');
    expect(pickStreet(address)).toBe('улица Амира Темура');
  });

  it('uses the second district as the street when there is no street, and never the house', () => {
    const address = yandexAddress(
      JSON.parse(
        yandexBody([
          { kind: 'district', name: 'Чиланзарский район' },
          { kind: 'district', name: 'квартал Чиланзар-9' },
          { kind: 'house', name: '3' },
        ]),
      ),
    );
    expect(matchDistrict(address)).toBe('chilonzor');
    expect(pickStreet(address)).toBe('квартал Чиланзар-9');
    expect(Object.values(address)).not.toContain('3');
  });

  it('returns an empty address for an empty or strange answer and fails on a non-200 answer', async () => {
    expect(yandexAddress({})).toEqual({});
    expect(yandexAddress({ response: { GeoObjectCollection: { featureMember: [] } } })).toEqual({});
    answer = { status: 403, body: '{"message":"Invalid api key"}' };
    await expect(new YandexGeocoder('bad').reverse(41.3, 69.2)).rejects.toThrow('403');
  });

  it('is chosen only when a key is configured', () => {
    const previousKey = process.env.YANDEX_GEOCODER_KEY;
    try {
      process.env.YANDEX_GEOCODER_KEY = '  ';
      expect(chooseGeocoder().source).toBe('osm');
      process.env.YANDEX_GEOCODER_KEY = 'real-key';
      expect(chooseGeocoder().source).toBe('yandex');
    } finally {
      if (previousKey === undefined) delete process.env.YANDEX_GEOCODER_KEY;
      else process.env.YANDEX_GEOCODER_KEY = previousKey;
    }
  });
});
