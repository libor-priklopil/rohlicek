import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  chunk,
  effectivePrice,
  isReasonablePrice,
  isAvailable,
  missingReason,
  tokenize,
  hasMeaningfulOverlap,
  isSameKind,
  rankDiscountAlternatives,
  rankSubstitutes,
  buildAlternative,
  discountPercentOf,
  buildDiscoveryItem,
  rankDiscoveryProducts,
  MIN_DISCOVERY_DISCOUNT_PERCENT,
  computeBasket,
} from './basket.js';

const REFERENCE_NAME = 'Reference item';

describe('chunk', () => {
  test('splits an array into groups of the given size', () => {
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  });

  test('handles an empty array', () => {
    assert.deepEqual(chunk([], 3), []);
  });
});

describe('effectivePrice', () => {
  test('prefers sale price over original price', () => {
    assert.equal(effectivePrice({ originalPrice: 100, salePrice: 80 }), 80);
  });

  test('falls back to original price when there is no sale', () => {
    assert.equal(effectivePrice({ originalPrice: 100, salePrice: null }), 100);
  });

  test('returns null when prices are missing entirely', () => {
    assert.equal(effectivePrice(null), null);
  });
});

describe('isReasonablePrice', () => {
  test('accepts prices within the 0.3x-3x band', () => {
    assert.equal(isReasonablePrice(30, 100), true);
    assert.equal(isReasonablePrice(300, 100), true);
  });

  test('rejects prices far outside the band', () => {
    assert.equal(isReasonablePrice(10, 100), false);
    assert.equal(isReasonablePrice(1000, 100), false);
  });

  test('rejects null or non-positive inputs', () => {
    assert.equal(isReasonablePrice(null, 100), false);
    assert.equal(isReasonablePrice(50, 0), false);
    assert.equal(isReasonablePrice(50, null), false);
  });
});

describe('isAvailable', () => {
  test('true when explicitly available', () => {
    assert.equal(isAvailable({ stock: { availabilityStatus: 'AVAILABLE' } }), true);
  });

  test('false when explicitly unavailable', () => {
    assert.equal(isAvailable({ stock: { availabilityStatus: 'UNAVAILABLE' } }), false);
  });

  test('assumes available when stock info is missing', () => {
    assert.equal(isAvailable({}), true);
  });

  test('false for PREORDER — a same-day-delivery household can\'t get it today', () => {
    assert.equal(isAvailable({ stock: { availabilityStatus: 'PREORDER' } }), false);
  });
});

describe('missingReason', () => {
  test('not_found when there is no detail at all (delisted product)', () => {
    assert.equal(missingReason(null), 'not_found');
  });

  test('preorder when the item is only available for future delivery', () => {
    assert.equal(missingReason({ stock: { availabilityStatus: 'PREORDER' } }), 'preorder');
  });

  test('unavailable for a genuine stockout', () => {
    assert.equal(missingReason({ stock: { availabilityStatus: 'UNAVAILABLE' } }), 'unavailable');
  });
});

// A category path as Rohlik returns it: broadest first, level 0 upwards.
const kind = (...ids) => ids.map((id, level) => ({ id, level }));
const KIND = kind(1, 2, 3);

function candidate(id, {
  salePrice = null,
  originalPrice = 100,
  unitPrice = null,
  available = true,
  name = 'Reference item variant',
  categories = KIND,
} = {}) {
  return {
    entry: { productId: id, imgPath: `/images/${id}.jpg`, categories },
    detail: {
      name,
      textualAmount: '1 ks',
      prices: { originalPrice, salePrice, unitPrice, currency: 'CZK' },
      stock: { availabilityStatus: available ? 'AVAILABLE' : 'UNAVAILABLE' },
    },
  };
}

