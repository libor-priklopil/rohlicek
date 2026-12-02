import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { hasPartialWordMatch, rankUsedUpCandidates, computeUsedUp, expansionQueryFor, USED_UP_LIMIT } from './usedUp.js';

function candidate(id, name, { favourite = false, status = 'AVAILABLE', price = 30 } = {}) {
  return {
    entry: { productId: id, imgPath: `/images/${id}.jpg`, favourite },
    detail: {
      name,
      textualAmount: '1 l',
      prices: { originalPrice: price, salePrice: null, unitPrice: price, currency: 'CZK' },
      stock: { availabilityStatus: status },
    },
  };
}

describe('hasPartialWordMatch', () => {
  test('flags a name word that merely starts with the query', () => {
    assert.equal(hasPartialWordMatch('milk', 'Milko Tvaroh tučný'), true);
  });

  test('does not flag an exact word match', () => {
    assert.equal(hasPartialWordMatch('milk', 'Oat milk drink'), false);
  });

  test('does not flag unrelated (e.g. Czech) names', () => {
    assert.equal(hasPartialWordMatch('milk', 'Miil BIO Čerstvé mléko plnotučné 3,6%'), false);
  });

  test('ignores accents and case', () => {
    assert.equal(hasPartialWordMatch('crème', 'CREMEFRAICHE Valio'), true);
  });

  test('ignores very short query words', () => {
    assert.equal(hasPartialWordMatch('of', 'Offal pate'), false);
  });
});

describe('rankUsedUpCandidates', () => {
  const none = new Map();

  test('keeps Rohlik order when there is no history or favourites', () => {
    const result = rankUsedUpCandidates(
      [candidate(1, 'A'), candidate(2, 'B'), candidate(3, 'C'), candidate(4, 'D')],
      none,
      'thing',
    );
    assert.deepEqual(result.map((o) => o.id), [1, 2, 3]);
  });

  test('returns at most USED_UP_LIMIT options', () => {
    const many = Array.from({ length: 8 }, (_, i) => candidate(i + 1, `Item ${i}`));
    assert.equal(rankUsedUpCandidates(many, none, 'thing').length, USED_UP_LIMIT);
  });

  test('puts a previously bought item first and labels it', () => {
    const history = new Map([[3, 9]]);
    const result = rankUsedUpCandidates(
      [candidate(1, 'A'), candidate(2, 'B'), candidate(3, 'C')],
      history,
      'thing',
    );
    assert.equal(result[0].id, 3);
    assert.equal(result[0].source, 'history');
    assert.equal(result[0].frequency, 9);
    assert.equal(result[1].source, 'new');
    assert.equal(result[1].frequency, 0);
  });

  test('a history item can leapfrog a few places but not an arbitrary distance', () => {
    const list = Array.from({ length: 8 }, (_, i) => candidate(i + 1, `Item ${i}`));
    const farHistory = rankUsedUpCandidates(list, new Map([[8, 20]]), 'thing');
    assert.ok(!farHistory.some((o) => o.id === 8));
    const nearHistory = rankUsedUpCandidates(list, new Map([[3, 20]]), 'thing');
    assert.equal(nearHistory[0].id, 3);
  });

  test('prefers a favourite over a plain result, but history over a favourite', () => {
    const list = [candidate(1, 'A'), candidate(2, 'B', { favourite: true }), candidate(3, 'C')];
    assert.equal(rankUsedUpCandidates(list, none, 'thing')[0].id, 2);
    assert.equal(rankUsedUpCandidates(list, new Map([[3, 7]]), 'thing')[0].id, 3);
  });

  test('drops items that are not available today, including preorder', () => {
    const list = [
      candidate(1, 'A', { status: 'UNAVAILABLE' }),
      candidate(2, 'B', { status: 'PREORDER' }),
      candidate(3, 'C'),
    ];
    assert.deepEqual(rankUsedUpCandidates(list, none, 'thing').map((o) => o.id), [3]);
  });

  test('drops candidates whose details could not be fetched', () => {
    const list = [{ entry: { productId: 1 }, detail: undefined }, candidate(2, 'B')];
    assert.deepEqual(rankUsedUpCandidates(list, none, 'thing').map((o) => o.id), [2]);
  });

  test('pushes coincidental partial-word matches (Milko for milk) to the bottom', () => {
    const list = [
      candidate(1, 'Milko Tvaroh tučný'),
      candidate(2, 'Milko Řecký jogurt'),
      candidate(3, 'Miil Čerstvé mléko'),
      candidate(4, 'Tatra mléko'),
    ];
    const result = rankUsedUpCandidates(list, none, 'milk');
    assert.deepEqual(result.map((o) => o.id), [3, 4, 1]);
  });

  test('still shows coincidental matches rather than nothing when they are all there is', () => {
    const result = rankUsedUpCandidates([candidate(1, 'Milko Tvaroh')], none, 'milk');
    assert.deepEqual(result.map((o) => o.id), [1]);
  });

  test('returns nothing for an empty candidate list', () => {
    assert.deepEqual(rankUsedUpCandidates([], none, 'milk'), []);
  });

  test('shapes options like other alternatives (image URL, prices)', () => {
    const [option] = rankUsedUpCandidates([candidate(7, 'Butter', { price: 55 })], none, 'butter');
    assert.equal(option.id, 7);
    assert.equal(option.name, 'Butter');
    assert.equal(option.image, 'https://cdn.rohlik.cz/images/7.jpg');
    assert.equal(option.originalPrice, 55);
  });
});

