import {
  fmt,
  basketKey,
  missingKey,
  discoveryKey,
  usedUpKey,
  activeOption,
  requestPicks,
  cartButton,
  shortList,
  shortDescription,
  escapeHtml,
  activeRequests,
  stepQuantity,
  addSlot,
  addLabel,
  waitingRequests,
  sectionTabs,
  activeSection,
  savingText,
  unitPriceText,
  itemRhythmText,
  lastBoughtText,
  variantFor,
  activeSubstitute,
  priceOf,
  discountPercent,
  computeSummary,
  buildCartPayload,
  findDisplayable,
  clockText,
} from './basketLogic.js';
import { t, getLanguage, setLanguage, detectLanguage, LANGUAGE_KEY } from './i18n.js';
import { feedbackUrl } from './feedback.js';
import { isExpired, loadBasket, saveBasket, stillWanted } from './savedBasket.js';

const state = new Map();
const expanded = new Set();
let items = [];
let missing = [];
let discovery = [];
let usedUp = [];
let pendingRequests = [];
// Requests removed from the chips (cards keep their own flag), for "Undo".
let removedChips = [];
// What the last cart sync sent and confirmed; null until the first one.
let cartSync = null;
let cartBusy = false;
const fulfilledRequests = new Set();
// When the basket on screen was fetched (0 = none yet), and when you last changed it.
let generatedAt = 0;
let lastChangeAt = 0;
let totalOrders = 0;
let loading = false;

// Merely touching localStorage can throw when a browser blocks it.
const storage = (() => {
  try { return window.localStorage; } catch { return null; }
})();

const grid = document.getElementById('grid');
const readySection = document.getElementById('readySection');
const readyCount = document.getElementById('readyCount');
const welcomeState = document.getElementById('welcomeState');
const welcomeImage = document.getElementById('welcomeImage');
const welcomeTitle = document.getElementById('welcomeTitle');
const loadingRows = document.getElementById('loadingRows');
const missingSection = document.getElementById('missingSection');
const discoverySection = document.getElementById('discoverySection');
const probableSection = document.getElementById('probableSection');
const tabsEl = document.getElementById('sectionTabs');
const usedUpTitle = document.getElementById('usedUpTitle');
const usedUpCount = document.getElementById('usedUpCount');
const usedUpList = document.getElementById('usedUpList');
const requestForm = document.getElementById('requestForm');
const requestInput = document.getElementById('requestInput');
const pendingEl = document.getElementById('pendingRequests');
const statusEl = document.getElementById('status');
const summaryBar = document.getElementById('summaryBar');
const generateBtn = document.getElementById('generateBtn');
const addBtn = document.getElementById('addBtn');
const rohlikLink = document.getElementById('rohlikLink');
const cartNote = document.getElementById('cartNote');
const modalWrap = document.getElementById('modalWrap');
const modalCard = document.getElementById('modalCard');

// Messages are remembered as a key plus values, not as finished text, so they can
// be written again in the other language when you switch.
let statusMsg = null;
function setStatus(key, params) {
  statusMsg = key ? { key, params } : null;
  paintStatus();
}

function paintStatus() {
  if (!statusMsg) { statusEl.textContent = ''; return; }
  const suffix = statusMsg.keepError ? t('status.keepFailedSuffix', { error: statusMsg.keepError }) : '';
  statusEl.textContent = t(statusMsg.key, statusMsg.params) + suffix;
}

// HTML built from a message: always escaped, whatever the message holds.
const te = (key, params) => escapeHtml(t(key, params));

let generateKey = 'button.refresh';
function setGenerateLabel(key) {
  generateKey = key;
  generateBtn.textContent = t(key);
}

let greetingName = '';
function paintWelcome() {
  welcomeTitle.textContent = greetingName ? t('welcome.helloName', { name: greetingName }) : t('welcome.hello');
}

let appVersion = '';
function paintFeedbackLink() {
  document.getElementById('feedbackLink').href = feedbackUrl(getLanguage(), appVersion);
}

function applyStaticText() {
  document.documentElement.lang = getLanguage();
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const b of document.querySelectorAll('.lang-toggle [data-lang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === getLanguage()));
  }
  paintWelcome();
  paintFeedbackLink();
}


async function loadWelcomeImage() {
  try {
    const res = await fetch('/api/random-animal-image');
    if (!res.ok) return;
    const data = await res.json();
    welcomeImage.src = data.url;
    welcomeImage.alt = data.alt;
  } catch {
    // decorative only — leave the image blank if this fails
  }
}

// The name in the greeting is a personal setting (GREETING_NAME in server/.env),
// so it isn't written into the page itself.
async function loadGreeting() {
  try {
    const res = await fetch('/api/greeting');
    if (!res.ok) return;
    const { name } = await res.json();
    greetingName = name ?? '';
    paintWelcome();
  } catch {
    // the plain "Hello!" stays
  }
}