describe('tokenize / hasMeaningfulOverlap', () => {
  test('folds diacritics and drops short/generic tokens', () => {
    assert.deepEqual(tokenize('Jemná zeleninová směs na polévku, balení'), ['jemna', 'zeleninova', 'smes', 'polevku']);
  });

  test('ignores Rohlik house-brand names as meaningless overlap signals', () => {
    assert.deepEqual(tokenize('Miil Máslo 82%'), ['maslo']);
  });

  test('detects a shared meaningful word', () => {
    assert.equal(hasMeaningfulOverlap('Milko Tvaroh tučný', 'Miil Tvaroh tučný'), true);
  });

  test('finds no overlap between unrelated products', () => {
    assert.equal(hasMeaningfulOverlap('Jemná zeleninová směs na polévku', 'Miil Máslo 82%'), false);
  });

  test('a category label such as "Příkrm" is not evidence of the same food', () => {
    assert.deepEqual(tokenize('Alnatura BIO Příkrm hovězí maso'), ['alnatura', 'hovezi', 'maso']);
    // A beef purée and a lasagne are both baby food, not the same food.
    assert.equal(hasMeaningfulOverlap('Alnatura BIO Příkrm hovězí maso', 'Rudolfs BIO Příkrm lasagne s hovězím masem'), false);
    assert.equal(hasMeaningfulOverlap('Alnatura BIO Příkrm hovězí maso', 'Rudolfs BIO Příkrm hovězí maso s rýží'), true);
  });

  test('does not block every candidate when the original name has no usable reference words', () => {
    // e.g. a name that is entirely brand/generic tokens after filtering
    assert.deepEqual(tokenize('Miil BIO'), []);
    assert.equal(hasMeaningfulOverlap('Miil BIO', 'Completely unrelated product name'), true);
  });
});

describe('rankDiscountAlternatives', () => {
  const usual = { textualAmount: '1 ks', categories: KIND, prices: { originalPrice: 100, salePrice: null, unitPrice: 100 } };

  test('keeps only in-stock, on-sale candidates that are cheaper and within the price band', () => {
    const candidates = [
      candidate(1, { salePrice: 50, unitPrice: 50 }), // qualifies
      candidate(2, { salePrice: null, unitPrice: 40 }), // no sale -> excluded
      candidate(3, { salePrice: 90, unitPrice: 90, available: false }), // unavailable -> excluded
      candidate(4, { salePrice: 30, unitPrice: 30 }), // qualifies, cheapest
      candidate(5, { salePrice: 1, unitPrice: 1 }), // too far outside price band -> excluded
    ];
    const result = rankDiscountAlternatives(candidates, usual, REFERENCE_NAME, 2);
    assert.deepEqual(result.map((r) => r.id), [4, 1]);
  });

  test('respects the limit', () => {
    const candidates = [1, 2, 3, 4].map((id) => candidate(id, { salePrice: 50 - id, unitPrice: 50 - id }));
    const result = rankDiscountAlternatives(candidates, usual, REFERENCE_NAME, 2);
    assert.equal(result.length, 2);
  });

  test('returns an empty array when nothing qualifies', () => {
    const candidates = [candidate(1, { salePrice: null })];
    assert.deepEqual(rankDiscountAlternatives(candidates, usual, REFERENCE_NAME, 2), []);
  });

  test('excludes candidates that are not actually cheaper than the reference', () => {
    const candidates = [candidate(1, { salePrice: 120, unitPrice: 120 })];
    assert.deepEqual(rankDiscountAlternatives(candidates, usual, REFERENCE_NAME, 2), []);
  });

  test('excludes a cheaper, on-sale candidate that shares no meaningful word with the original', () => {
    const candidates = [candidate(1, { salePrice: 20, unitPrice: 20, name: 'Miil Máslo 82%' })];
    const result = rankDiscountAlternatives(candidates, usual, 'Jemná zeleninová směs na polévku', 2);
    assert.deepEqual(result, []);
  });

  test('does not offer a different dish from the same shelf as a cheaper swap', () => {
    const lasagne = candidate(1, { salePrice: 20, unitPrice: 20, name: 'Rudolfs BIO Příkrm lasagne s hovězím masem' });
    const sameFood = candidate(2, { salePrice: 30, unitPrice: 30, name: 'Rudolfs BIO Příkrm hovězí maso s rýží' });
    const result = rankDiscountAlternatives([lasagne, sameFood], usual, 'Alnatura BIO Příkrm hovězí maso', 2);
    assert.deepEqual(result.map((r) => r.id), [2]);
  });

  test('attaches the real saving against the usual item', () => {
    const [alternative] = rankDiscountAlternatives([candidate(1, { originalPrice: 140, salePrice: 90 })], usual, REFERENCE_NAME, 2);
    assert.deepEqual(alternative.saving, { basis: 'pack', amount: 10 });
  });

  test('excludes a candidate whose pack size cannot be compared', () => {
    const grams = candidate(1, { salePrice: 20 });
    grams.detail.textualAmount = '250 g';
    assert.deepEqual(rankDiscountAlternatives([grams], usual, REFERENCE_NAME, 2), []);
  });

  test('excludes a cheaper product from a different category, even with a shared word', () => {
    const other = candidate(1, { salePrice: 20, categories: kind(1, 9, 8) });
    assert.deepEqual(rankDiscountAlternatives([other], usual, REFERENCE_NAME, 2), []);
  });

  test("offers nothing when the usual item's category is unknown", () => {
    const cheap = candidate(1, { salePrice: 20 });
    assert.deepEqual(rankDiscountAlternatives([cheap], { ...usual, categories: undefined }, REFERENCE_NAME, 2), []);
  });
});

