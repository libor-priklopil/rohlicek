import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { feedbackUrl } from './feedback.js';

describe('feedbackUrl', () => {
  test('each language gets its own form', () => {
    const en = new URL(feedbackUrl('en', '1.2.0'));
    const cs = new URL(feedbackUrl('cs', '1.2.0'));
    assert.equal(en.origin, 'https://docs.google.com');
    assert.equal(cs.origin, 'https://docs.google.com');
    assert.notEqual(en.pathname, cs.pathname);
  });

  test('the app version is the only thing filled in', () => {
    for (const language of ['en', 'cs']) {
      const url = new URL(feedbackUrl(language, '1.2.0'));
      assert.deepEqual([...url.searchParams], [['usp', 'pp_url'], ['entry.219129871', '1.2.0']]);
    }
  });

  test('without a known version the form opens with nothing filled in', () => {
    assert.equal(new URL(feedbackUrl('en', '')).search, '');
    assert.equal(new URL(feedbackUrl('cs')).search, '');
  });

  test('an unknown language falls back to English', () => {
    assert.equal(feedbackUrl('de', '1.2.0'), feedbackUrl('en', '1.2.0'));
  });
});
