import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { fetchHistory, toTrips, productRhythms, predictDue } from './predict.js';

const order = (id, day, items = []) => ({ id, orderTime: `${day}T10:00:00.000+0100`, items });
const line = (id, quantity = 1, totalPrice = 10 * quantity) => ({ id, name: `Item ${id}`, quantity, totalPrice });

// `pattern` has one character per trip, oldest first: "x" bought, "." not.
// Each key is a product id.
function tripsFrom(patterns) {
  const length = Object.values(patterns)[0].length;
  return Array.from({ length }, (_, i) => ({
    date: `2026-${String(9 + Math.floor(i / 28)).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    items: new Map(Object.entries(patterns)
      .filter(([, p]) => p[i] === 'x')
      .map(([id]) => [Number(id), { name: `Item ${id}`, quantity: 1, price: 10 }])),
  }));
}

describe('fetchHistory', () => {
  // Serves a few orders per call, newest first, like Rohlik does.
  function paged(all, pageSize, calls = []) {
    return async (name, args) => {
      calls.push(args);
      const inRange = all.filter((o) => o.orderTime.slice(0, 10) >= args.date_from && o.orderTime.slice(0, 10) <= args.date_to);
      return { orders: [...inRange].sort((a, b) => b.orderTime.localeCompare(a.orderTime)).slice(0, pageSize) };
    };
  }
  const now = new Date('2026-12-04T12:00:00Z');

  test('walks back through every page and counts each order once', async () => {
    const all = Array.from({ length: 11 }, (_, i) => order(i + 1, `2026-11-${String(i + 1).padStart(2, '0')}`));
    const got = await fetchHistory(paged(all, 4), now);
    assert.deepEqual(got.map((o) => o.id).sort((a, b) => a - b), all.map((o) => o.id));
  });

  test('asks only for the last three months', async () => {
    const calls = [];
    const got = await fetchHistory(paged([order(1, '2026-11-30'), order(2, '2026-01-01')], 10, calls), now);
    assert.deepEqual(got.map((o) => o.id), [1]);
    assert.equal(calls[0].date_from, '2026-09-04');
    assert.equal(calls[0].date_to, '2026-12-04');
  });

  test('never sends a range that starts and ends on the same day', async () => {
    const calls = [];
    await fetchHistory(paged([order(1, '2026-09-04')], 10, calls), now);
    assert.ok(calls.every((c) => c.date_from !== c.date_to));
  });

  test('copes with no orders', async () => {
    assert.deepEqual(await fetchHistory(async () => ({}), now), []);
  });
});

describe('toTrips', () => {
  test('merges orders from the same day and sorts oldest first', () => {
    const trips = toTrips([
      order(2, '2026-11-30', [line(1, 2)]),
      order(3, '2026-11-30', [line(1, 1), line(2)]),
      order(1, '2026-11-23', [line(2)]),
    ]);
    assert.deepEqual(trips.map((t) => t.date), ['2026-11-23', '2026-11-30']);
    assert.equal(trips[1].items.get(1).quantity, 3);
    assert.equal(trips[1].items.size, 2);
  });
});

describe('productRhythms', () => {
  test('works out the usual gap, how long since, and the usual quantity', () => {
    const [p] = productRhythms(tripsFrom({ 1: 'x.x.x.x.' }));
    assert.equal(p.count, 4);
    assert.equal(p.every, 2);
    assert.equal(p.since, 2); // the next order is the 2nd since it was last bought
    assert.equal(p.medianQty, 1);
    assert.equal(p.lastBought, '2026-09-07');
  });
});

describe('predictDue', () => {
  const ids = (list) => list.map((p) => p.id);

  test('ignores anything bought fewer than three times', () => {
    const { ticked, probable } = predictDue(tripsFrom({ 1: '......x.x.' }));
    assert.deepEqual([...ticked, ...probable], []);
  });

  test('suggests something due on this order or the next, not earlier', () => {
    // every 4th order: bought 2 trips ago is too early, 3 trips ago is "next", 4 is "now"
    const due = (pattern) => predictDue(tripsFrom({ 1: pattern })).probable.length;
    assert.equal(due('x...x...x.'), 0);
    assert.equal(due('x...x...x..'), 1);
    assert.equal(due('x...x...x...'), 1);
  });

  test('drops something not bought for more than twice its usual gap', () => {
    assert.equal(predictDue(tripsFrom({ 1: 'x.x.x.....' })).probable.length, 0);
    assert.equal(predictDue(tripsFrom({ 1: '..x.x.x...' })).probable.length, 1);
  });

  test('ticks what was in at least half the trips and only offers the rest', () => {
    const { ticked, probable } = predictDue(tripsFrom({
      1: 'xxxxxxxxxx',
      2: '.x.x.x.x.x', // exactly half; every 2nd order, so "this one or the next" includes it
      3: '..x..x..x.', // every 3rd, last bought 2 orders ago: due next, but only 3 of 10
    }));
    assert.deepEqual(ids(ticked), [1, 2]);
    assert.deepEqual(ids(probable), [3]);
  });

  test('offers the most often bought first, then the closest to due', () => {
    const { probable } = predictDue(tripsFrom({
      1: '.....x...x..x..', // 3 times
      2: '..x..x..x..x...', // 4 times
      3: '......x...x...x', // 3 times, bought last trip
    }));
    assert.equal(probable[0].id, 2);
  });
});
