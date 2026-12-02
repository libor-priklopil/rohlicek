import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  fmt,
  basketKey,
  missingKey,
  discoveryKey,
  variantFor,
  activeSubstitute,
  priceOf,
  discountPercent,
  computeSummary,
  buildCartPayload,
  findDisplayable,
  usedUpKey,
  activeOption,
  requestPicks,
  pendingCartChanges,
  cartButton,
  shortList,
  shortDescription,
  escapeHtml,
  activeRequests,
  savingText,
  stepQuantity,
  addSlot,
  addLabel,
  waitingRequests,
  sectionTabs,
  activeSection,
  unitPriceText,
} from './basketLogic.js';

describe('fmt', () => {
  test('formats CZK currency with two decimals and a comma', () => {
    assert.equal(fmt(26.9), '26,90 Kč');
  });

  test('treats null/undefined as zero', () => {
    assert.equal(fmt(null), '0,00 Kč');
    assert.equal(fmt(undefined), '0,00 Kč');
  });
});

describe('variantFor', () => {
  const item = {
    id: 1,
    salePrice: 20,
    originalPrice: 25,
    alternatives: [{ id: 2, salePrice: 15, originalPrice: 18 }],
  };

  test('returns the item itself when no alternative is active', () => {
    assert.equal(variantFor(item, null), item);
    assert.equal(variantFor(item, item.id), item);
  });

  test('returns the matching alternative when it is active', () => {
    assert.equal(variantFor(item, 2), item.alternatives[0]);
  });

  test('falls back to the item when the active id matches no known alternative', () => {
    assert.equal(variantFor(item, 999), item);
  });
});

describe('activeSubstitute', () => {
  const missingItem = {
    id: 100,
    substitutes: [
      { id: 101, name: 'First sub' },
      { id: 102, name: 'Second sub' },
    ],
  };

  test('defaults to the first substitute when nothing is active yet', () => {
    assert.equal(activeSubstitute(missingItem, null), missingItem.substitutes[0]);
  });

  test('returns the substitute matching the active id', () => {
    assert.equal(activeSubstitute(missingItem, 102), missingItem.substitutes[1]);
  });

  test('falls back to the first substitute for an unknown active id', () => {
    assert.equal(activeSubstitute(missingItem, 999), missingItem.substitutes[0]);
  });

  test('returns null when there are no substitutes at all', () => {
    assert.equal(activeSubstitute({ id: 200, substitutes: [] }, null), null);
  });
});

describe('priceOf', () => {
  test('prefers sale price', () => {
    assert.equal(priceOf({ salePrice: 20, originalPrice: 25 }), 20);
  });

  test('falls back to original price', () => {
    assert.equal(priceOf({ salePrice: null, originalPrice: 25 }), 25);
  });

  test('falls back to zero when both prices are missing', () => {
    assert.equal(priceOf({}), 0);
  });
});

describe('discountPercent', () => {
  test('computes the rounded percent off', () => {
    assert.equal(discountPercent({ salePrice: 68, originalPrice: 100 }), 32);
  });

  test('is zero when there is no sale price', () => {
    assert.equal(discountPercent({ salePrice: null, originalPrice: 100 }), 0);
  });
});