// Only used to fill in the version on the feedback form.
async function loadVersion() {
  try {
    const res = await fetch('/api/version');
    if (!res.ok) return;
    appVersion = (await res.json()).version ?? '';
    paintFeedbackLink();
  } catch {
    // the form still opens, just without the version
  }
}

loadWelcomeImage();
loadGreeting();
loadVersion();

const SKELETON_ROW = `
  <div class="item">
    <div class="item-main">
      <div class="item-thumb skeleton"></div>
      <div class="item-info">
        <div class="skeleton skeleton-line" style="width: 85%"></div>
        <div class="skeleton skeleton-line" style="width: 60%"></div>
        <div class="skeleton skeleton-line" style="width: 30%"></div>
      </div>
      <div class="item-control"><div class="skeleton skeleton-control"></div></div>
    </div>
  </div>`;
loadingRows.innerHTML = SKELETON_ROW.repeat(6);

const clockTime = clockText;

function save({ changed = true } = {}) {
  if (!generatedAt) return;
  if (changed) lastChangeAt = Date.now();
  saveBasket(storage, {
    savedAt: lastChangeAt,
    generatedAt,
    basket: { items, missing, discovery, usedUp, totalOrders },
    state,
    cartSync,
    fulfilled: fulfilledRequests,
  });
}

// Placeholder rows stand in while fetching. The welcome picture stays up too,
// until there is a basket to show.
function showLoading() {
  loading = true;
  generateBtn.disabled = true;
  setGenerateLabel('button.loading');
  welcomeState.hidden = generatedAt > 0;
  loadingRows.hidden = false;
  for (const el of [readySection, probableSection, missingSection, discoverySection, tabsEl, usedUpTitle, usedUpList, summaryBar]) el.hidden = true;
}

function showBasket() {
  loadingRows.hidden = true;
  welcomeState.hidden = true;
  readySection.hidden = false;
  usedUpList.hidden = false;
  if (items.length === 0 && missing.length === 0 && discovery.length === 0 && usedUp.length === 0) {
    grid.innerHTML = `<p class="empty-state">${te('status.empty')}</p>`;
    readyCount.textContent = 0;
  } else {
    render();
    summaryBar.hidden = false;
  }
}

async function generateBasket() {
  if (loading || cartBusy) return;
  showLoading();
  setStatus('status.fetching');
  try {
    const res = await fetch('/api/basket');
    if (!res.ok) throw new Error((await res.json()).error || res.statusText);
    const data = await res.json();
    items = data.items;
    missing = data.missingItems ?? [];
    discovery = data.discovery ?? [];
    usedUp = data.usedUp ?? [];
    totalOrders = data.totalOrders;
    state.clear();
    expanded.clear();
    removedChips = [];
    // A fresh list starts a fresh cart session. Syncing tops up rather than
    // stacks, so what is already in the Rohlik basket won't be added twice.
    cartSync = null;
    fulfilledRequests.clear();
    showCartNote('');

    items.forEach((it) => {
      // Regulars start ticked; "probably due" ones are only offered.
      state.set(basketKey(it.id), { qty: it.suggestedQty, accepted: !it.probable, activeId: it.id });
    });
    missing.forEach((m) => {
      if ((m.substitutes ?? []).length > 0) {
        state.set(missingKey(m.id), { qty: m.suggestedQty || 1, accepted: false, activeId: m.substitutes[0].id });
      }
    });
    discovery.forEach((d) => {
      state.set(discoveryKey(d.id), { qty: 1, accepted: false });
    });
    // Someone explicitly asked for these, so the top match starts selected.
    usedUp.forEach((r) => {
      if ((r.options ?? []).length > 0) {
        state.set(usedUpKey(r.id), { qty: 1, accepted: true, activeId: r.options[0].id });
      }
    });

    generatedAt = Date.now();
    showBasket();
    save();
    statusMsg = { key: 'status.generated', params: { n: data.totalOrders }, keepError: data.keep?.error };
    paintStatus();
    loadPendingRequests();
  } catch (err) {
    // A failed refresh keeps what you had, choices included.
    if (generatedAt) {
      showBasket();
      setStatus('status.refreshFailed', { error: err.message, time: clockTime(generatedAt) });
    } else {
      loadingRows.hidden = true;
      usedUpList.hidden = false;
      setStatus('status.loadFailed', { error: err.message });
    }
  } finally {
    loading = false;
    generateBtn.disabled = false;
    setGenerateLabel(generatedAt ? 'button.refresh' : 'button.tryAgain');
  }
}

