import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { fetchRandomAnimalImage } from './pexels.js';

describe('fetchRandomAnimalImage', () => {
  test('throws when no API key is configured', async () => {
    await assert.rejects(() => fetchRandomAnimalImage(null, async () => ({ ok: true, json: async () => ({}) })));
  });

  test('shapes a successful Pexels response into {url, alt, photographer}', async () => {
    const photo = {
      src: { large: 'https://images.pexels.com/photos/1/large.jpg' },
      alt: 'A baby fox',
      photographer: 'Jane Doe',
    };
    const fetchImpl = async () => ({ ok: true, json: async () => ({ photos: [photo] }) });

    const result = await fetchRandomAnimalImage('key', fetchImpl);

    assert.equal(result.url, 'https://images.pexels.com/photos/1/large.jpg');
    assert.equal(result.alt, 'A baby fox');
    assert.equal(result.photographer, 'Jane Doe');
  });

  test('falls back to a generic alt text when Pexels provides none', async () => {
    const photo = { src: { large: 'https://images.pexels.com/photos/2/large.jpg' }, alt: '', photographer: 'X' };
    const fetchImpl = async () => ({ ok: true, json: async () => ({ photos: [photo] }) });

    const result = await fetchRandomAnimalImage('key', fetchImpl);
    assert.equal(result.alt, 'A cute baby animal');
  });

  test('falls back to page 1 when the random page has no results', async () => {
    const fallbackPhoto = { src: { large: 'https://images.pexels.com/photos/3/large.jpg' }, alt: 'A duckling', photographer: 'Y' };
    let callCount = 0;
    const fetchImpl = async (url) => {
      callCount += 1;
      const page = Number(new URL(url).searchParams.get('page'));
      if (page === 1) return { ok: true, json: async () => ({ photos: [fallbackPhoto] }) };
      return { ok: true, json: async () => ({ photos: [] }) };
    };

    const result = await fetchRandomAnimalImage('key', fetchImpl);
    assert.equal(result.url, 'https://images.pexels.com/photos/3/large.jpg');
    assert.ok(callCount >= 1);
  });

  test('throws when the Pexels API responds with an error status', async () => {
    const fetchImpl = async () => ({ ok: false, status: 429 });
    await assert.rejects(() => fetchRandomAnimalImage('key', fetchImpl), /429/);
  });

  test('throws when even the fallback page has no photos', async () => {
    const fetchImpl = async () => ({ ok: true, json: async () => ({ photos: [] }) });
    await assert.rejects(() => fetchRandomAnimalImage('key', fetchImpl), /No animal photos found/);
  });
});