describe('isSameKind', () => {
  test('three-level categories must match exactly (yellow pepper is not an onion)', () => {
    const peppers = kind(10, 11, 12);
    assert.equal(isSameKind(peppers, kind(10, 11, 12)), true);
    assert.equal(isSameKind(peppers, kind(10, 11, 99)), false);
  });

  test('detailed categories allow one level of leeway (coconut chips)', () => {
    const coconutChips = kind(1, 2, 3, 4, 5, 6);
    assert.equal(isSameKind(coconutChips, kind(1, 2, 3, 4, 5, 60)), true);
    assert.equal(isSameKind(coconutChips, kind(1, 2, 3, 4, 5)), true);
    assert.equal(isSameKind(coconutChips, kind(1, 2, 3, 40)), false);
    // Cocoa powder shares only the broadest level.
    assert.equal(isSameKind(coconutChips, kind(1, 70, 71, 72)), false);
  });

  test('four levels need three in common (mozzarella is not gorgonzola)', () => {
    const mozzarella = kind(1, 2, 3, 4);
    assert.equal(isSameKind(mozzarella, kind(1, 2, 3, 40)), true);
    assert.equal(isSameKind(mozzarella, kind(1, 2, 30, 40)), false);
  });

  test('short paths must match completely', () => {
    assert.equal(isSameKind(kind(1, 2), kind(1, 2, 3)), true);
    assert.equal(isSameKind(kind(1, 2), kind(1, 9)), false);
  });

  test('does not depend on the order categories arrive in', () => {
    assert.equal(isSameKind([...KIND].reverse(), KIND), true);
  });

  test('is false when either side is unknown', () => {
    assert.equal(isSameKind(undefined, KIND), false);
    assert.equal(isSameKind(KIND, undefined), false);
    assert.equal(isSameKind([], []), false);
  });
});