// Puts a saved basket back on screen. False if it can't be shown.
function restore(saved) {
  try {
    ({ items, missing, discovery, usedUp, totalOrders } = saved.basket);
    state.clear();
    saved.state.forEach((slot, key) => state.set(key, slot));
    cartSync = saved.cartSync;
    saved.fulfilled.forEach((id) => fulfilledRequests.add(id));
    generatedAt = saved.generatedAt;
    lastChangeAt = saved.savedAt;
    showBasket();
    setGenerateLabel('button.refresh');
    setStatus('status.restored', { time: clockTime(generatedAt) });
    return true;
  } catch (err) {
    console.error('Could not restore the saved basket:', err);
    generatedAt = 0;
    return false;
  }
}

function render() {
  usedUpTitle.hidden = false;
  usedUpCount.textContent = activeRequests(usedUp).length;
  usedUpList.innerHTML = usedUp.map(usedUpHtml).join('');
  const regulars = items.filter((item) => !item.probable);
  readySection.hidden = regulars.length === 0;
  readyCount.textContent = regulars.length;
  grid.innerHTML = regulars.map(readyHtml).join('');
  renderSection(probableSection, t('section.probable'), items.filter((item) => item.probable).map(readyHtml), t('section.probableHint'));
  renderSection(missingSection, t('section.missing'), missing.map(missingHtml));
  renderSection(discoverySection, t('section.treats'), discovery.map(discoveryHtml));
  renderPendingRequests();
  updateSummary();
  renderTabs();
}

function renderSection(section, title, rows, hint = '') {
  section.hidden = rows.length === 0;
  section.innerHTML = rows.length === 0
    ? ''
    : `<h2 class="section-title">${escapeHtml(title)} <span class="section-count">${rows.length}</span></h2>${hint ? `<p class="section-hint">${escapeHtml(hint)}</p>` : ''}<div class="item-list">${rows.join('')}</div>`;
}

function renderTabs() {
  tabsEl.innerHTML = sectionTabs({ usedUp, missing, items, discovery })
    .map((tab) => `<a class="section-tab" href="#${tab.id}" data-target="${tab.id}">${escapeHtml(tab.label)} <span>${tab.count}</span></a>`)
    .join('');
  tabsEl.hidden = false;
  markActiveTab();
}

