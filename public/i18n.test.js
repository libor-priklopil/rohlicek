import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { t, setLanguage, getLanguage, detectLanguage, messageKeys, rawMessage } from './i18n.js';
import { cartButton, savingText, unitPriceText, shortList, sectionTabs, addLabel, unitName, rhythmText, itemRhythmText, lastBoughtText } from './basketLogic.js';

afterEach(() => setLanguage('en'));

// Every {placeholder} in a message, whether it is a string or a set of plural forms.
function placeholders(message) {
  const forms = typeof message === 'object' ? Object.values(message) : [message];
  return forms.map((f) => [...f.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(','));
}

describe('messages', () => {
  test('Czech has every message English has, and nothing extra', () => {
    assert.deepEqual(messageKeys('cs').sort(), messageKeys('en').sort());
  });

  test('both languages use the same placeholders in every message', () => {
    for (const key of messageKeys('en')) {
      const english = new Set(placeholders(rawMessage('en', key)));
      for (const czech of placeholders(rawMessage('cs', key))) {
        assert.ok(english.has(czech), `${key}: Czech uses {${czech}}, English uses {${[...english].join('} / {')}}`);
      }
    }
  });

  test('every plural message has the forms its language needs', () => {
    for (const key of messageKeys('en')) {
      const en = rawMessage('en', key);
      if (typeof en === 'object') assert.ok(en.one && en.other, `${key} (English)`);
      const cs = rawMessage('cs', key);
      // "few" may be left out where it reads the same as "other" (see status.generated).
      if (typeof cs === 'object') assert.ok(cs.one && cs.other, `${key} (Czech)`);
    }
  });
});

describe('t', () => {
  test('fills placeholders and leaves unknown ones visible', () => {
    assert.equal(t('welcome.helloName', { name: 'Sam' }), 'Hello, Sam!');
    assert.equal(t('welcome.helloName', {}), 'Hello, {name}!');
  });

  test('an unknown key shows the key rather than nothing', () => {
    assert.equal(t('no.such.key'), 'no.such.key');
  });

  test('English picks one or other', () => {
    assert.equal(t('summary.selected', { n: 1 }), '1 item selected');
    assert.equal(t('summary.selected', { n: 0 }), '0 items selected');
    assert.equal(t('summary.selected', { n: 5 }), '5 items selected');
  });

  test('Czech picks one, few or other (1 položka, 2 položky, 5 položek)', () => {
    setLanguage('cs');
    assert.equal(t('summary.selected', { n: 1 }), 'Vybrána 1 položka');
    assert.equal(t('summary.selected', { n: 3 }), 'Vybrány 3 položky');
    assert.equal(t('summary.selected', { n: 5 }), 'Vybráno 5 položek');
    assert.equal(t('summary.selected', { n: 0 }), 'Vybráno 0 položek');
    // Only exactly 2 to 4 count as "few" in the standard Czech plural rules.
    assert.equal(t('summary.selected', { n: 22 }), 'Vybráno 22 položek');
  });

  test('an unsupported language falls back to English', () => {
    assert.equal(setLanguage('de'), 'en');
    assert.equal(getLanguage(), 'en');
  });
});

describe('detectLanguage', () => {
  test('a saved choice wins', () => {
    assert.equal(detectLanguage('en', ['cs-CZ']), 'en');
    assert.equal(detectLanguage('cs', ['en-US']), 'cs');
  });

  test('otherwise Czech (or Slovak) browsers get Czech, everyone else English', () => {
    assert.equal(detectLanguage(null, ['cs-CZ', 'en']), 'cs');
    assert.equal(detectLanguage(undefined, ['sk']), 'cs');
    assert.equal(detectLanguage(null, ['en-GB']), 'en');
    assert.equal(detectLanguage(null, ['de-DE']), 'en');
    assert.equal(detectLanguage(null, []), 'en');
    assert.equal(detectLanguage('garbage', undefined), 'en');
  });
});

describe('page logic in Czech', () => {
  test('cart button labels', () => {
    setLanguage('cs');
    assert.equal(cartButton([{ id: 1, qty: 1 }], null).label, 'Přidat do košíku na Rohliku');
    const sync = (record, shortfalls = [], confirmed = 0, gone = false) => ({ record, shortfalls, confirmed, gone });
    assert.equal(cartButton([{ id: 1, qty: 2 }], sync([{ id: 1, want: 1 }])).label, 'Upravit košík (1 změna)');
    assert.equal(cartButton([{ id: 1, qty: 2 }, { id: 2, qty: 1 }, { id: 3, qty: 1 }], sync([])).label, 'Upravit košík (3 změny)');
    assert.equal(cartButton([{ id: 1, qty: 1 }], sync([{ id: 1, want: 1 }], [], 7)).label, '✓ V košíku 7 položek');
    assert.equal(cartButton([{ id: 1, qty: 1 }], sync([{ id: 1, want: 1 }], [{ id: 1, landed: true }])).label, 'Vrátit 1 položku');
    assert.equal(cartButton([{ id: 1, qty: 1 }], sync([], [], 0, true)).label, 'Získat nový seznam');
  });

  test('savings, unit prices and lists', () => {
    setLanguage('cs');
    assert.equal(savingText({ basis: 'pack', amount: 10 }), 'ušetříš 10 Kč');
    assert.equal(savingText({ basis: 'unit', percent: 23, unit: 'piece' }), 'o 23 % levnější za ks');
    assert.equal(unitPriceText({ unitPrice: 205.29, priceUnit: 'kg' }), '205,29 Kč za kg');
    assert.equal(shortList(['a', 'b', 'c', 'd', 'e']), 'a, b, c a dalších 2');
    assert.equal(addLabel(3), 'Přidat 3');
    assert.deepEqual(sectionTabs({ usedUp: [], missing: [{}], items: [{}, { probable: true }], discovery: [{}] }).map((t) => t.label), ['Došlo', 'Chybí', 'Obvyklé', 'Možná', 'Pamlsky']);
  });

  test('units are translated, and an unknown unit is shown as sent', () => {
    setLanguage('cs');
    assert.equal(unitName('wash'), 'praní');
    assert.equal(unitName('metre'), 'm');
    assert.equal(unitName('stone'), 'stone');
  });

  test('rhythm and last purchase', () => {
    setLanguage('cs');
    assert.equal(rhythmText(2), 'každou 2. objednávku');
    assert.equal(lastBoughtText('2026-11-20', new Date(2026, 11, 4)), 'naposledy před 2 týdny');
  });

  test('English is unchanged', () => {
    assert.equal(savingText({ basis: 'unit', percent: 23, unit: 'piece' }), '23% cheaper per piece');
    assert.equal(unitName('wash'), 'wash');
  });

  test('how often, in shopping trips', () => {
    assert.equal(rhythmText(1), 'every order');
    assert.equal(rhythmText(1.5), 'every 2nd order');
    assert.equal(rhythmText(3), 'every 3rd order');
    assert.equal(rhythmText(5), 'every 5 orders');
    assert.equal(rhythmText(null), '');
  });

  test('a label never claims more often than the share of trips supports', () => {
    assert.equal(itemRhythmText({ every: 1, frequency: 13, totalOrders: 13 }), 'every order');
    assert.equal(itemRhythmText({ every: 1, frequency: 11, totalOrders: 13 }), 'every order');
    assert.equal(itemRhythmText({ every: 1, frequency: 6, totalOrders: 13 }), 'every 2nd order');
    assert.equal(itemRhythmText({ every: 1, frequency: 9, totalOrders: 13 }), 'every 2nd order');
    assert.equal(itemRhythmText({ every: 4, frequency: 3, totalOrders: 13 }), 'every 4 orders');
    assert.equal(itemRhythmText({ frequency: 3, totalOrders: 13 }), '');
  });

  test('how long ago, in days, weeks or months', () => {
    const now = new Date(2026, 11, 4, 0, 30); // just after midnight still counts as 4 December
    const ago = (date) => lastBoughtText(date, now);
    assert.equal(ago('2026-12-04'), 'last bought today');
    assert.equal(ago('2026-12-03'), 'last bought yesterday');
    assert.equal(ago('2026-11-23'), 'last bought 11 days ago');
    assert.equal(ago('2026-11-20'), 'last bought 2 weeks ago');
    assert.equal(ago('2026-09-04'), 'last bought 3 months ago');
    assert.equal(ago(undefined), '');
  });
});
