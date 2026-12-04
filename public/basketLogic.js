import { t, getLanguage } from './i18n.js';

export function fmt(n) {
  return (n ?? 0).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kč';
}

export function basketKey(id) {
  return `b:${id}`;
}

// One slot per missing item: it holds whichever substitute is currently
// "active" (the one shown as the card), mirroring how a regular basket item
// holds whichever variant (usual or swapped-in alternative) is active.
export function missingKey(missingId) {
  return `m:${missingId}`;
}

// Discovery items are simple, independent picks — no variant swapping needed.
export function discoveryKey(id) {
  return `d:${id}`;
}

// "Used up" requests work like missing items: one slot per spoken request,
// holding whichever of its (up to 3) options is currently active.
export function usedUpKey(requestId) {
  return `u:${requestId}`;
}

export function activeOption(request, activeId) {
  const options = request.options ?? [];
  if (options.length === 0) return null;
  return options.find((o) => o.id === activeId) ?? options[0];
}

export function variantFor(item, activeId) {
  if (activeId == null || activeId === item.id) return item;
  return (item.alternatives ?? []).find((a) => a.id === activeId) ?? item;
}

// Same idea as variantFor, but for a missing item's substitutes list, which
// has no "original" to fall back to — default to the first substitute.
export function activeSubstitute(missingItem, activeId) {
  const subs = missingItem.substitutes ?? [];
  if (subs.length === 0) return null;
  return subs.find((s) => s.id === activeId) ?? subs[0];
}

export function priceOf(variant) {
  return variant.salePrice ?? variant.originalPrice ?? 0;
}

export function discountPercent(variant) {
  if (!variant.salePrice || !variant.originalPrice) return 0;
  return Math.round((1 - variant.salePrice / variant.originalPrice) * 100);
}

// One quantity control per item: a slot is { qty, accepted }, and stepping
// below 1 skips the item.
export function stepQuantity(slot, delta) {
  const qty = slot.qty + delta;
  return qty < 1 ? { ...slot, accepted: false } : { ...slot, accepted: true, qty };
}

// Putting a skipped item back restores your usual quantity.
export function addSlot(slot, usualQty) {
  return { ...slot, accepted: true, qty: Math.max(1, usualQty || 1) };
}

export function addLabel(usualQty) {
  return usualQty > 1 ? t('item.addQty', { n: usualQty }) : t('item.add');
}

// "kg", "piece" and the like, in the language on screen. An unknown unit is shown as sent.
export function unitName(unit) {
  const key = `unit.${unit}`;
  const name = t(key);
  return name === key ? unit : name;
}

// "every 2nd order": the usual gap between purchases, in shopping trips.
export function rhythmText(every) {
  if (!every) return '';
  if (every <= 1.25) return t('rhythm.every');
  const n = Math.max(2, Math.round(every));
  if (n === 2) return t('rhythm.second');
  if (n === 3) return t('rhythm.third');
  return t('rhythm.nth', { n });
}

// The usual gap alone can overstate things: six orders in a row out of thirteen
// has a typical gap of 1, yet "every order" would be untrue. So the label never
// claims more often than the share of trips supports.
export function itemRhythmText({ every, frequency, totalOrders }) {
  if (!every) return '';
  return rhythmText(frequency ? Math.max(every, totalOrders / frequency) : every);
}

// "last bought 2 weeks ago", from a date such as "2026-11-23".
export function lastBoughtText(date, now = new Date()) {
  if (!date) return '';
  const [year, month, day] = date.split('-').map(Number);
  const days = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(year, month - 1, day)) / 864e5);
  if (days <= 0) return t('last.today');
  if (days === 1) return t('last.yesterday');
  if (days < 14) return t('last.days', { n: days });
  if (days < 63) return t('last.weeks', { n: Math.round(days / 7) });
  return t('last.months', { n: Math.round(days / 30) });
}

// A clock time the way the language on screen writes it (24 hours in Czech).
export function clockText(time) {
  return new Date(time).toLocaleTimeString(getLanguage() === 'cs' ? 'cs-CZ' : [], { hour: '2-digit', minute: '2-digit' });
}