function markActiveTab() {
  if (tabsEl.hidden) return;
  const tabs = [...tabsEl.querySelectorAll('[data-target]')];
  const positions = tabs.map((a) => ({ id: a.dataset.target, top: document.getElementById(a.dataset.target).getBoundingClientRect().top }));
  const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  // A little below the bar, so a section jumped to counts as being read.
  const active = activeSection(positions, tabsEl.getBoundingClientRect().height + 12, atEnd);
  for (const a of tabs) {
    const current = a.dataset.target === active;
    a.classList.toggle('active', current);
    if (current) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}

// Scroll without adding "#section" to the address, so Back and reload behave.
tabsEl.addEventListener('click', (e) => {
  const link = e.target.closest('[data-target]');
  if (!link) return;
  e.preventDefault();
  document.getElementById(link.dataset.target).scrollIntoView({ block: 'start' });
});
window.addEventListener('scroll', markActiveTab, { passive: true });
window.addEventListener('resize', markActiveTab);

// The one row used by every section. `key` identifies the state slot; request ids
// inside it are normalised to [a-z0-9 ] by the server, so it is safe in a quoted
// inline handler (escapeHtml is belt-and-braces).
function itemHtml({ key, product, meta, usualQty, markSkipped = false, notes = [], swaps = [], more = '' }) {
  const slot = state.get(key);
  const k = escapeHtml(key);
  const skipped = !slot.accepted;
  const discount = discountPercent(product);
  const image = product.image ? `<img class="item-img" src="${escapeHtml(product.image)}" alt="" loading="lazy">` : '';
  // A screen reader lands on these buttons one by one, so each must say which product.
  const nameForLabel = escapeHtml(product.name);
  const control = skipped
    ? `<button class="add-btn" aria-label="${escapeHtml(addLabel(usualQty))}: ${nameForLabel}" onclick="addItem('${k}', ${usualQty})">${escapeHtml(addLabel(usualQty))}</button>`
    : `<div class="stepper">
        <button aria-label="${te(slot.qty === 1 ? 'item.skip' : 'item.oneFewer')}: ${nameForLabel}" onclick="stepItem('${k}', -1)">−</button>
        <span>${slot.qty}</span>
        <button aria-label="${te('item.oneMore')}: ${nameForLabel}" onclick="stepItem('${k}', 1)">+</button>
      </div>`;

  return `
    <article class="item${skipped ? ' skipped' : ''}" data-key="${k}">
      <div class="item-main">
        <button class="item-thumb" tabindex="-1" aria-hidden="true" onclick="openDetail(${product.id})">
          ${discount ? `<span class="badge-discount">-${discount}%</span>` : ''}
          ${image}
        </button>
        <div class="item-info">
          <button class="item-name" onclick="openDetail(${product.id})">${escapeHtml(product.name)}</button>
          <div class="item-meta">${skipped && markSkipped ? te('item.skipped') + ' · ' : ''}${escapeHtml(meta)}</div>
          <div class="item-price">
            <span class="price-sale">${fmt(priceOf(product))}</span>
            ${product.salePrice ? `<span class="price-orig">${fmt(product.originalPrice)}</span>` : ''}
          </div>
        </div>
        <div class="item-control">${control}</div>
      </div>
      ${notes.map((n) => `<div class="item-note${n.warning ? ' warning' : ''}">${escapeHtml(n.text)}</div>`).join('')}
      ${swaps.join('')}
      ${more}
    </article>`;
}

function joinMeta(...parts) {
  return parts.filter(Boolean).join(' · ');
}

function readyHtml(item) {
  const slot = state.get(basketKey(item.id));
  const variant = variantFor(item, slot.activeId);
  return itemHtml({
    key: basketKey(item.id),
    product: variant,
    meta: joinMeta(variant.amount, itemRhythmText(item), lastBoughtText(item.lastBought)),
    usualQty: item.suggestedQty,
    markSkipped: !item.probable, // never ticked is not the same as skipped
    swaps: (item.alternatives ?? []).map((alt) => swapHtml(item, alt, slot.activeId === alt.id)),
  });
}

function swapHtml(item, alt, active) {
  const saving = alt.saving?.basis === 'pack' ? t('swap.cheaper', { saving: savingText(alt.saving) }) : savingText(alt.saving);
  const detail = active ? t('swap.yourUsual', { name: item.name }) : joinMeta(alt.name, alt.amount, fmt(priceOf(alt)));
  return `
    <button class="swap-strip" onclick="useAlternative(${item.id}, ${active ? item.id : alt.id})">
      <span class="swap-text">
        <span class="swap-saving">${active ? te('swap.swapped') : escapeHtml(saving)}</span>
        <span class="swap-detail">${escapeHtml(detail)}</span>
      </span>
      <span class="row-action">${te(active ? 'button.undo' : 'button.swap')}</span>
    </button>`;
}

// "N other options": a toggle plus, when open, one "Choose" row per option.
function optionsHtml(key, others, nounKey, describe) {
  if (others.length === 0) return '';
  const k = escapeHtml(key);
  const open = expanded.has(key);
  const count = t(nounKey, { n: others.length });
  const label = open ? t('options.hide', { label: count }) : count;
  const rows = others.map((option) => `
    <button class="option" onclick="chooseOption('${k}', ${option.id})">
      ${option.image ? `<img class="option-img" src="${escapeHtml(option.image)}" alt="" loading="lazy">` : ''}
      <span class="option-text">
        <span class="option-name">${escapeHtml(option.name)}</span>
        <span class="option-detail">${escapeHtml(describe(option))}</span>
      </span>
      <span class="row-action">${te('button.choose')}</span>
    </button>`).join('');
  return `
    <button class="link-btn" aria-expanded="${open}" onclick="toggleOptions('${k}')">${escapeHtml(label)}</button>
    ${open ? `<div class="item-options">${rows}</div>` : ''}`;
}

function describeOption(option) {
  const discount = discountPercent(option);
  return joinMeta(option.amount, fmt(priceOf(option)), discount ? `-${discount}%` : '');
}

function optionOriginText(option) {
  return t(option.source === 'history' ? 'item.youBuyOften' : 'item.newToYou');
}

function removeRequestHtml(r) {
  return `<button class="link-btn remove" onclick="dismissRequest('${escapeHtml(r.id)}')">${te('request.remove')}</button>`;
}

function undoButtonHtml(id, text, className) {
  const rid = escapeHtml(id);
  return `<button class="${className}" data-undo="${rid}" aria-label="${te('request.undoAria', { text })}" onclick="undoRemove('${rid}')">${te('button.undo')}</button>`;
}

function usedUpHtml(r) {
  if (r.removed) {
    return `
      <article class="item removed">
        <span class="removed-text">${te('request.removed', { text: r.text })}</span>
        ${undoButtonHtml(r.id, r.text, 'link-btn')}
      </article>`;
  }
  const options = r.options ?? [];
  if (options.length === 0) {
    return `
      <article class="item">
        <div class="item-plain">${escapeHtml(r.text)}</div>
        <div class="item-meta">${te('request.noMatch')}</div>
        ${removeRequestHtml(r)}
      </article>`;
  }

  const key = usedUpKey(r.id);
  const slot = state.get(key);
  const variant = activeOption(r, slot.activeId);
  const others = options.filter((o) => o.id !== variant.id);
  const inCart = slot.accepted && cartSync?.record.some((entry) => entry.id === variant.id && entry.want > 0)
    && !cartSync.gone && !cartSync.shortfalls.some((short) => short.id === variant.id);
  const notes = [{ text: t('request.asked', { text: r.text }) }];
  if (variant.inBasket) notes.push({ text: t('request.alsoUsual'), warning: true });
  if (inCart) notes.push({ text: t('item.inBasket') });
  // Once fulfilled there is no request left to remove — skipping + update takes it out.
  // With other options, "remove" sits inside the opened list to keep the row short.
  const canRemove = !fulfilledRequests.has(r.id) && (others.length === 0 || expanded.has(key));

  return itemHtml({
    key,
    product: variant,
    meta: joinMeta(variant.amount, optionOriginText(variant)),
    usualQty: 1,
    markSkipped: true,
    notes,
    more: optionsHtml(key, others, 'options.otherOptions', (o) => joinMeta(describeOption(o), optionOriginText(o)))
      + (canRemove ? removeRequestHtml(r) : ''),
  });
}

function missingReasonText(reason) {
  if (reason === 'preorder') return t('reason.preorder');
  if (reason === 'unavailable') return t('reason.unavailable');
  return t('reason.gone');
}

function missingHtml(m) {
  const subs = m.substitutes ?? [];
  const reason = missingReasonText(m.reason);
  if (subs.length === 0) {
    return `
      <article class="item">
        <div class="item-plain">${escapeHtml(m.name)}</div>
        <div class="item-meta">${te('item.missingNoSub', { n: m.frequency, total: m.totalOrders, reason })}</div>
      </article>`;
  }

  const key = missingKey(m.id);
  const variant = activeSubstitute(m, state.get(key).activeId);
  return itemHtml({
    key,
    product: variant,
    meta: joinMeta(variant.amount, t('item.usuallyBought', { n: m.frequency, total: m.totalOrders })),
    usualQty: m.suggestedQty || 1,
    notes: [{ text: t('item.insteadOf', { name: m.name, reason }), warning: true }],
    more: optionsHtml(key, subs.filter((sub) => sub.id !== variant.id), 'options.otherSubstitutes', describeOption),
  });
}

function discoveryHtml(d) {
  const category = categoryLabel(d.category);
  return itemHtml({ key: discoveryKey(d.id), product: d, meta: joinMeta(category, d.amount), usualQty: 1 });
}

function updateSummary() {
  const { count, total } = computeSummary(items, missing, discovery, state, usedUp);
  document.getElementById('selectedText').textContent = t('summary.selected', { n: count });
  document.getElementById('total').textContent = fmt(total);
  updateCartButtons();
}

function currentPayload() {
  return buildCartPayload(items, missing, discovery, state, usedUp);
}

// Once something is in the basket, the next step is checkout — so the highlight
// moves to "Take me to Rohlik" until there are changes to send again.
function updateCartButtons() {
  if (cartBusy) return;
  const { label, done } = cartButton(currentPayload(), cartSync);
  addBtn.textContent = label;
  addBtn.classList.toggle('btn-done', done);
  addBtn.classList.toggle('btn-primary', !done);
  rohlikLink.classList.toggle('btn-primary', done);
}

// Like the status line, the note under the totals is kept as a recipe for its text,
// so switching language writes it again.
let noteRender = null;
function paintNote(text, warning) {
  cartNote.textContent = text;
  cartNote.classList.toggle('warning', warning);
  cartNote.hidden = !text;
}
function setNote(render) {
  noteRender = render;
  if (render) render();
  else paintNote('', false);
}
// `textFn` returns the text when called; pass nothing to clear the note.
function showCartNote(textFn, warning = false) {
  setNote(textFn ? () => paintNote(textFn(), warning) : null);
}

function productNames(shortfalls) {
  return shortList(shortfalls.map((s) => findDisplayable(items, missing, discovery, s.id, usedUp)?.name ?? t('list.product', { id: s.id })));
}

function cartResultNote({ changed, shortfalls, error, keep }) {
  const when = Date.now();
  return () => {
    const time = clockTime(when);
    const parts = [];
    if (shortfalls.length > 0) {
      parts.push(t(error ? 'cart.notAddedError' : 'cart.notAdded', { names: productNames(shortfalls), error }));
    } else {
      parts.push(t(changed > 0 ? 'cart.basketUpdated' : 'cart.upToDate', { time }));
    }
    if (keep?.error) parts.push(t('cart.keepStill', { error: keep.error }));
    else if (keep?.deleted > 0) parts.push(t('cart.keepCleared', { n: keep.deleted }));
    return parts.join(' ');
  };
}

// Shown when the Rohlik basket no longer holds what was sent. Re-adding is possible, but
// deliberately the smaller, second choice.
function showGoneNote() {
  setNote(() => {
    paintNote(t('cart.gone'), true);
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'note-btn';
    again.textContent = t('cart.addAgain');
    again.addEventListener('click', () => sendToCart({ refill: true }));
    cartNote.append(again);
  });
}

let lastCartCheck = 0;

// After time away (checking out, editing on Rohlik), compare the real cart with
// what was sent. Only reads; if it fails, the server still guards the next add.
async function verifyCart() {
  const checked = cartSync;
  if (!checked || cartBusy || loading || Date.now() - lastCartCheck < 3000) return;
  lastCartCheck = Date.now();
  try {
    const res = await fetch('/api/cart/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ record: checked.record }),
    });
    if (!res.ok) return;
    const found = await res.json();
    // Ignore the answer if a new basket or cart update happened meanwhile.
    if (cartSync !== checked || cartBusy || loading) return;
    const wasOff = checked.gone || checked.shortfalls.length > 0;
    cartSync = { ...checked, gone: found.gone, shortfalls: found.shortfalls, confirmed: found.confirmed };
    if (found.gone) {
      showGoneNote();
    } else if (found.shortfalls.length > 0) {
      const removed = found.shortfalls.filter((s) => s.landed);
      const key = removed.length === found.shortfalls.length ? 'cart.noLonger' : 'cart.notIn';
      const shortfalls = found.shortfalls;
      showCartNote(() => t(key, { names: productNames(shortfalls) }), true);
    } else if (wasOff) {
      showCartNote(() => t('cart.matches'));
    }
    render();
    save({ changed: false });
  } catch {
    // offline or server restarting
  }
}

