import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { checkCart, parseCartQuantities, planCartChanges, requestsFulfilled, sumByProduct, syncCart } from './cart.js';

// A stand-in for the Rohlik cart. `add` is additive, `update` sets the quantity.
function fakeCart(initial = {}, { refuse = [] } = {}) {
  const cart = new Map(Object.entries(initial).map(([id, q]) => [Number(id), q]));
  const calls = [];
  const callTool = async (name, args) => {
    calls.push(name);
    if (name === 'get_cart') {
      const items = Object.fromEntries([...cart].map(([productId, quantity]) => [productId, { productId, quantity }]));
      return { status: 200, success: true, data: { items } };
    }
    if (name === 'add_items_to_cart') {
      for (const { productId, quantity } of args.items) {
        if (!refuse.includes(productId)) cart.set(productId, (cart.get(productId) ?? 0) + quantity);
      }
    }
    if (name === 'update_cart_item') {
      if (args.quantity === 0) cart.delete(args.product_id);
      else cart.set(args.product_id, args.quantity);
    }
    return { success: true };
  };
  return { cart, calls, callTool, contents: () => Object.fromEntries(cart) };
}

const sync = (shop, items, previous) => syncCart({ items, previous, callTool: shop.callTool });

describe('parseCartQuantities', () => {
  test('reads quantities keyed by product', () => {
    const q = parseCartQuantities({ data: { items: { 5: { productId: 5, quantity: 3 } } } });
    assert.deepEqual([...q], [[5, 3]]);
  });

  test('treats an empty cart as empty', () => {
    assert.equal(parseCartQuantities({ data: { items: {} } }).size, 0);
  });

  test('refuses to guess when the cart cannot be read', () => {
    assert.throws(() => parseCartQuantities('error'), /Could not read/);
    assert.throws(() => parseCartQuantities({ success: false, data: {} }), /Could not read/);
  });
});

describe('sumByProduct', () => {
  test('adds up the same product picked twice and drops zero quantities', () => {
    assert.deepEqual([...sumByProduct([{ id: 1, qty: 1 }, { id: 1, qty: 2 }, { id: 2, qty: 0 }])], [[1, 3]]);
  });
});

describe('planCartChanges', () => {
  test('does nothing when the cart already matches', () => {
    const { changes } = planCartChanges(new Map([[1, 2]]), [{ id: 1, want: 2, ours: 2 }], new Map([[1, 2]]));
    assert.deepEqual(changes, []);
  });

  test('repeating a reduction that already went through does not remove more', () => {
    // Cart is already at 1, but the record still says we last wanted 2.
    const { changes } = planCartChanges(new Map([[1, 1]]), [{ id: 1, want: 2, ours: 2 }], new Map([[1, 1]]));
    assert.deepEqual(changes, []);
  });
});