// Requests to show as chips: those without a card under "Used up". A fulfilled
// card doesn't count — the same words may have been asked for again since.
export function waitingRequests(pending, usedUp, fulfilled = new Set()) {
  const onCards = new Set(activeRequests(usedUp).filter((r) => !fulfilled.has(r.id)).map((r) => r.id));
  return pending.filter((r) => !onCards.has(r.id));
}

// A removed request stays in the list, flagged and without a state slot, so that
// "Undo" can put its card back where it was. It no longer counts or reaches the cart.
export function activeRequests(usedUp) {
  return usedUp.filter((r) => !r.removed);
}

// The tabs above the basket, in page order. An empty section gets no tab, except
// "Used up", which also holds the add box.
export function sectionTabs({ usedUp, missing, items, discovery }) {
  return [
    { id: 'usedUpSection', label: t('tab.usedUp'), count: activeRequests(usedUp).length, always: true },
    { id: 'missingSection', label: t('tab.missing'), count: missing.length },
    { id: 'readySection', label: t('tab.ready'), count: items.filter((item) => !item.probable).length },
    { id: 'probableSection', label: t('tab.probable'), count: items.filter((item) => item.probable).length },
    { id: 'discoverySection', label: t('tab.treats'), count: discovery.length },
  ]
    .filter((tab) => tab.always || tab.count > 0)
    .map(({ id, label, count }) => ({ id, label, count }));
}

// The section being read: the last one whose top has passed under the tab bar.
// `positions` are [{ id, top }] in page order, tops relative to the window. At
// the very end of the page the last section wins, however short it is.
export function activeSection(positions, line, atEnd = false) {
  if (positions.length === 0) return null;
  if (atEnd) return positions[positions.length - 1].id;
  const passed = positions.filter((p) => p.top <= line);
  return (passed[passed.length - 1] ?? positions[0]).id;
}