describe('rankSubstitutes', () => {
  test('ranks by closeness to the reference price, ignoring discount status', () => {
    const candidates = [
      candidate(1, { originalPrice: 120, unitPrice: 120 }),
      candidate(2, { originalPrice: 95, unitPrice: 95 }),
      candidate(3, { originalPrice: 500, unitPrice: 500 }),
    ];
    const result = rankSubstitutes(candidates, 100, REFERENCE_NAME, 2);
    assert.deepEqual(result.map((r) => r.id), [2, 1]);
  });

  test('excludes unavailable candidates', () => {
    const candidates = [candidate(1, { originalPrice: 100, unitPrice: 100, available: false })];
    assert.deepEqual(rankSubstitutes(candidates, 100, REFERENCE_NAME, 2), []);
  });

  test('excludes candidates priced wildly outside the reasonable band', () => {
    const candidates = [candidate(1, { originalPrice: 5000, unitPrice: 5000 })];
    assert.deepEqual(rankSubstitutes(candidates, 100, REFERENCE_NAME, 2), []);
  });

  test('excludes an unrelated item even at a very similar price', () => {
    const candidates = [candidate(1, { originalPrice: 95, unitPrice: 95, name: 'Miil Máslo 82%' })];
    const result = rankSubstitutes(candidates, 100, 'Broskve paraguayo', 2);
    assert.deepEqual(result, []);
  });

  test("requires the same category when the unavailable item's category is known", () => {
    const candidates = [candidate(1, { originalPrice: 95, categories: kind(1, 9, 8) }), candidate(2, { originalPrice: 120 })];
    const result = rankSubstitutes(candidates, 100, REFERENCE_NAME, 2, KIND);
    assert.deepEqual(result.map((r) => r.id), [2]);
  });

  test('falls back to the name guard when its category is unknown', () => {
    const candidates = [candidate(1, { originalPrice: 95, categories: kind(1, 9, 8) })];
    assert.equal(rankSubstitutes(candidates, 100, REFERENCE_NAME, 2, undefined).length, 1);
  });
});

describe('buildAlternative', () => {
  test('says what the unit price is measured in, when the pack size is readable', () => {
    const priced = (textualAmount) => buildAlternative({ productId: 1 }, { name: 'X', textualAmount, prices: { unitPrice: 10 } }).priceUnit;
    assert.equal(priced('250 g'), 'kg');
    assert.equal(priced('500 ml'), 'l');
    assert.equal(priced('10 ks'), 'piece');
    assert.equal(priced('balení'), null);
  });

  test('discovery items carry the unit too', () => {
    assert.equal(buildDiscoveryItem({ productId: 1, name: 'Wine', textualAmount: '0,75 l', prices: { unitPrice: 200 } }, 'wine').priceUnit, 'l');
  });

  test('shapes a candidate entry + detail into the alternative payload', () => {
    const { entry, detail } = candidate(7, { originalPrice: 80, salePrice: 60, unitPrice: 60 });
    detail.description = 'Tasty.';
    detail.countriesOfOrigin = ['Česká republika'];
    const alt = buildAlternative(entry, detail);
    assert.equal(alt.id, 7);
    assert.equal(alt.image, 'https://cdn.rohlik.cz/images/7.jpg');
    assert.equal(alt.salePrice, 60);
    assert.equal(alt.description, 'Tasty.');
    assert.equal(alt.origin, 'Česká republika');
  });

  test('handles a candidate with no image path', () => {
    const alt = buildAlternative({ productId: 1 }, { name: 'X', prices: {} });
    assert.equal(alt.image, null);
  });
});

function discoveryProduct(id, { originalPrice = 100, salePrice = 80, available = true } = {}) {
  return {
    productId: id,
    name: `Discovery item ${id}`,
    textualAmount: '1 ks',
    image: { path: `https://cdn.rohlik.cz/images/${id}.jpg` },
    prices: { originalPrice, salePrice, unitPrice: salePrice, currency: 'CZK' },
    stock: { availabilityStatus: available ? 'AVAILABLE' : 'UNAVAILABLE' },
  };
}

describe('discountPercentOf', () => {
  test('computes rounded percent off', () => {
    assert.equal(discountPercentOf({ originalPrice: 100, salePrice: 70 }), 30);
  });

  test('zero when either price is missing', () => {
    assert.equal(discountPercentOf({ originalPrice: 100, salePrice: null }), 0);
    assert.equal(discountPercentOf(null), 0);
  });
});