describe('computeSummary', () => {
  const items = [
    { id: 1, originalPrice: 30, salePrice: null, alternatives: [{ id: 11, originalPrice: 20, salePrice: null }] },
    { id: 2, originalPrice: 50, salePrice: 40, alternatives: [] },
  ];
  const missing = [{
    id: 100,
    substitutes: [
      { id: 101, originalPrice: 10, salePrice: null },
      { id: 102, originalPrice: 25, salePrice: null },
    ],
  }];
  const discovery = [{ id: 200, originalPrice: 40, salePrice: 30 }];

  test('sums only accepted basket items, using their active variant price', () => {
    const state = new Map([
      [basketKey(1), { qty: 2, accepted: true, activeId: 1 }],
      [basketKey(2), { qty: 1, accepted: false, activeId: 2 }],
    ]);
    const { count, total } = computeSummary(items, [], [], state);
    assert.equal(count, 1);
    assert.equal(total, 60);
  });

  test('uses the swapped-in alternative price once activeId points at it', () => {
    const state = new Map([[basketKey(1), { qty: 3, accepted: true, activeId: 11 }]]);
    const { count, total } = computeSummary(items, [], [], state);
    assert.equal(count, 1);
    assert.equal(total, 60);
  });

  test('includes an accepted missing-item slot, defaulting to its first substitute', () => {
    const state = new Map([[missingKey(100), { qty: 2, accepted: true, activeId: null }]]);
    const { count, total } = computeSummary([], missing, [], state);
    assert.equal(count, 1);
    assert.equal(total, 20);
  });

  test('uses whichever substitute is active for a missing item', () => {
    const state = new Map([[missingKey(100), { qty: 2, accepted: true, activeId: 102 }]]);
    const { count, total } = computeSummary([], missing, [], state);
    assert.equal(count, 1);
    assert.equal(total, 50);
  });

  test('includes an accepted discovery item', () => {
    const state = new Map([[discoveryKey(200), { qty: 2, accepted: true }]]);
    const { count, total } = computeSummary([], [], discovery, state);
    assert.equal(count, 1);
    assert.equal(total, 60);
  });

  test('excludes a discovery item that was never accepted (opt-in only)', () => {
    const { count, total } = computeSummary([], [], discovery, new Map());
    assert.equal(count, 0);
    assert.equal(total, 0);
  });

  test('ignores entries with no state (never generated/rendered)', () => {
    const { count, total } = computeSummary(items, missing, discovery, new Map());
    assert.equal(count, 0);
    assert.equal(total, 0);
  });
});

describe('buildCartPayload', () => {
  const items = [{ id: 1, alternatives: [{ id: 11 }] }];
  const missing = [{ id: 100, substitutes: [{ id: 101 }, { id: 102 }] }];
  const discovery = [{ id: 200 }];

  test('resolves the active variant id for basket items', () => {
    const state = new Map([[basketKey(1), { qty: 2, accepted: true, activeId: 11 }]]);
    assert.deepEqual(buildCartPayload(items, [], [], state), [{ id: 11, qty: 2 }]);
  });

  test('uses the original item id when no swap happened', () => {
    const state = new Map([[basketKey(1), { qty: 2, accepted: true, activeId: 1 }]]);
    assert.deepEqual(buildCartPayload(items, [], [], state), [{ id: 1, qty: 2 }]);
  });

  test('skips items that are not accepted', () => {
    const state = new Map([[basketKey(1), { qty: 2, accepted: false, activeId: 1 }]]);
    assert.deepEqual(buildCartPayload(items, [], [], state), []);
  });

  test('includes the active missing-item substitute id', () => {
    const state = new Map([[missingKey(100), { qty: 1, accepted: true, activeId: 102 }]]);
    assert.deepEqual(buildCartPayload([], missing, [], state), [{ id: 102, qty: 1 }]);
  });

  test('skips a missing-item slot that is not accepted', () => {
    const state = new Map([[missingKey(100), { qty: 1, accepted: false, activeId: 101 }]]);
    assert.deepEqual(buildCartPayload([], missing, [], state), []);
  });

  test('includes an accepted discovery item by its own id', () => {
    const state = new Map([[discoveryKey(200), { qty: 3, accepted: true }]]);
    assert.deepEqual(buildCartPayload([], [], discovery, state), [{ id: 200, qty: 3 }]);
  });

  test('skips a discovery item that is not accepted', () => {
    const state = new Map([[discoveryKey(200), { qty: 1, accepted: false }]]);
    assert.deepEqual(buildCartPayload([], [], discovery, state), []);
  });
});

describe('findDisplayable', () => {
  const items = [
    { id: 1, name: 'Milk', alternatives: [{ id: 11, name: 'Cheap milk' }] },
  ];
  const missing = [{ id: 100, name: 'Butter', substitutes: [{ id: 101, name: 'Other butter' }] }];
  const discovery = [{ id: 200, name: 'Fancy croissant' }];

  test('finds a plain basket item', () => {
    const found = findDisplayable(items, missing, discovery, 1);
    assert.equal(found.kind, 'item');
    assert.equal(found.name, 'Milk');
  });

  test('finds an alternative nested under a basket item', () => {
    const found = findDisplayable(items, missing, discovery, 11);
    assert.equal(found.kind, 'alternative');
    assert.equal(found.forItem, 'Milk');
  });

  test('finds a substitute nested under a missing item', () => {
    const found = findDisplayable(items, missing, discovery, 101);
    assert.equal(found.kind, 'substitute');
    assert.equal(found.forItem, 'Butter');
  });

  test('finds a discovery item', () => {
    const found = findDisplayable(items, missing, discovery, 200);
    assert.equal(found.kind, 'discovery');
    assert.equal(found.name, 'Fancy croissant');
  });

  test('returns null when the id is unknown', () => {
    assert.equal(findDisplayable(items, missing, discovery, 999), null);
  });
});