// The wording for a swap's saving against your usual item (worked out on the server).
export function savingText(saving) {
  if (!saving) return '';
  if (saving.basis === 'unit') return t('saving.unit', { percent: saving.percent, unit: unitName(saving.unit) });
  const decimals = Number.isInteger(saving.amount) ? 0 : 2;
  const amount = saving.amount.toLocaleString('cs-CZ', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return t('saving.pack', { amount });
}

// "205,29 Kč per kg". Empty when the unit is unknown — a bare number would mislead.
export function unitPriceText({ unitPrice, priceUnit }) {
  return unitPrice && priceUnit ? t('price.perUnit', { price: fmt(unitPrice), unit: unitName(priceUnit) }) : '';
}

export function computeSummary(items, missing, discovery, state, usedUp = []) {
  let count = 0;
  let total = 0;

  for (const request of usedUp) {
    const s = state.get(usedUpKey(request.id));
    if (s?.accepted) {
      const variant = activeOption(request, s.activeId);
      if (variant) {
        count += 1;
        total += priceOf(variant) * s.qty;
      }
    }
  }

  for (const item of items) {
    const s = state.get(basketKey(item.id));
    if (s?.accepted) {
      const variant = variantFor(item, s.activeId);
      count += 1;
      total += priceOf(variant) * s.qty;
    }
  }

  for (const missingItem of missing) {
    const s = state.get(missingKey(missingItem.id));
    if (s?.accepted) {
      const variant = activeSubstitute(missingItem, s.activeId);
      if (variant) {
        count += 1;
        total += priceOf(variant) * s.qty;
      }
    }
  }

  for (const d of discovery) {
    const s = state.get(discoveryKey(d.id));
    if (s?.accepted) {
      count += 1;
      total += priceOf(d) * s.qty;
    }
  }

  return { count, total };
}

export function buildCartPayload(items, missing, discovery, state, usedUp = []) {
  const payload = [];

  for (const request of usedUp) {
    const s = state.get(usedUpKey(request.id));
    if (s?.accepted) {
      const variant = activeOption(request, s.activeId);
      if (variant) payload.push({ id: variant.id, qty: s.qty });
    }
  }

  for (const item of items) {
    const s = state.get(basketKey(item.id));
    if (s?.accepted) {
      const variant = variantFor(item, s.activeId);
      payload.push({ id: variant.id, qty: s.qty });
    }
  }

  for (const missingItem of missing) {
    const s = state.get(missingKey(missingItem.id));
    if (s?.accepted) {
      const variant = activeSubstitute(missingItem, s.activeId);
      if (variant) payload.push({ id: variant.id, qty: s.qty });
    }
  }

  for (const d of discovery) {
    const s = state.get(discoveryKey(d.id));
    if (s?.accepted) payload.push({ id: d.id, qty: s.qty });
  }

  return payload;
}

// Requests whose pick is going into the cart — they leave the inbox once it's added.
// `done` holds requests already fulfilled, so a later update doesn't clear them again
// (the same words may have been asked for anew in the meantime).
export function requestPicks(usedUp, state, done = new Set()) {
  return usedUp.flatMap((request) => {
    const s = state.get(usedUpKey(request.id));
    if (done.has(request.id) || !s?.accepted) return [];
    const variant = activeOption(request, s.activeId);
    return variant ? [{ id: request.id, productId: variant.id }] : [];
  });
}

// How many products differ between the current selection and what was last sent.
export function pendingCartChanges(payload, record) {
  const now = new Map();
  for (const { id, qty } of payload) now.set(id, (now.get(id) ?? 0) + qty);
  const sent = new Map(record.map((r) => [r.id, r.want]));
  return [...new Set([...now.keys(), ...sent.keys()])]
    .filter((id) => (now.get(id) ?? 0) !== (sent.get(id) ?? 0))
    .length;
}

// "Milk, Bread, Eggs and 4 more" — a long list would push the bottom bar up the screen.
export function shortList(names, limit = 3) {
  if (names.length <= limit) return names.join(', ');
  return t('list.and', { names: names.slice(0, limit).join(', '), n: names.length - limit });
}

// Text made safe to place in HTML, including inside a quoted attribute. The DOM
// trick (textContent then innerHTML) leaves quotation marks alone, which let a
// request such as  x" onmouseover="...  break out of an attribute like aria-label.
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

// A long product description cut for the popup: at the end of a sentence if one falls
// in the last third, otherwise at a word, and marked with "…". Cut the plain text
// before escaping it for HTML, so an entity such as &amp; is never split in half.
export function shortDescription(text, max = 600) {
  const t = String(text ?? '').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const sentenceEnd = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
  if (sentenceEnd >= max * (2 / 3)) return `${head.slice(0, sentenceEnd + 1)} …`;
  const lastSpace = head.search(/\s\S*$/);
  const cut = lastSpace > 0 ? head.slice(0, lastSpace) : head;
  return `${cut.replace(/[\s,;:.\-–]+$/, '')}…`;
}

// What the cart button should say. `sync` is null until the first successful add.
export function cartButton(payload, sync) {
  if (!sync) return { label: t('cart.add'), done: false };
  // The Rohlik basket no longer holds what was sent: the safe next step is a new list.
  if (sync.gone) return { label: t('cart.newList'), done: false, startsOver: true };
  const changes = pendingCartChanges(payload, sync.record);
  if (changes > 0) return { label: t('cart.update', { n: changes }), done: false };
  const missing = sync.shortfalls.length;
  if (missing > 0) {
    // "landed" marks items that were in the cart and have since been taken out.
    const removed = sync.shortfalls.every((s) => s.landed);
    return { label: removed ? t('cart.putBack', { n: missing }) : t('cart.retry', { n: missing }), done: false };
  }
  if (sync.confirmed === 0) return { label: t('cart.updatedDone'), done: true };
  return { label: t('cart.inBasket', { n: sync.confirmed }), done: true };
}

export function findDisplayable(items, missing, discovery, id, usedUp = []) {
  for (const item of items) {
    if (item.id === id) return { ...item, kind: 'item' };
    const alt = (item.alternatives ?? []).find((a) => a.id === id);
    if (alt) return { ...alt, kind: 'alternative', forItem: item.name };
  }
  for (const m of missing) {
    const sub = (m.substitutes ?? []).find((s) => s.id === id);
    if (sub) return { ...sub, kind: 'substitute', forItem: m.name };
  }
  for (const d of discovery) {
    if (d.id === id) return { ...d, kind: 'discovery' };
  }
  // Last on purpose: if a requested product is also a regular basket item, show it as that.
  for (const request of usedUp) {
    const option = (request.options ?? []).find((o) => o.id === id);
    if (option) return { ...option, kind: 'usedUp', forItem: request.text };
  }
  return null;
}