describe('rankDiscoveryProducts', () => {
  test('excludes products already in purchase history', () => {
    const products = [discoveryProduct(1), discoveryProduct(2)];
    const result = rankDiscoveryProducts(products, new Set([1]), 4);
    assert.deepEqual(result.map((p) => p.productId), [2]);
  });

  test('excludes unavailable/preorder products', () => {
    const products = [discoveryProduct(1, { available: false })];
    assert.deepEqual(rankDiscoveryProducts(products, new Set(), 4), []);
  });

  test(`requires at least ${MIN_DISCOVERY_DISCOUNT_PERCENT}% off`, () => {
    const products = [discoveryProduct(1, { originalPrice: 100, salePrice: 95 })]; // 5% off
    assert.deepEqual(rankDiscoveryProducts(products, new Set(), 4), []);
  });

  test('sorts by discount percent descending and applies the limit', () => {
    const products = [
      discoveryProduct(1, { originalPrice: 100, salePrice: 80 }), // 20%
      discoveryProduct(2, { originalPrice: 100, salePrice: 50 }), // 50%
      discoveryProduct(3, { originalPrice: 100, salePrice: 70 }), // 30%
    ];
    const result = rankDiscoveryProducts(products, new Set(), 2);
    assert.deepEqual(result.map((p) => p.productId), [2, 3]);
  });
});

describe('buildDiscoveryItem', () => {
  test('shapes a discounted product + optional detail into a discovery card', () => {
    const product = discoveryProduct(9, { originalPrice: 50, salePrice: 30 });
    const item = buildDiscoveryItem(product, 'bakery', { description: 'Fresh.', countriesOfOrigin: ['CZ'] });
    assert.equal(item.id, 9);
    assert.equal(item.category, 'bakery');
    assert.equal(item.discountPercent, 40);
    assert.equal(item.image, 'https://cdn.rohlik.cz/images/9.jpg');
    assert.equal(item.description, 'Fresh.');
    assert.equal(item.origin, 'CZ');
  });

  test('handles a missing detail gracefully', () => {
    const item = buildDiscoveryItem(discoveryProduct(1), 'dairy', undefined);
    assert.equal(item.description, '');
    assert.equal(item.origin, '');
  });
});