describe('usedUpKey', () => {
  test('is namespaced so it cannot collide with other sections', () => {
    assert.equal(usedUpKey('milk'), 'u:milk');
    assert.notEqual(usedUpKey('1'), basketKey(1));
    assert.notEqual(usedUpKey('1'), missingKey(1));
    assert.notEqual(usedUpKey('1'), discoveryKey(1));
  });
});

describe('activeOption', () => {
  const request = { id: 'milk', text: 'milk', options: [{ id: 1 }, { id: 2 }, { id: 3 }] };

  test('returns the option matching the active id', () => {
    assert.equal(activeOption(request, 2).id, 2);
  });

  test('falls back to the first option when the id is unknown or missing', () => {
    assert.equal(activeOption(request, 999).id, 1);
    assert.equal(activeOption(request, undefined).id, 1);
  });

  test('returns null when there are no options', () => {
    assert.equal(activeOption({ id: 'x', text: 'x', options: [] }, 1), null);
    assert.equal(activeOption({ id: 'x', text: 'x' }, 1), null);
  });
});

describe('used up requests in summary, cart payload and lookup', () => {
  const usedUp = [
    { id: 'milk', text: 'milk', options: [{ id: 1, name: 'Milk A', originalPrice: 30, salePrice: null }, { id: 2, name: 'Milk B', originalPrice: 40, salePrice: 25 }] },
    { id: 'butter', text: 'butter', options: [{ id: 3, name: 'Butter', originalPrice: 60, salePrice: null }] },
    { id: 'zzz', text: 'zzz', options: [] },
  ];

  function stateWith(entries) {
    return new Map(entries.map(([id, s]) => [usedUpKey(id), s]));
  }

  test('counts only accepted requests, at the active option price times quantity', () => {
    const state = stateWith([
      ['milk', { qty: 2, accepted: true, activeId: 2 }],
      ['butter', { qty: 1, accepted: false, activeId: 3 }],
    ]);
    assert.deepEqual(computeSummary([], [], [], state, usedUp), { count: 1, total: 50 });
  });

  test('summary is unchanged when no used up list is passed (backwards compatible)', () => {
    const state = stateWith([['milk', { qty: 2, accepted: true, activeId: 2 }]]);
    assert.deepEqual(computeSummary([], [], [], state), { count: 0, total: 0 });
  });

  test('builds cart lines from the active option of accepted requests', () => {
    const state = stateWith([
      ['milk', { qty: 1, accepted: true, activeId: 1 }],
      ['butter', { qty: 3, accepted: true, activeId: 3 }],
    ]);
    assert.deepEqual(buildCartPayload([], [], [], state, usedUp), [
      { id: 1, qty: 1 },
      { id: 3, qty: 3 },
    ]);
  });

  test('a request with no options never reaches the cart even if somehow accepted', () => {
    const state = stateWith([['zzz', { qty: 1, accepted: true, activeId: 5 }]]);
    assert.deepEqual(buildCartPayload([], [], [], state, usedUp), []);
    assert.deepEqual(computeSummary([], [], [], state, usedUp), { count: 0, total: 0 });
  });

  test('requestPicks lists exactly the requests whose pick is going to the cart', () => {
    const state = stateWith([
      ['milk', { qty: 1, accepted: true, activeId: 1 }],
      ['butter', { qty: 1, accepted: false, activeId: 3 }],
      ['zzz', { qty: 1, accepted: true, activeId: 5 }],
    ]);
    assert.deepEqual(requestPicks(usedUp, state), [{ id: 'milk', productId: 1 }]);
  });

  test('requestPicks leaves out requests that were already fulfilled', () => {
    const state = stateWith([['milk', { qty: 1, accepted: true, activeId: 1 }]]);
    assert.deepEqual(requestPicks(usedUp, state, new Set(['milk'])), []);
  });

  test('finds a used up option for the detail view, labelled with what was asked for', () => {
    const found = findDisplayable([], [], [], 2, usedUp);
    assert.equal(found.kind, 'usedUp');
    assert.equal(found.forItem, 'milk');
    assert.equal(found.name, 'Milk B');
  });

  test('prefers the regular basket item when the same product is also a used up option', () => {
    const items = [{ id: 1, name: 'Milk A', alternatives: [] }];
    assert.equal(findDisplayable(items, [], [], 1, usedUp).kind, 'item');
  });
});