// Every change to the basket is drawn and saved.
function changed() {
  render();
  save();
}

window.stepItem = (key, delta) => {
  state.set(key, stepQuantity(state.get(key), delta));
  changed();
};

window.addItem = (key, usualQty) => {
  state.set(key, addSlot(state.get(key), usualQty));
  changed();
};

// Swapping on a skipped item also selects it, at the usual quantity.
window.useAlternative = (itemId, newActiveId) => {
  const key = basketKey(itemId);
  let slot = state.get(key);
  if (!slot.accepted) slot = addSlot(slot, items.find((it) => it.id === itemId)?.suggestedQty);
  state.set(key, { ...slot, activeId: newActiveId });
  changed();
};

// Picking a "used up" match means you want it; picking a substitute for a missing
// item only changes which one is shown.
window.chooseOption = (key, productId) => {
  const slot = state.get(key);
  const isRequest = usedUp.some((r) => usedUpKey(r.id) === key);
  state.set(key, { ...slot, activeId: productId, accepted: isRequest ? true : slot.accepted });
  expanded.delete(key);
  changed();
};

window.toggleOptions = (key) => {
  if (expanded.has(key)) expanded.delete(key);
  else expanded.add(key);
  render();
};

// After a request is removed or restored: redraw whatever shows it.
function redrawRequests() {
  if (summaryBar.hidden) renderPendingRequests();
  else changed();
}