describe('computeBasket (integration, mocked MCP)', () => {
  // `frequentItems` describes how often something was bought: it becomes that many
  // weekly orders (out of 12), the latest ones, as fetch_orders would return them.
  const NOW = new Date('2026-12-04T12:00:00Z');
  function ordersFor(frequentItems) {
    return Array.from({ length: 12 }, (_, week) => ({
      id: week + 1,
      orderTime: new Date(NOW.getTime() - week * 7 * 864e5 - 864e5).toISOString(),
      items: frequentItems
        .filter((f) => week < f.frequency)
        .map((f) => ({ id: f.product_id, name: f.name, quantity: f.median_quantity, totalPrice: f.average_price * f.median_quantity })),
    }));
  }

  function makeMockCallTool({ frequentItems, details, searchResults, discountedItems = {} }) {
    const orders = ordersFor(frequentItems);
    return async (name, args) => {
      if (name === 'fetch_orders') {
        return { success: true, orders: orders.filter((o) => o.orderTime.slice(0, 10) <= args.date_to), message: '' };
      }
      if (name === 'get_product_details') {
        const out = {};
        for (const id of args.product_ids) if (details[id]) out[id] = details[id];
        return out;
      }
      if (name === 'batch_search_products') {
        return {
          success: true,
          results: args.queries.map((q) => ({ query: q, products: searchResults[q.keyword] ?? [] })),
        };
      }
      if (name === 'get_discounted_items') {
        return { success: true, products: discountedItems[args.category_id] ?? [] };
      }
      throw new Error(`unexpected tool call: ${name}`);
    };
  }

  test('builds basket items with discount alternatives, and flags missing items with substitutes', async () => {
    const frequentItems = [
      { product_id: 1, name: 'Milk', frequency: 10, median_quantity: 2, average_price: 30 },
      { product_id: 2, name: 'Ghost item', frequency: 8, median_quantity: 1, average_price: 50 },
    ];
    const details = {
      1: {
        name: 'Milk',
        textualAmount: '1 l',
        prices: { originalPrice: 30, salePrice: null, unitPrice: 30, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
        description: 'd',
        countriesOfOrigin: ['CZ'],
      },
      101: {
        name: 'Cheap milk',
        textualAmount: '1 l',
        prices: { originalPrice: 25, salePrice: 20, unitPrice: 20, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
      },
      201: {
        name: 'Ghost substitute',
        textualAmount: '1 ks',
        prices: { originalPrice: 48, salePrice: null, unitPrice: 48, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
      },
    };
    const searchResults = {
      Milk: [
        { productId: 1, imgPath: '/images/1.jpg', categories: KIND },
        { productId: 101, imgPath: '/images/101.jpg', categories: KIND },
      ],
      'Ghost item': [{ productId: 201, imgPath: '/images/201.jpg' }],
    };
    const callTool = makeMockCallTool({ frequentItems, details, searchResults });

    const result = await computeBasket({ callTool, now: NOW });

    assert.equal(result.totalOrders, 12);
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].id, 1);
    assert.equal(result.items[0].image, 'https://cdn.rohlik.cz/images/1.jpg');
    assert.equal(result.items[0].priceUnit, 'l');
    assert.equal(result.items[0].alternatives.length, 1);
    assert.equal(result.items[0].alternatives[0].id, 101);

    assert.equal(result.missingItems.length, 1);
    assert.equal(result.missingItems[0].name, 'Ghost item');
    assert.equal(result.missingItems[0].reason, 'not_found');
    assert.equal(result.missingItems[0].substitutes.length, 1);
    assert.equal(result.missingItems[0].substitutes[0].id, 201);
  });

  test('marks an item missing (not merely alternative-less) when its stock is UNAVAILABLE', async () => {
    const frequentItems = [{ product_id: 5, name: 'Tomatoes', frequency: 9, median_quantity: 1, average_price: 80 }];
    const details = {
      5: {
        name: 'Tomatoes',
        prices: { originalPrice: 80, salePrice: null, unitPrice: 80, currency: 'CZK' },
        stock: { availabilityStatus: 'UNAVAILABLE', availabilityReason: 'Sold out' },
      },
      6: {
        name: 'Other tomatoes',
        prices: { originalPrice: 75, salePrice: null, unitPrice: 75, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
      },
    };
    const searchResults = { Tomatoes: [{ productId: 6, imgPath: '/images/6.jpg' }] };
    const callTool = makeMockCallTool({ frequentItems, details, searchResults });

    const result = await computeBasket({ callTool, now: NOW });

    assert.equal(result.items.length, 0);
    assert.equal(result.missingItems.length, 1);
    assert.equal(result.missingItems[0].reason, 'unavailable');
    assert.equal(result.missingItems[0].reasonDetail, 'Sold out');
    assert.equal(result.missingItems[0].substitutes[0].id, 6);
  });

  test('treats a PREORDER (next-day-only) item as missing for a same-day-delivery basket', async () => {
    const frequentItems = [{ product_id: 7, name: 'Sourdough loaf', frequency: 9, median_quantity: 1, average_price: 125 }];
    const details = {
      7: {
        name: 'Sourdough loaf',
        prices: { originalPrice: 125, salePrice: null, unitPrice: 125, currency: 'CZK' },
        stock: { availabilityStatus: 'PREORDER', availabilityReason: 'Order for delivery from Thursday.' },
      },
      8: {
        name: 'Sourdough bread today',
        prices: { originalPrice: 110, salePrice: null, unitPrice: 110, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
      },
    };
    const searchResults = { 'Sourdough loaf': [{ productId: 8, imgPath: '/images/8.jpg' }] };
    const callTool = makeMockCallTool({ frequentItems, details, searchResults });

    const result = await computeBasket({ callTool, now: NOW });

    assert.equal(result.items.length, 0);
    assert.equal(result.missingItems.length, 1);
    assert.equal(result.missingItems[0].reason, 'preorder');
    assert.equal(result.missingItems[0].reasonDetail, 'Order for delivery from Thursday.');
    assert.equal(result.missingItems[0].substitutes[0].id, 8);
  });

  test('never suggests a PREORDER product as someone else\'s discount alternative or substitute', async () => {
    const frequentItems = [{ product_id: 1, name: 'Milk', frequency: 10, median_quantity: 2, average_price: 30 }];
    const details = {
      1: {
        name: 'Milk',
        prices: { originalPrice: 30, salePrice: null, unitPrice: 30, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
      },
      101: {
        name: 'Preorder milk',
        prices: { originalPrice: 20, salePrice: 15, unitPrice: 15, currency: 'CZK' },
        stock: { availabilityStatus: 'PREORDER' },
      },
    };
    const searchResults = { Milk: [{ productId: 101, imgPath: '/images/101.jpg' }] };
    const callTool = makeMockCallTool({ frequentItems, details, searchResults });

    const result = await computeBasket({ callTool, now: NOW });

    assert.equal(result.items[0].alternatives.length, 0);
  });

  test('returns an empty basket when nothing was bought often enough', async () => {
    const callTool = makeMockCallTool({
      frequentItems: [{ product_id: 1, name: 'Rare', frequency: 1, median_quantity: 1, average_price: 10 }],
      details: {},
      searchResults: {},
    });
    const result = await computeBasket({ callTool, now: NOW });
    assert.deepEqual(result.items, []);
    assert.deepEqual(result.missingItems, []);
    assert.deepEqual(result.discovery, []);
  });

  test('surfaces discovery items, excluding anything already in purchase history', async () => {
    const frequentItems = [{ product_id: 1, name: 'Milk', frequency: 10, median_quantity: 2, average_price: 30 }];
    const details = {
      1: {
        name: 'Milk',
        prices: { originalPrice: 30, salePrice: null, unitPrice: 30, currency: 'CZK' },
        stock: { availabilityStatus: 'AVAILABLE' },
      },
    };
    const discountedItems = {
      300101000: [
        // 1 is already in purchase history — must be excluded even though it's "on sale" here
        { productId: 1, name: 'Milk (on sale)', prices: { originalPrice: 30, salePrice: 20, unitPrice: 20, currency: 'CZK' }, stock: { availabilityStatus: 'AVAILABLE' }, image: { path: 'https://cdn.rohlik.cz/images/1.jpg' } },
        { productId: 50, name: 'Fancy croissant', prices: { originalPrice: 40, salePrice: 28, unitPrice: 28, currency: 'CZK' }, stock: { availabilityStatus: 'AVAILABLE' }, image: { path: 'https://cdn.rohlik.cz/images/50.jpg' } },
      ],
      300105000: [
        { productId: 51, name: 'Fancy yogurt', prices: { originalPrice: 30, salePrice: 27, unitPrice: 27, currency: 'CZK' }, stock: { availabilityStatus: 'AVAILABLE' }, image: { path: 'https://cdn.rohlik.cz/images/51.jpg' } }, // only 10% off, below threshold
      ],
    };
    const callTool = makeMockCallTool({ frequentItems, details, searchResults: {}, discountedItems });

    const result = await computeBasket({ callTool, now: NOW });

    assert.equal(result.discovery.length, 1);
    assert.equal(result.discovery[0].id, 50);
    assert.equal(result.discovery[0].category, 'bakery');
    assert.equal(result.discovery[0].discountPercent, 30);
  });

  test('pre-ticks regulars and only offers the less regular ones, skipping what cannot be had', async () => {
    const buy = (id, frequency) => ({ product_id: id, name: `Item ${id}`, frequency, median_quantity: 1, average_price: 10 });
    const have = (id, status = 'AVAILABLE') => ({ name: `Item ${id}`, textualAmount: '1 ks', prices: { originalPrice: 10 }, stock: { availabilityStatus: status } });
    // 1 is in all 12 orders; 2, 3 and 4 only in the latest 4, 3 and 3.
    const frequentItems = [buy(1, 12), buy(2, 4), buy(3, 3), buy(4, 3)];
    const details = { 1: have(1), 2: have(2), 3: have(3, 'UNAVAILABLE'), 4: have(4) };
    const callTool = makeMockCallTool({ frequentItems, details, searchResults: {} });

    const result = await computeBasket({ callTool, now: NOW });

    assert.deepEqual(result.items.map((i) => [i.id, i.probable]), [[1, false], [2, true], [4, true]]);
    assert.deepEqual(result.missingItems, []); // item 3 was only "probably" due
    assert.equal(result.items[0].every, 1);
    assert.equal(result.items[0].lastBought, '2026-12-03');
    assert.equal(result.items[0].frequency, 12);
    assert.equal(result.totalOrders, 12);
  });

  describe('used up requests', () => {
    const available = (name, price = 30) => ({
      name,
      textualAmount: '1 l',
      prices: { originalPrice: price, salePrice: null, unitPrice: price, currency: 'CZK' },
      stock: { availabilityStatus: 'AVAILABLE' },
    });

    test('returns an empty usedUp list when nobody asked for anything', async () => {
      const callTool = makeMockCallTool({ frequentItems: [], details: {}, searchResults: {} });
      const result = await computeBasket({ callTool, now: NOW });
      assert.deepEqual(result.usedUp, []);
    });

    test('matches a request to purchase history (3+ times) and tops up with new search results', async () => {
      const frequentItems = [
        { product_id: 1, name: 'Miil mléko', frequency: 10, median_quantity: 1, average_price: 30 },
        // bought, but fewer than three times, so it doesn't count as history for ranking
        { product_id: 2, name: 'Rare milk', frequency: 2, median_quantity: 1, average_price: 30 },
      ];
      const details = { 1: available('Miil mléko'), 2: available('Rare milk'), 3: available('Tatra mléko') };
      const searchResults = {
        milk: [{ productId: 3 }, { productId: 2 }, { productId: 1 }],
        'Miil mléko': [{ productId: 1 }],
      };
      const callTool = makeMockCallTool({ frequentItems, details, searchResults });

      const result = await computeBasket({ callTool, now: NOW, requests: [{ id: 'milk', text: 'milk' }] });

      assert.equal(result.usedUp.length, 1);
      const { options } = result.usedUp[0];
      assert.deepEqual(options.map((o) => o.id), [1, 3, 2]);
      assert.equal(options[0].source, 'history');
      assert.equal(options[1].source, 'new');
      assert.equal(options[2].source, 'new');
    });

    test('flags options that are already pre-selected in Ready to reorder', async () => {
      const frequentItems = [{ product_id: 1, name: 'Miil mléko', frequency: 10, median_quantity: 1, average_price: 30 }];
      const details = { 1: available('Miil mléko'), 3: available('Tatra mléko') };
      const searchResults = {
        milk: [{ productId: 1 }, { productId: 3 }],
        'Miil mléko': [{ productId: 1 }],
      };
      const callTool = makeMockCallTool({ frequentItems, details, searchResults });

      const result = await computeBasket({ callTool, now: NOW, requests: [{ id: 'milk', text: 'milk' }] });

      const byId = Object.fromEntries(result.usedUp[0].options.map((o) => [o.id, o]));
      assert.equal(byId[1].inBasket, true);
      assert.equal(byId[3].inBasket, false);
    });

    test('still resolves requests when there is not enough history for a basket', async () => {
      const details = { 3: available('Tatra mléko') };
      const callTool = makeMockCallTool({
        frequentItems: [],
          details,
        searchResults: { milk: [{ productId: 3 }] },
      });

      const result = await computeBasket({ callTool, now: NOW, requests: [{ id: 'milk', text: 'milk' }] });

      assert.deepEqual(result.items, []);
      assert.deepEqual(result.usedUp[0].options.map((o) => [o.id, o.source, o.inBasket]), [[3, 'new', false]]);
    });

    test('leaves out-of-stock matches out and keeps the request with no options if nothing is left', async () => {
      const details = {
        3: { ...available('Tatra mléko'), stock: { availabilityStatus: 'UNAVAILABLE' } },
      };
      const callTool = makeMockCallTool({
        frequentItems: [],
          details,
        searchResults: { milk: [{ productId: 3 }] },
      });

      const result = await computeBasket({ callTool, now: NOW, requests: [{ id: 'milk', text: 'milk' }] });

      assert.deepEqual(result.usedUp, [{ id: 'milk', text: 'milk', options: [] }]);
    });
  });
});