describe('cart button', () => {
  const sync = (over = {}) => ({ record: [{ id: 1, want: 2, ours: 2 }], shortfalls: [], confirmed: 1, ...over });

  test('counts products that were added, removed or changed in quantity', () => {
    const record = [{ id: 1, want: 1 }, { id: 2, want: 2 }, { id: 3, want: 1 }];
    const payload = [{ id: 1, qty: 1 }, { id: 2, qty: 3 }, { id: 4, qty: 1 }];
    assert.equal(pendingCartChanges(payload, record), 3);
  });

  test('treats the same product picked twice as one combined quantity', () => {
    assert.equal(pendingCartChanges([{ id: 1, qty: 1 }, { id: 1, qty: 1 }], [{ id: 1, want: 2 }]), 0);
  });

  test('ignores a removed product once the removal has been sent', () => {
    assert.equal(pendingCartChanges([], [{ id: 1, want: 0, ours: 0 }]), 0);
  });

  test('offers to add before anything was sent', () => {
    assert.deepEqual(cartButton([{ id: 1, qty: 1 }], null), { label: 'Add to Rohlik basket', done: false });
  });

  test('confirms when the basket matches the selection', () => {
    assert.deepEqual(cartButton([{ id: 1, qty: 2 }], sync()), { label: '✓ 1 item in basket', done: true });
  });

  test('offers an update once the selection changes', () => {
    assert.deepEqual(cartButton([{ id: 1, qty: 3 }], sync()), { label: 'Update basket (1 change)', done: false });
    assert.equal(cartButton([{ id: 2, qty: 1 }], sync()).label, 'Update basket (2 changes)');
  });

  test('offers a retry when something did not make it in', () => {
    const result = cartButton([{ id: 1, qty: 2 }], sync({ shortfalls: [{ id: 1, want: 2, have: 0 }], confirmed: 0 }));
    assert.deepEqual(result, { label: 'Retry 1 missing item', done: false });
  });

  test('offers to put back items that were taken out on Rohlik', () => {
    const shortfalls = [{ id: 1, want: 2, have: 0, landed: true }];
    assert.equal(cartButton([{ id: 1, qty: 2 }], sync({ shortfalls })).label, 'Put back 1 item');
  });

  test('says retry if any of the missing items never went in', () => {
    const shortfalls = [{ id: 1, landed: true }, { id: 2, landed: false }];
    assert.equal(cartButton([{ id: 1, qty: 2 }], sync({ shortfalls })).label, 'Retry 2 missing items');
  });

  test('offers a new list once the Rohlik basket no longer holds what was sent', () => {
    const result = cartButton([{ id: 1, qty: 2 }], sync({ gone: true }));
    assert.deepEqual(result, { label: 'Get a new list', done: false, startsOver: true });
  });

  test('keeps offering a new list even after the selection changes', () => {
    assert.equal(cartButton([{ id: 2, qty: 5 }], sync({ gone: true })).startsOver, true);
  });

  test('escapeHtml neutralises tags and quotes, so text cannot break out of an attribute', () => {
    assert.equal(escapeHtml(`<b>"Tom's" & co</b>`), '&lt;b&gt;&quot;Tom&#39;s&quot; &amp; co&lt;/b&gt;');
    const hostile = 'x" onmouseover="alert(1)';
    assert.equal(`<button aria-label="${escapeHtml(hostile)}">`.includes('" onmouseover='), false);
  });

  test('escapeHtml copes with nothing and with numbers', () => {
    assert.equal(escapeHtml(null), '');
    assert.equal(escapeHtml(undefined), '');
    assert.equal(escapeHtml(42), '42');
  });

  test('shortDescription leaves short text alone and tolerates nothing', () => {
    assert.equal(shortDescription('Fresh milk.'), 'Fresh milk.');
    assert.equal(shortDescription(null), '');
    assert.equal(shortDescription(undefined), '');
  });

  test('shortDescription cuts at the end of a sentence when one is near the limit', () => {
    const text = `${'a'.repeat(70)}. ${'b'.repeat(20)}. ${'c'.repeat(40)}`;
    assert.equal(shortDescription(text, 100), `${'a'.repeat(70)}. ${'b'.repeat(20)}. …`);
  });

  test('shortDescription otherwise cuts at a word, never mid-word', () => {
    const out = shortDescription('one two three four five six seven', 20);
    assert.equal(out, 'one two three four…');
  });

  test('shortDescription drops trailing punctuation before the ellipsis', () => {
    assert.equal(shortDescription('alpha beta, gamma delta', 12), 'alpha beta…');
  });

  test('shortDescription copes with a single endless word', () => {
    assert.equal(shortDescription('x'.repeat(50), 10), `${'x'.repeat(10)}…`);
  });

  test('shortList names a few items and counts the rest', () => {
    assert.equal(shortList(['a', 'b']), 'a, b');
    assert.equal(shortList(['a', 'b', 'c']), 'a, b, c');
    assert.equal(shortList(['a', 'b', 'c', 'd', 'e']), 'a, b, c and 2 more');
  });

  test('does not claim "0 items" after everything was removed', () => {
    const result = cartButton([], sync({ record: [], confirmed: 0 }));
    assert.deepEqual(result, { label: '✓ Basket updated', done: true });
  });
});