describe('computeUsedUp', () => {
  function mockCallTool({ searchResults, details }) {
    const calls = [];
    const callTool = async (name, args) => {
      calls.push({ name, args });
      if (name === 'batch_search_products') {
        return { results: args.queries.map((q) => ({ query: q, products: searchResults[q.keyword] ?? [] })) };
      }
      if (name === 'get_product_details') {
        const out = {};
        for (const id of args.product_ids) if (details[id]) out[id] = details[id];
        return out;
      }
      throw new Error(`unexpected tool call: ${name}`);
    };
    return { callTool, calls };
  }

  const avail = (name) => ({
    name,
    textualAmount: '1 ks',
    prices: { originalPrice: 20, salePrice: null, unitPrice: 20, currency: 'CZK' },
    stock: { availabilityStatus: 'AVAILABLE' },
  });

  test('makes no calls when there are no requests', async () => {
    const { callTool, calls } = mockCallTool({ searchResults: {}, details: {} });
    assert.deepEqual(await computeUsedUp([], new Map(), callTool), []);
    assert.equal(calls.length, 0);
  });

  test('searches by the English phrase and returns ranked options per request', async () => {
    const { callTool, calls } = mockCallTool({
      searchResults: {
        milk: [{ productId: 1 }, { productId: 2 }, { productId: 3 }],
        butter: [{ productId: 4 }],
      },
      details: { 1: avail('Mléko A'), 2: avail('Mléko B'), 3: avail('Mléko C'), 4: avail('Máslo') },
    });
    const requests = [{ id: 'milk', text: 'milk' }, { id: 'butter', text: 'butter' }];

    const result = await computeUsedUp(requests, new Map([[2, 8]]), callTool);

    assert.equal(calls.find((c) => c.name === 'batch_search_products').args.queries[0].keyword, 'milk');
    assert.equal(result.length, 2);
    assert.equal(result[0].id, 'milk');
    assert.equal(result[0].text, 'milk');
    assert.deepEqual(result[0].options.map((o) => o.id), [2, 1, 3]);
    assert.equal(result[0].options[0].source, 'history');
    assert.deepEqual(result[1].options.map((o) => o.id), [4]);
  });

  test('a request with no search hits comes back with an empty options list', async () => {
    const { callTool } = mockCallTool({ searchResults: {}, details: {} });
    const result = await computeUsedUp([{ id: 'zzz', text: 'zzz' }], new Map(), callTool);
    assert.deepEqual(result, [{ id: 'zzz', text: 'zzz', options: [] }]);
  });

  test('searches more than four requests in batches', async () => {
    const requests = ['a', 'b', 'c', 'd', 'e'].map((t) => ({ id: t, text: t }));
    const { callTool, calls } = mockCallTool({ searchResults: {}, details: {} });
    await computeUsedUp(requests, new Map(), callTool);
    assert.equal(calls.filter((c) => c.name === 'batch_search_products').length, 2);
  });
});