describe('syncCart', () => {
  test('first click adds the selection to an empty cart', async () => {
    const shop = fakeCart();
    const result = await sync(shop, [{ id: 1, qty: 2 }, { id: 2, qty: 1 }]);
    assert.deepEqual(shop.contents(), { 1: 2, 2: 1 });
    assert.deepEqual(result.landedIds, [1, 2]);
    assert.equal(result.changed, 2);
  });

  test('clicking again with the same selection changes nothing', async () => {
    const shop = fakeCart();
    const items = [{ id: 1, qty: 2 }];
    const first = await sync(shop, items);
    shop.calls.length = 0;
    const second = await sync(shop, items, first.record);
    assert.deepEqual(shop.contents(), { 1: 2 });
    assert.equal(second.changed, 0);
    assert.deepEqual(shop.calls, ['get_cart']);
  });

  test('tops up to the selected quantity instead of stacking on what is already there', async () => {
    const shop = fakeCart({ 1: 1 });
    await sync(shop, [{ id: 1, qty: 3 }]);
    assert.deepEqual(shop.contents(), { 1: 3 });
  });

  test('without a record (page reload, new Generate) it still does not double', async () => {
    const shop = fakeCart({ 1: 2 });
    const result = await sync(shop, [{ id: 1, qty: 2 }]);
    assert.deepEqual(shop.contents(), { 1: 2 });
    assert.equal(result.changed, 0);
  });

  test('an update adds new picks, raises, lowers and removes', async () => {
    const shop = fakeCart();
    const first = await sync(shop, [{ id: 1, qty: 1 }, { id: 2, qty: 3 }, { id: 3, qty: 1 }]);
    await sync(shop, [{ id: 1, qty: 2 }, { id: 2, qty: 1 }, { id: 4, qty: 1 }], first.record);
    assert.deepEqual(shop.contents(), { 1: 2, 2: 1, 4: 1 });
  });

  test('never touches products it did not add', async () => {
    const shop = fakeCart({ 99: 4 });
    const first = await sync(shop, [{ id: 1, qty: 1 }]);
    await sync(shop, [], first.record);
    assert.deepEqual(shop.contents(), { 99: 4 });
  });

  test('deselecting gives back only the amount the app added', async () => {
    const shop = fakeCart({ 1: 1 });
    const first = await sync(shop, [{ id: 1, qty: 3 }]);
    await sync(shop, [], first.record);
    assert.deepEqual(shop.contents(), { 1: 1 });
  });

  test('deselecting something that was already in the cart leaves it there', async () => {
    const shop = fakeCart({ 1: 2 });
    const first = await sync(shop, [{ id: 1, qty: 2 }]);
    await sync(shop, [], first.record);
    assert.deepEqual(shop.contents(), { 1: 2 });
  });

  test('re-adds an item removed on Rohlik while most of the basket is still there', async () => {
    const shop = fakeCart();
    const items = [{ id: 1, qty: 2 }, { id: 2, qty: 1 }, { id: 3, qty: 1 }];
    const first = await sync(shop, items);
    shop.cart.delete(1);
    const second = await sync(shop, items, first.record);
    assert.deepEqual(shop.contents(), { 1: 2, 2: 1, 3: 1 });
    assert.equal(second.gone, false);
    assert.deepEqual(second.record[0], { id: 1, want: 2, ours: 2, landed: true });
  });

  test('does not refill a cart that has been emptied, for instance by ordering', async () => {
    const shop = fakeCart();
    const items = [{ id: 1, qty: 2 }, { id: 2, qty: 1 }];
    const first = await sync(shop, items);
    shop.cart.clear();
    shop.calls.length = 0;
    const second = await sync(shop, items, first.record);
    assert.equal(second.gone, true);
    assert.deepEqual(shop.contents(), {});
    assert.deepEqual(shop.calls, ['get_cart']);
    assert.deepEqual(second.landedIds, []);
    assert.deepEqual(second.record, first.record);
  });

  test('refills it when asked to, and counts only what it adds now as ours', async () => {
    const shop = fakeCart();
    const items = [{ id: 1, qty: 2 }, { id: 2, qty: 1 }];
    const first = await sync(shop, items);
    shop.cart.clear();
    shop.cart.set(99, 1);
    const second = await syncCart({ items, previous: first.record, refill: true, callTool: shop.callTool });
    assert.equal(second.gone, false);
    assert.deepEqual(shop.contents(), { 99: 1, 1: 2, 2: 1 });
    assert.deepEqual(second.record.map((r) => r.ours), [2, 1]);
  });

  test('a retry of items that never went in is not mistaken for an emptied cart', async () => {
    const shop = fakeCart({}, { refuse: [1, 2] });
    const items = [{ id: 1, qty: 1 }, { id: 2, qty: 1 }];
    const first = await sync(shop, items);
    const second = await sync(shop, items, first.record);
    assert.equal(second.gone, false);
    assert.equal(shop.calls.filter((c) => c === 'add_items_to_cart').length, 2);
  });

  test('reports what did not make it into the cart', async () => {
    const shop = fakeCart({}, { refuse: [2] });
    const result = await sync(shop, [{ id: 1, qty: 1 }, { id: 2, qty: 1 }]);
    assert.deepEqual(result.landedIds, [1]);
    assert.deepEqual(result.shortfalls, [{ id: 2, want: 1, have: 0 }]);
  });

  test('a failed write is reported with the real cart state', async () => {
    const shop = fakeCart();
    const callTool = async (name, args) => {
      if (name === 'add_items_to_cart') throw new Error('Rohlik said no');
      return shop.callTool(name, args);
    };
    const result = await syncCart({ items: [{ id: 1, qty: 1 }], callTool });
    assert.equal(result.error, 'Rohlik said no');
    assert.deepEqual(result.landedIds, []);
  });

  test('fails without writing anything if the cart cannot be read first', async () => {
    const calls = [];
    const callTool = async (name) => { calls.push(name); return 'oops'; };
    await assert.rejects(syncCart({ items: [{ id: 1, qty: 1 }], callTool }), /Could not read/);
    assert.deepEqual(calls, ['get_cart']);
  });
});

describe('checkCart', () => {
  const entry = (id, want = 1, over = {}) => ({ id, want, ours: want, landed: true, ...over });
  const cart = (...pairs) => new Map(pairs);
  const four = [entry(1), entry(2), entry(3), entry(4)];

  test('reports a matching cart', () => {
    assert.deepEqual(checkCart([entry(1, 2)], cart([1, 2])), { gone: false, shortfalls: [], confirmed: 1 });
  });

  test('is not bothered by extra things in the cart', () => {
    assert.equal(checkCart([entry(1)], cart([1, 3], [99, 1])).shortfalls.length, 0);
  });

  test('an emptied cart is gone, even if something new is in it', () => {
    assert.equal(checkCart(four, cart()).gone, true);
    assert.equal(checkCart(four, cart([99, 1])).gone, true);
  });

  test('a few removed items are shortfalls, not gone', () => {
    const found = checkCart(four, cart([1, 1], [2, 1]));
    assert.equal(found.gone, false);
    assert.deepEqual(found.shortfalls.map((s) => s.id), [3, 4]);
    assert.equal(found.confirmed, 2);
  });

  test('more than half missing counts as gone (a new order was started)', () => {
    assert.equal(checkCart(four, cart([1, 1])).gone, true);
  });

  test('a reduced quantity is a shortfall but the product is still there', () => {
    const found = checkCart([entry(1, 3)], cart([1, 1]));
    assert.equal(found.gone, false);
    assert.deepEqual(found.shortfalls, [{ id: 1, want: 3, have: 1, landed: true }]);
  });

  test('items that never went in cannot make the cart gone', () => {
    const found = checkCart([entry(1, 1, { landed: false, ours: 0 })], cart());
    assert.equal(found.gone, false);
    assert.equal(found.shortfalls[0].landed, false);
  });

  test('ignores products that were deselected', () => {
    assert.deepEqual(checkCart([entry(1, 0)], cart()), { gone: false, shortfalls: [], confirmed: 0 });
  });

  test('understands records saved before "landed" existed', () => {
    assert.equal(checkCart([{ id: 1, want: 1, ours: 1 }], cart()).gone, true);
    assert.equal(checkCart([{ id: 1, want: 1, ours: 0 }], cart()).gone, false);
  });
});

describe('requestsFulfilled', () => {
  test('only counts requests whose product landed', () => {
    const requests = [{ id: 'milk', productId: 1 }, { id: 'bread', productId: 2 }];
    assert.deepEqual(requestsFulfilled(requests, [1]), ['milk']);
  });
});