describe('savingText', () => {
  const plain = (s) => s.replace(/ /g, ' ');

  test('shows a per-pack saving in crowns, without pointless decimals', () => {
    assert.equal(plain(savingText({ basis: 'pack', amount: 2 })), 'saves 2 Kč');
    assert.equal(plain(savingText({ basis: 'pack', amount: 7.5 })), 'saves 7,50 Kč');
  });

  test('shows a per-unit saving as a percentage of the named unit', () => {
    assert.equal(savingText({ basis: 'unit', percent: 12, unit: 'kg' }), '12% cheaper per kg');
    assert.equal(savingText({ basis: 'unit', percent: 8, unit: 'piece' }), '8% cheaper per piece');
  });

  test('shows nothing when there is no saving to report', () => {
    assert.equal(savingText(undefined), '');
  });
});

describe('unitPriceText', () => {
  const plain = (s) => s.replace(/ /g, ' ');

  test('names the unit the price is measured in', () => {
    assert.equal(plain(unitPriceText({ unitPrice: 205.29, priceUnit: 'kg' })), '205,29 Kč per kg');
    assert.equal(plain(unitPriceText({ unitPrice: 13.32, priceUnit: 'l' })), '13,32 Kč per l');
    assert.equal(plain(unitPriceText({ unitPrice: 4.4, priceUnit: 'wash' })), '4,40 Kč per wash');
  });

  test('shows nothing without both a price and a known unit', () => {
    assert.equal(unitPriceText({ unitPrice: 205.29, priceUnit: null }), '');
    assert.equal(unitPriceText({ unitPrice: null, priceUnit: 'kg' }), '');
    assert.equal(unitPriceText({}), '');
  });
});

describe('one quantity control per item', () => {
  const slot = { qty: 4, accepted: true, activeId: 9 };

  test('steps the quantity up and down, keeping the chosen product', () => {
    assert.deepEqual(stepQuantity(slot, 1), { qty: 5, accepted: true, activeId: 9 });
    assert.deepEqual(stepQuantity(slot, -1), { qty: 3, accepted: true, activeId: 9 });
  });

  test('stepping below 1 skips the item instead of going to zero', () => {
    assert.deepEqual(stepQuantity({ qty: 1, accepted: true }, -1), { qty: 1, accepted: false });
  });

  test('does not change the slot it was given', () => {
    stepQuantity(slot, -1);
    assert.equal(slot.qty, 4);
  });

  test('a skipped item is left out of the cart and the total', () => {
    const skipped = stepQuantity({ qty: 1, accepted: true, activeId: 1 }, -1);
    const state = new Map([[basketKey(1), skipped]]);
    const items = [{ id: 1, originalPrice: 10, salePrice: null, alternatives: [] }];
    assert.deepEqual(buildCartPayload(items, [], [], state), []);
    assert.deepEqual(computeSummary(items, [], [], state), { count: 0, total: 0 });
  });

  test('adding back restores the usual quantity', () => {
    assert.deepEqual(addSlot({ qty: 1, accepted: false, activeId: 9 }, 4), { qty: 4, accepted: true, activeId: 9 });
  });

  test('adds one when there is no usual quantity', () => {
    assert.equal(addSlot({ qty: 1, accepted: false }, 0).qty, 1);
    assert.equal(addSlot({ qty: 1, accepted: false }, undefined).qty, 1);
  });

  test('the add button names a quantity only when it is more than one', () => {
    assert.equal(addLabel(4), 'Add 4');
    assert.equal(addLabel(1), 'Add');
    assert.equal(addLabel(undefined), 'Add');
  });
});