// Works for both a pending chip and an already-matched row. The request is deleted
// right away; "Undo" adds it again, so nothing depends on a countdown.
window.dismissRequest = async (id) => {
  // A fulfilled card has no request left, so an × with its id belongs to a chip.
  const card = usedUp.find((r) => r.id === id && !r.removed && !fulfilledRequests.has(id));
  const text = card?.text ?? pendingRequests.find((r) => r.id === id)?.text;
  if (!text) return;
  try {
    const res = await fetch(`/api/requests/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(res.statusText);
    if (card) {
      card.removed = true;
      card.slot = state.get(usedUpKey(id)) ?? null;
      state.delete(usedUpKey(id));
      expanded.delete(usedUpKey(id));
    } else {
      removedChips = [...removedChips.filter((r) => r.id !== id), { id, text }];
    }
    pendingRequests = pendingRequests.filter((r) => r.id !== id);
    redrawRequests();
    setStatus('status.removed', { text });
    document.querySelector(`[data-undo="${id}"]`)?.focus({ preventScroll: true });
    await loadPendingRequests();
  } catch (err) {
    setStatus('status.removeFailed', { error: err.message });
  }
};

window.undoRemove = async (id) => {
  const card = usedUp.find((r) => r.id === id && r.removed);
  const text = card?.text ?? removedChips.find((r) => r.id === id)?.text;
  if (!text) return;
  try {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error((await res.json()).error || res.statusText);
    if (card) {
      // Back as it was: same product, same quantity, selected or not.
      if (card.slot) state.set(usedUpKey(id), card.slot);
      delete card.removed;
      delete card.slot;
    }
    removedChips = removedChips.filter((r) => r.id !== id);
    await loadPendingRequests();
    redrawRequests();
    setStatus('status.back', { text });
  } catch (err) {
    setStatus('status.undoFailed', { error: err.message });
  }
};

function categoryLabel(category) {
  const key = `category.${category}`;
  const name = t(key);
  if (name !== key) return name;
  const raw = String(category ?? '');
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function detailContextLine(it) {
  if (it.kind === 'item') {
    return `<div style="font-size:12px;color:var(--text-muted);margin-top:10px">${te('detail.bought', { n: it.frequency, total: it.totalOrders })}</div>`;
  }
  if (it.kind === 'alternative' || it.kind === 'substitute') {
    return `<div style="font-size:12px;color:var(--text-muted);margin-top:10px">${te('detail.alternative', { name: it.forItem })}</div>`;
  }
  if (it.kind === 'usedUp') {
    const origin = t(it.source === 'history' ? 'item.youBuyOften' : 'item.newToYou');
    return `<div style="font-size:12px;color:var(--text-muted);margin-top:10px">${te('detail.match', { name: it.forItem, origin })}</div>`;
  }
  if (it.kind === 'discovery') {
    return `<div style="font-size:12px;color:var(--text-muted);margin-top:10px">${te('detail.outside', { category: categoryLabel(it.category) })}</div>`;
  }
  return '';
}

let openDetailId = null;

window.openDetail = (id) => {
  const it = findDisplayable(items, missing, discovery, id, usedUp);
  if (!it) return;
  openDetailId = id;
  const price = priceOf(it);
  modalCard.innerHTML = `
    <button class="modal-close" aria-label="${te('button.close')}" onclick="closeDetail()">×</button>
    ${it.image ? `<img class="modal-img" src="${escapeHtml(it.image)}" alt="">` : ''}
    <h2 id="modalTitle" class="modal-title">${escapeHtml(it.name)}</h2>
    <div style="font-size:13px;color:var(--text-secondary);margin-top:4px">${escapeHtml(it.amount || '')}${it.origin ? ' · ' + escapeHtml(it.origin) : ''}</div>
    <div style="font-size:16px;font-weight:700;margin-top:8px;color:var(--green-dark)">
      ${fmt(price)}
      ${it.salePrice ? `<span style="font-size:12px;color:var(--text-muted);text-decoration:line-through;font-weight:400">${fmt(it.originalPrice)}</span>` : ''}
    </div>
    ${unitPriceText(it) ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px">${escapeHtml(unitPriceText(it))}</div>` : ''}
    ${it.description ? `<div style="font-size:13px;color:var(--ink);margin-top:10px;line-height:1.6;white-space:pre-line">${escapeHtml(shortDescription(it.description))}</div>` : ''}
    ${detailContextLine(it)}
    ${it.availabilityReason ? `<div style="font-size:12px;color:var(--amber-text);margin-top:6px">${escapeHtml(it.availabilityReason)}</div>` : ''}
  `;
  if (modalWrap.open) return;
  // Remember the item, not the button: the list can be redrawn while the popup is up.
  detailOpenedFrom = document.activeElement?.closest?.('.item')?.dataset.key ?? null;
  modalWrap.showModal();
  modalCard.scrollTop = 0;
};

let detailOpenedFrom = null;

window.closeDetail = () => {
  modalWrap.close();
};

// The card fills the dialog, so a click that lands on the dialog itself was outside it.
modalWrap.addEventListener('click', (e) => {
  if (e.target === modalWrap) closeDetail();
});

// Put keyboard and screen reader users back on that item's name (Escape included).
// The name, even if the picture was tapped: screen readers can't see the picture button.
modalWrap.addEventListener('close', () => {
  if (!detailOpenedFrom) return;
  document.querySelector(`.item[data-key="${detailOpenedFrom}"] .item-name`)?.focus({ preventScroll: true });
});

addBtn.addEventListener('click', () => {
  if (cartButton(currentPayload(), cartSync).startsOver) generateBasket();
  else sendToCart();
});

let busyKey = null;

async function sendToCart({ refill = false } = {}) {
  if (cartBusy || loading) return;
  const payload = currentPayload();
  const previous = cartSync?.record ?? [];
  if (payload.length === 0 && previous.length === 0) {
    showCartNote(() => t('cart.nothing'), true);
    return;
  }
  cartBusy = true;
  addBtn.disabled = true;
  generateBtn.disabled = true;
  busyKey = cartSync ? 'cart.updating' : 'cart.adding';
  addBtn.textContent = t(busyKey);
  showCartNote('');
  try {
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: payload, previous, refill, requests: requestPicks(usedUp, state, fulfilledRequests) }),
    });
    if (!res.ok) throw new Error((await res.json()).error || res.statusText);
    const result = await res.json();
    cartSync = { record: result.record, shortfalls: result.shortfalls, confirmed: result.confirmed, gone: result.gone };
    result.fulfilled.forEach((id) => fulfilledRequests.add(id));
    // "gone": the server found the cart emptied and wrote nothing.
    if (result.gone) showGoneNote();
    else showCartNote(cartResultNote(result), result.shortfalls.length > 0 || Boolean(result.keep?.error));
    loadPendingRequests();
  } catch (err) {
    showCartNote(() => t('cart.failed', { error: err.message }), true);
  } finally {
    cartBusy = false;
    addBtn.disabled = false;
    generateBtn.disabled = false;
    changed();
  }
}

generateBtn.addEventListener('click', generateBasket);

// Items waiting in the inbox (asked for, not yet matched). Matching happens when
// a basket is fetched, so stock and prices are live at the moment you shop.
async function loadPendingRequests() {
  try {
    const res = await fetch('/api/requests');
    if (!res.ok) return false;
    pendingRequests = (await res.json()).requests ?? [];
  } catch {
    return false;
  }
  renderPendingRequests();
  return true;
}

function renderPendingRequests() {
  const waiting = waitingRequests(pendingRequests, usedUp, fulfilledRequests);
  // Asked for again since being removed (by voice, say): the chip replaces the Undo.
  const removed = removedChips.filter((r) => !pendingRequests.some((p) => p.id === r.id));
  pendingEl.hidden = waiting.length + removed.length === 0;
  const chips = waiting.map((r) => `
    <span class="pending-chip">${escapeHtml(r.text)}
      <button class="chip-remove" aria-label="${te('request.removeChip', { text: r.text })}" onclick="dismissRequest('${escapeHtml(r.id)}')">×</button>
    </span>`).join('');
  const undos = removed.map((r) => `
    <span class="pending-chip removed">${te('request.removed', { text: r.text })}
      ${undoButtonHtml(r.id, r.text, 'chip-undo')}
    </span>`).join('');
  pendingEl.innerHTML = (waiting.length > 0 ? `<span>${te('request.notMatched')}</span>${chips}` : '') + undos;
}

requestForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = requestInput.value.trim();
  if (!text) return;
  try {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error((await res.json()).error || res.statusText);
    const { added } = await res.json();
    requestInput.value = '';
    setStatus(added ? 'status.added' : 'status.alreadyAsked', { text });
    await loadPendingRequests();
  } catch (err) {
    setStatus('status.addFailed', { error: err.message });
  }
});

// Show what is stored right away, then fold in anything added by voice via Google Keep.
async function syncKeepRequests() {
  try {
    const res = await fetch('/api/requests/sync', { method: 'POST' });
    if (!res.ok) return;
    const { requests, keep } = await res.json();
    pendingRequests = requests ?? [];
    renderPendingRequests();
    if (keep?.error) setStatus('status.keepFailed', { error: keep.error });
    else if (keep?.imported > 0) setStatus('status.keepPicked', { n: keep.imported });
  } catch {
    // offline or server restarting — the stored list is already showing
  }
}

// Switching language rewrites everything on screen in place: fixed text, the list,
// the open popup, the status line and the note under the totals.
function relocalize() {
  applyStaticText();
  setGenerateLabel(generateKey);
  paintStatus();
  noteRender?.();
  if (generatedAt && !loading) {
    showBasket();
    if (cartBusy) addBtn.textContent = t(busyKey);
  }
  if (modalWrap.open && openDetailId !== null) window.openDetail(openDetailId);
}

function chooseLanguage(lang) {
  setLanguage(lang);
  try { storage?.setItem(LANGUAGE_KEY, getLanguage()); } catch { /* the choice just isn't remembered */ }
  relocalize();
}

for (const button of document.querySelectorAll('.lang-toggle [data-lang]')) {
  button.addEventListener('click', () => chooseLanguage(button.dataset.lang));
}

// Opening the page shows the basket you were working on, or fetches a new one.
async function start() {
  const saved = loadBasket(storage);
  if (!saved || !restore(saved)) {
    // Fetching a basket also pulls from Google Keep, so no separate sync here.
    loadPendingRequests();
    await generateBasket();
    return;
  }
  if (cartSync?.gone) showGoneNote();
  if (await loadPendingRequests()) {
    usedUp = stillWanted(usedUp, pendingRequests, fulfilledRequests);
    render();
    save({ changed: false });
  }
  syncKeepRequests();
  verifyCart();
}

// Coming back to the page: an old basket is replaced, a current one is checked
// against the cart. Phones keep pages in memory, so this needn't be a reload.
function onReturn() {
  if (document.visibilityState !== 'visible' || !generatedAt) return;
  if (isExpired(lastChangeAt)) generateBasket();
  else verifyCart();
}
document.addEventListener('visibilitychange', onReturn);
// Switching between windows on a computer doesn't change visibility.
window.addEventListener('focus', onReturn);

let savedLanguage = null;
try { savedLanguage = storage?.getItem(LANGUAGE_KEY); } catch { /* blocked storage: detect from the browser */ }
setLanguage(detectLanguage(savedLanguage, navigator.languages));
applyStaticText();
setGenerateLabel('button.refresh');
start();
