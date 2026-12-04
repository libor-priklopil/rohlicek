import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEEP_FOR_MS,
  SAVED_KEY,
  isExpired,
  loadBasket,
  saveBasket,
  stillWanted,
} from './savedBasket.js';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

const NOW = 1_000_000_000_000;
const snapshot = (over = {}) => ({
  savedAt: NOW,
  generatedAt: NOW - 5000,
  basket: { items: [{ id: 1 }], missing: [], discovery: [], usedUp: [{ id: 'milk' }], totalOrders: 15 },
  state: new Map([['b:1', { qty: 3, accepted: true, activeId: 1 }]]),
  cartSync: { record: [{ id: 1, want: 3, ours: 3 }], shortfalls: [], confirmed: 1 },
  fulfilled: new Set(['milk']),
  ...over,
});

const saved = (over) => {
  const storage = fakeStorage();
  saveBasket(storage, snapshot(over));
  return storage;
};

describe('saved basket', () => {
  test('comes back with your choices, cart record and fulfilled requests', () => {
    const loaded = loadBasket(saved(), NOW + 1000);
    assert.deepEqual(loaded.basket, snapshot().basket);
    assert.deepEqual(loaded.state.get('b:1'), { qty: 3, accepted: true, activeId: 1 });
    assert.deepEqual(loaded.cartSync, snapshot().cartSync);
    assert.equal(loaded.fulfilled.has('milk'), true);
    assert.equal(loaded.generatedAt, NOW - 5000);
  });

  test('is kept for 30 minutes after the last change', () => {
    assert.equal(KEEP_FOR_MS, 30 * 60 * 1000);
    assert.notEqual(loadBasket(saved(), NOW + KEEP_FOR_MS - 1), null);
    assert.equal(loadBasket(saved(), NOW + KEEP_FOR_MS), null);
  });

  test('measures age from the last change, not from when it was generated', () => {
    const storage = saved({ generatedAt: NOW - 3 * KEEP_FOR_MS });
    assert.notEqual(loadBasket(storage, NOW + 1000), null);
  });

  test('treats a time in the future as unusable (the clock was changed)', () => {
    assert.equal(isExpired(NOW, NOW - 1), true);
    assert.equal(loadBasket(saved(), NOW - 1), null);
  });

  test('ignores nothing saved, damaged data and other versions', () => {
    assert.equal(loadBasket(fakeStorage(), NOW), null);
    const storage = fakeStorage();
    storage.setItem(SAVED_KEY, '{not json');
    assert.equal(loadBasket(storage, NOW), null);
    const old = saved();
    old.setItem(SAVED_KEY, old.getItem(SAVED_KEY).replace(/"version":\d+/, '"version":0'));
    assert.equal(loadBasket(old, NOW), null);
  });

  test('ignores a saved copy with a missing list', () => {
    const storage = saved({ basket: { items: [], missing: [] } });
    assert.equal(loadBasket(storage, NOW), null);
  });

  test('never throws when storage is full, blocked or absent', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
    assert.equal(saveBasket(broken, snapshot()), false);
    assert.equal(loadBasket(broken, NOW), null);
    assert.equal(saveBasket(null, snapshot()), false);
    assert.equal(loadBasket(null, NOW), null);
  });
});

describe('stillWanted', () => {
  const usedUp = [{ id: 'milk' }, { id: 'bread' }, { id: 'tea' }];

  test('keeps cards whose request is waiting or that this basket fulfilled', () => {
    const kept = stillWanted(usedUp, [{ id: 'milk' }], new Set(['tea']));
    assert.deepEqual(kept.map((r) => r.id), ['milk', 'tea']);
  });

  test('keeps a card removed here, so it can still be undone', () => {
    const kept = stillWanted([{ id: 'milk', removed: true }], [], new Set());
    assert.equal(kept.length, 1);
  });
});