describe('expansionQueryFor', () => {
  test('seeds a follow-up search from the best clean hit, using its meaningful words', () => {
    const candidates = [candidate(1, 'Milko Tvaroh tučný'), candidate(2, 'Miil BIO Čerstvé mléko plnotučné 3,6%')];
    assert.deepEqual(expansionQueryFor(candidates, 'milk'), {
      keyword: 'mleko',
      seedName: 'Miil BIO Čerstvé mléko plnotučné 3,6%',
    });
  });

  test('does nothing when there are already enough clean hits', () => {
    const candidates = [candidate(1, 'Mléko A'), candidate(2, 'Mléko B'), candidate(3, 'Mléko C')];
    assert.equal(expansionQueryFor(candidates, 'milk'), null);
  });

  test('does nothing when there is no clean hit to learn from', () => {
    assert.equal(expansionQueryFor([candidate(1, 'Milko Tvaroh')], 'milk'), null);
    assert.equal(expansionQueryFor([], 'milk'), null);
  });

  test('does not learn from an out-of-stock hit', () => {
    const candidates = [candidate(1, 'Mléko A', { status: 'UNAVAILABLE' })];
    assert.equal(expansionQueryFor(candidates, 'milk'), null);
  });

  test('does nothing when the seed name has no usable words', () => {
    assert.equal(expansionQueryFor([candidate(1, 'Miil BIO')], 'milk'), null);
  });
});

describe('computeUsedUp with a brand that swamps the query (Milko for milk)', () => {
  const avail = (name) => ({
    name,
    textualAmount: '1 l',
    prices: { originalPrice: 30, salePrice: null, unitPrice: 30, currency: 'CZK' },
    stock: { availabilityStatus: 'AVAILABLE' },
  });

  function setup() {
    const calls = [];
    const searchResults = {
      milk: [{ productId: 1 }, { productId: 2 }, { productId: 3 }, { productId: 4 }, { productId: 5 }],
      mleko: [{ productId: 1 }, { productId: 10 }, { productId: 11 }, { productId: 12 }],
    };
    const details = {
      1: avail('Miil BIO Čerstvé mléko plnotučné 3,6%'),
      2: avail('Milko Tvaroh tučný'),
      3: avail('Milko Řecký jogurt'),
      4: avail('Milko Řecký jogurt 5 %'),
      5: avail('Milko Řecký jogurt kbelík'),
      10: avail('Olma Čerstvé mléko polotučné 1,5 %'),
      11: avail('Tatra Trvanlivé mléko plnotučné'),
      12: avail('Jogurt bílý mléko'),
    };
    const callTool = async (name, args) => {
      calls.push({ name, args });
      if (name === 'batch_search_products') {
        return { results: args.queries.map((q) => ({ query: q, products: searchResults[q.keyword] ?? [] })) };
      }
      if (name === 'get_product_details') {
        const out = {};
        for (const id of args.product_ids) if (details[id]) out[id] = details[id];
        return out;
      }
      throw new Error();
    };
    return { callTool, calls };
  }

  test('replaces brand look-alikes with real matches found via the Czech wording', async () => {
    const { callTool } = setup();
    const [result] = await computeUsedUp([{ id: 'milk', text: 'milk' }], new Map(), callTool);
    assert.deepEqual(result.options.map((o) => o.id), [1, 10, 11]);
  });

  test('makes a second search only for requests that needed it, and does not refetch known products', async () => {
    const { callTool, calls } = setup();
    await computeUsedUp([{ id: 'milk', text: 'milk' }], new Map(), callTool);
    const searches = calls.filter((c) => c.name === 'batch_search_products');
    assert.equal(searches.length, 2);
    assert.equal(searches[1].args.queries[0].keyword, 'mleko');
    const fetched = calls.filter((c) => c.name === 'get_product_details').flatMap((c) => c.args.product_ids);
    assert.equal(fetched.filter((id) => id === 1).length, 1);
  });

  test('keeps history ranking in the merged list', async () => {
    const { callTool } = setup();
    const [result] = await computeUsedUp([{ id: 'milk', text: 'milk' }], new Map([[11, 8]]), callTool);
    // Rohlik's own best hit stays first; the history item jumps ahead of the other new ones.
    assert.deepEqual(result.options.map((o) => [o.id, o.source]), [[1, 'new'], [11, 'history'], [10, 'new']]);
  });

  test('filters expansion results that do not share a word with the seed', async () => {
    const { callTool } = setup();
    const [result] = await computeUsedUp([{ id: 'milk', text: 'milk' }], new Map(), callTool);
    assert.ok(result.options.every((o) => o.id !== 12 || o.name.toLowerCase().includes('mléko')));
  });
});
