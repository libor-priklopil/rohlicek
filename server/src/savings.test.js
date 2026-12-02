import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { compareToUsual, parsePackSize } from './savings.js';

const product = (textualAmount, originalPrice, { salePrice = null, unitPrice = null } = {}) => ({
  textualAmount,
  prices: { originalPrice, salePrice, unitPrice },
});

describe('parsePackSize', () => {
  test('reads every format Rohlik uses, normalised to one base unit', () => {
    assert.deepEqual(parsePackSize('250 g'), { unit: 'kg', quantity: 0.25, approximate: false });
    assert.deepEqual(parsePackSize('0,6 kg'), { unit: 'kg', quantity: 0.6, approximate: false });
    assert.deepEqual(parsePackSize('500 ml'), { unit: 'l', quantity: 0.5, approximate: false });
    assert.deepEqual(parsePackSize('9 l'), { unit: 'l', quantity: 9, approximate: false });
    assert.deepEqual(parsePackSize('10 ks'), { unit: 'piece', quantity: 10, approximate: false });
    assert.deepEqual(parsePackSize('240 m'), { unit: 'metre', quantity: 240, approximate: false });
    assert.deepEqual(parsePackSize('60 praní'), { unit: 'wash', quantity: 60, approximate: false });
  });

  test('flags approximate weights', () => {
    assert.equal(parsePackSize('cca 160 g').approximate, true);
  });

  test('refuses anything it does not understand', () => {
    for (const text of ['', null, undefined, 'balení', '2 role', '0 g', '6 x 1,5 l']) {
      assert.equal(parsePackSize(text), null, String(text));
    }
  });
});

describe('compareToUsual', () => {
  test('same pack size: the saving is the difference you pay today, not the product\'s own discount', () => {
    // Milko is "-41 %" off its own list price, but saves only 2 Kč against the usual.
    const usual = product('250 g', 21.9, { unitPrice: 87.6 });
    const milko = product('250 g', 33.9, { salePrice: 19.9, unitPrice: 79.6 });
    assert.deepEqual(compareToUsual(usual, milko).saving, { basis: 'pack', amount: 2 });
  });

  test('uses the sale price of the usual item when it is on sale', () => {
    const usual = product('250 g', 44.9, { salePrice: 36.9 });
    const other = product('250 g', 39.9);
    assert.equal(compareToUsual(usual, other), null);
  });

  test('different pack sizes compare per unit', () => {
    const usual = product('250 g', 25, { unitPrice: 100 });
    const bigger = product('500 g', 44, { unitPrice: 88 });
    assert.deepEqual(compareToUsual(usual, bigger).saving, { basis: 'unit', percent: 12, unit: 'kg' });
  });

  test('a lower shelf price on a much smaller pack is not a saving', () => {
    const usual = product('cca 160 g', 68.76, { unitPrice: 429.75 });
    const small = product('75 g', 39.9, { unitPrice: 532 });
    assert.equal(compareToUsual(usual, small), null);
  });

  test('compares grams with kilograms and millilitres with litres', () => {
    assert.equal(compareToUsual(product('500 g', 50), product('1 kg', 80)).saving.percent, 20);
    assert.equal(compareToUsual(product('500 ml', 30), product('1 l', 45)).saving.percent, 25);
  });

  test('approximate weights are always compared per unit', () => {
    const usual = product('cca 100 g', 30, { unitPrice: 300 });
    const other = product('cca 100 g', 28, { unitPrice: 270 });
    assert.deepEqual(compareToUsual(usual, other).saving, { basis: 'unit', percent: 10, unit: 'kg' });
  });

  test('rounds the percentage down and ignores savings under 1%', () => {
    const usual = product('100 g', 10, { unitPrice: 100 });
    assert.equal(compareToUsual(usual, product('200 g', 18, { unitPrice: 89.1 })).saving.percent, 10);
    assert.equal(compareToUsual(usual, product('200 g', 19.9, { unitPrice: 99.5 })), null);
  });

  test('works out the unit price when Rohlik gives none', () => {
    assert.equal(compareToUsual(product('250 g', 25), product('500 g', 40)).saving.percent, 20);
  });

  test('offers nothing when the two cannot be compared', () => {
    assert.equal(compareToUsual(product('250 g', 50), product('2 ks', 10)), null);
    assert.equal(compareToUsual(product('250 g', 50), product('balení', 10)), null);
    assert.equal(compareToUsual(product('250 g', 50), product('250 g', 0)), null);
    assert.equal(compareToUsual(product('250 g', 50), null), null);
  });

  test('same price or dearer is not an alternative', () => {
    assert.equal(compareToUsual(product('250 g', 20), product('250 g', 20)), null);
    assert.equal(compareToUsual(product('250 g', 20), product('250 g', 25)), null);
  });
});