describe('waitingRequests', () => {
  const pending = [{ id: 'milk' }, { id: 'bread' }];

  test('shows everything as chips before a basket exists', () => {
    assert.deepEqual(waitingRequests(pending, []), pending);
  });

  test('leaves out requests that already have a card', () => {
    assert.deepEqual(waitingRequests(pending, [{ id: 'milk' }]), [{ id: 'bread' }]);
  });

  test('shows a request asked for again after its card was fulfilled', () => {
    assert.deepEqual(waitingRequests(pending, [{ id: 'milk' }], new Set(['milk'])), pending);
  });
});

describe('removed requests', () => {
  const usedUp = [
    { id: 'milk', options: [{ id: 1, originalPrice: 20 }] },
    { id: 'tea', options: [{ id: 2, originalPrice: 90 }], removed: true, slot: { qty: 1, accepted: true, activeId: 2 } },
  ];
  // Removing a card deletes its slot from the state.
  const state = new Map([[usedUpKey('milk'), { qty: 1, accepted: true, activeId: 1 }]]);

  test('are left out of the active list', () => {
    assert.deepEqual(activeRequests(usedUp).map((r) => r.id), ['milk']);
  });

  test('do not count, cost anything or reach the cart', () => {
    assert.deepEqual(computeSummary([], [], [], state, usedUp), { count: 1, total: 20 });
    assert.deepEqual(buildCartPayload([], [], [], state, usedUp), [{ id: 1, qty: 1 }]);
    assert.deepEqual(requestPicks(usedUp, state), [{ id: 'milk', productId: 1 }]);
  });

  test('are not counted on the tab', () => {
    const [tab] = sectionTabs({ usedUp, missing: [], items: [], discovery: [] });
    assert.equal(tab.count, 1);
  });

  test('show as a chip again if asked for anew', () => {
    assert.deepEqual(waitingRequests([{ id: 'tea' }], usedUp), [{ id: 'tea' }]);
  });
});

describe('sectionTabs', () => {
  const some = (n) => new Array(n).fill({});

  test('lists the sections in decision-first order with their counts', () => {
    const tabs = sectionTabs({ usedUp: some(1), missing: some(2), items: some(38), discovery: some(16) });
    assert.deepEqual(tabs.map((t) => `${t.label} ${t.count}`), ['Used up 1', 'Missing 2', 'Usual 38', 'Treats 16']);
    assert.deepEqual(tabs.map((t) => t.id), ['usedUpSection', 'missingSection', 'readySection', 'discoverySection']);
  });

  test('leaves out empty sections but always keeps Used up, where the add box is', () => {
    const tabs = sectionTabs({ usedUp: [], missing: [], items: some(3), discovery: [] });
    assert.deepEqual(tabs.map((t) => t.label), ['Used up', 'Usual']);
  });
});

describe('activeSection', () => {
  const at = (...tops) => tops.map((top, i) => ({ id: 'abcd'[i], top }));

  test('is the first section before any has reached the bar', () => {
    assert.equal(activeSection(at(150, 400, 900), 60), 'a');
  });

  test('is the last section whose top has passed under the bar', () => {
    assert.equal(activeSection(at(-900, -20, 500), 60), 'b');
    assert.equal(activeSection(at(-900, 60, 500), 60), 'b');
  });

  test('is the last section at the end of the page, even if its top is still low', () => {
    assert.equal(activeSection(at(-900, -200, 400), 60, true), 'c');
  });

  test('copes with no sections', () => {
    assert.equal(activeSection([], 60), null);
  });
});
