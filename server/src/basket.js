import { callTool as defaultCallTool } from './mcpClient.js';
import { computeUsedUp } from './usedUp.js';
import { compareToUsual, parsePackSize } from './savings.js';
import { fetchHistory, toTrips, predictDue, productRhythms, MIN_PURCHASES, PROBABLE_LIMIT } from './predict.js';

export const ALT_LIMIT = 2;
export const PRICE_RATIO_MIN = 0.3;
export const PRICE_RATIO_MAX = 3;
const CDN_BASE = 'https://cdn.rohlik.cz';
const CANDIDATE_DETAIL_CHUNK = 30;

export function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export function effectivePrice(prices) {
  if (!prices) return null;
  return prices.salePrice ?? prices.originalPrice ?? null;
}

export function isReasonablePrice(candidatePrice, referencePrice) {
  if (candidatePrice == null || referencePrice == null || referencePrice <= 0) return false;
  const ratio = candidatePrice / referencePrice;
  return ratio >= PRICE_RATIO_MIN && ratio <= PRICE_RATIO_MAX;
}

// PREORDER means Rohlik will only deliver it on a future date (common for
// fresh bakery) — useless for a same-day-delivery household, so treat it the
// same as genuinely out of stock rather than as "available".
const NOT_AVAILABLE_TODAY = new Set(['UNAVAILABLE', 'PREORDER']);

export function isAvailable(detail) {
  const status = detail?.stock?.availabilityStatus;
  if (!status) return true;
  return !NOT_AVAILABLE_TODAY.has(status);
}

export function missingReason(detail) {
  if (!detail) return 'not_found';
  return detail.stock?.availabilityStatus === 'PREORDER' ? 'preorder' : 'unavailable';
}

// Rohlik's own discount house-brands (Miil, Moddia, ...) span totally unrelated
// categories, so a shared brand/descriptor word alone is not evidence of a genuine
// substitute — filter those out along with generic packaging/quality descriptors.
const IGNORED_TOKENS = new Set([
  'miil', 'moddia', 'yutto', 'kitchin', 'pappudia', 'lambini', 'ubomi', 'pauu', 'dacello',
  'rohlik', 'rohlikcz', 'bio', 'cerstve', 'cerstva', 'cerstvy', 'cerstvych',
  'tucny', 'tucne', 'tucna', 'baleni', 'vanicka', 'svazek', 'kosik', 'sacek',
  'plnotucne', 'polotucne',
  // Category labels rather than product words: every item in the baby-food aisle is a
  // "Příkrm", so sharing it says nothing about being the same food (see isSameKind).
  'prikrm', 'detsky', 'detska', 'detske',
]);

export function foldDiacritics(str) {
  return str.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function tokenize(name) {
  return foldDiacritics(name || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !IGNORED_TOKENS.has(t));
}

export function hasMeaningfulOverlap(nameA, nameB) {
  const tokensA = tokenize(nameA);
  // No usable reference words (short/brand-only name) — don't let the relevance
  // guard block every candidate; fall back to price-based filtering alone.
  if (tokensA.length === 0) return true;
  const a = new Set(tokensA);
  return tokenize(nameB).some((t) => a.has(t));
}

// Rohlik's search can return each product's category path (level 0 = broadest).
export const MIN_SHARED_CATEGORY_LEVELS = 3;

function categoryPath(categories) {
  return [...(categories ?? [])].sort((a, b) => a.level - b.level).map((c) => c.id);
}

// A shared word isn't enough ("kakao" links coconut chips to cocoa powder): the
// two must sit in the same smallest category. Where the tree is detailed (4+
// levels) one level of leeway keeps close relatives, such as other coconut chips.
export function isSameKind(usualCategories, candidateCategories) {
  const usual = categoryPath(usualCategories);
  if (usual.length === 0) return false;
  const other = categoryPath(candidateCategories);
  let shared = 0;
  while (shared < usual.length && usual[shared] === other[shared]) shared += 1;
  return shared >= Math.min(usual.length, Math.max(MIN_SHARED_CATEGORY_LEVELS, usual.length - 1));
}

export function toImageUrl(imgPath) {
  return imgPath ? `${CDN_BASE}${imgPath}` : null;
}

// What unitPrice is measured in (kg, l, piece...), or null if the pack size is unreadable.
function priceUnitOf(textualAmount) {
  return parsePackSize(textualAmount)?.unit ?? null;
}

export function buildAlternative(entry, detail) {
  return {
    id: entry.productId,
    name: detail.name,
    amount: detail.textualAmount,
    image: toImageUrl(entry.imgPath),
    originalPrice: detail.prices?.originalPrice ?? null,
    salePrice: detail.prices?.salePrice ?? null,
    unitPrice: detail.prices?.unitPrice ?? null,
    priceUnit: priceUnitOf(detail.textualAmount),
    currency: detail.prices?.currency ?? 'CZK',
    description: detail.description ?? '',
    origin: (detail.countriesOfOrigin ?? []).join(', '),
  };
}

// Candidates on genuine discount that really are cheaper than your usual item
// (see compareToUsual), of the same kind (see isSameKind) and sharing a meaningful
// word with the original — guards against fuzzy search picking something cheap but
// different. `usualDetail.categories` unknown means no swaps: better none than wrong.
export function rankDiscountAlternatives(candidates, usualDetail, originalName, limit = ALT_LIMIT) {
  return candidates
    .filter((c) => c.detail && isAvailable(c.detail))
    .filter((c) => c.detail.prices?.salePrice != null)
    .filter((c) => hasMeaningfulOverlap(originalName, c.detail.name))
    .filter((c) => isSameKind(usualDetail?.categories, c.entry.categories))
    .map((c) => ({ ...c, comparison: compareToUsual(usualDetail, c.detail) }))
    .filter((c) => c.comparison && isReasonablePrice(c.comparison.ratio, 1))
    .sort((a, b) => a.comparison.ratio - b.comparison.ratio)
    .slice(0, limit)
    .map((c) => ({ ...buildAlternative(c.entry, c.detail), saving: c.comparison.saving }));
}

// Candidates that are simply a plausible in-stock replacement, no discount required,
// with the same guards as above — except that search often leaves out the
// unavailable item itself, so with its category unknown the name guard stands alone.
export function rankSubstitutes(candidates, referencePrice, originalName, limit = ALT_LIMIT, usualCategories = null) {
  return candidates
    .filter((c) => c.detail && isAvailable(c.detail))
    .filter((c) => hasMeaningfulOverlap(originalName, c.detail.name))
    .filter((c) => !usualCategories?.length || isSameKind(usualCategories, c.entry.categories))
    .map((c) => ({ ...c, cmpPrice: effectivePrice(c.detail.prices) }))
    .filter((c) => c.cmpPrice != null && referencePrice != null)
    .filter((c) => isReasonablePrice(c.cmpPrice, referencePrice))
    .sort((a, b) => Math.abs(a.cmpPrice - referencePrice) - Math.abs(b.cmpPrice - referencePrice))
    .slice(0, limit)
    .map((c) => buildAlternative(c.entry, c.detail));
}

export async function searchCandidatesForNames(names, callTool) {
  const resultsByIndex = new Array(names.length).fill(null).map(() => []);
  const indexed = names.map((name, i) => ({ name, i }));
  for (const group of chunk(indexed, 4)) {
    const queries = group.map((g) => ({ keyword: g.name, include_fields: ['imgPath', 'categories'] }));
    const searchResult = await callTool('batch_search_products', { queries });
    const results = searchResult?.results ?? [];
    group.forEach((g, idx) => {
      resultsByIndex[g.i] = results[idx]?.products ?? [];
    });
  }
  return resultsByIndex;
}

export async function fetchDetailsMap(ids, callTool) {
  const uniqueIds = [...new Set(ids)];
  const detailMap = {};
  for (const group of chunk(uniqueIds, CANDIDATE_DETAIL_CHUNK)) {
    if (group.length === 0) continue;
    const details = await callTool('get_product_details', { product_ids: group, include_description: true });
    Object.assign(detailMap, details ?? {});
  }
  return detailMap;
}

// "Treat yourself" discovery categories — heavily discounted items outside
// your purchase history. Easy to extend: just add { id, label } entries.
export const DISCOVERY_CATEGORIES = [
  { id: 300101000, label: 'bakery' },
  { id: 300105000, label: 'dairy' },
  { id: 300106128, label: 'sweets' },
  { id: 300108064, label: 'wine' },
];
export const DISCOVERY_FETCH_LIMIT = 20;
export const DISCOVERY_PER_CATEGORY_LIMIT = 4;
export const MIN_DISCOVERY_DISCOUNT_PERCENT = 15;

export function discountPercentOf(prices) {
  if (!prices?.salePrice || !prices?.originalPrice) return 0;
  return Math.round((1 - prices.salePrice / prices.originalPrice) * 100);
}

export function buildDiscoveryItem(product, categoryLabel, detail) {
  return {
    id: product.productId,
    name: product.name,
    amount: product.textualAmount,
    image: product.image?.path ?? null,
    originalPrice: product.prices?.originalPrice ?? null,
    salePrice: product.prices?.salePrice ?? null,
    unitPrice: product.prices?.unitPrice ?? null,
    priceUnit: priceUnitOf(product.textualAmount),
    currency: product.prices?.currency ?? 'CZK',
    discountPercent: discountPercentOf(product.prices),
    category: categoryLabel,
    description: detail?.description ?? '',
    origin: (detail?.countriesOfOrigin ?? []).join(', '),
  };
}

// Genuinely discounted, available today, and not something already in the
// household's purchase history — the point is to surface the unfamiliar.
export function rankDiscoveryProducts(products, purchasedIds, limit = DISCOVERY_PER_CATEGORY_LIMIT) {
  return products
    .filter((p) => !purchasedIds.has(p.productId))
    .filter((p) => isAvailable(p))
    .filter((p) => discountPercentOf(p.prices) >= MIN_DISCOVERY_DISCOUNT_PERCENT)
    .sort((a, b) => discountPercentOf(b.prices) - discountPercentOf(a.prices))
    .slice(0, limit);
}

export async function fetchDiscoveryItems(purchasedIds, callTool, categories = DISCOVERY_CATEGORIES) {
  const perCategoryResults = await Promise.all(
    categories.map((cat) =>
      callTool('get_discounted_items', { category_id: cat.id, limit: DISCOVERY_FETCH_LIMIT, sale_type: 'sales' })
        .then((res) => ({ category: cat.label, products: res?.products ?? [] })),
    ),
  );

  const selected = [];
  for (const { category, products } of perCategoryResults) {
    for (const product of rankDiscoveryProducts(products, purchasedIds, DISCOVERY_PER_CATEGORY_LIMIT)) {
      selected.push({ category, product });
    }
  }

  const detailMap = await fetchDetailsMap(selected.map((s) => s.product.productId), callTool);

  return selected.map(({ category, product }) => buildDiscoveryItem(product, category, detailMap[product.productId]));
}

// Flag "used up" options that are already a pre-selected "Ready to reorder" item,
// so picking both doesn't silently double the quantity.
export function markOptionsInBasket(usedUp, items) {
  const basketIds = new Set(items.map((item) => item.id));
  return usedUp.map((request) => ({
    ...request,
    options: request.options.map((option) => ({ ...option, inBasket: basketIds.has(option.id) })),
  }));
}

export async function computeBasket({ callTool = defaultCallTool, requests = [], now = new Date() } = {}) {
  const trips = toTrips(await fetchHistory(callTool, now));
  const totalOrders = trips.length;
  const rhythms = productRhythms(trips);
  const purchasedIds = new Set(rhythms.map((product) => product.id));
  const discoveryPromise = fetchDiscoveryItems(purchasedIds, callTool);
  // What counts as "you buy this often" when ranking matches for a request.
  const historyById = new Map(rhythms.filter((p) => p.count >= MIN_PURCHASES).map((p) => [p.id, p.count]));
  const usedUpPromise = computeUsedUp(requests, historyById, callTool);
  const { ticked, probable } = predictDue(trips);

  if (ticked.length + probable.length === 0) {
    return {
      generatedAt: now.toISOString(),
      totalOrders,
      items: [],
      missingItems: [],
      discovery: await discoveryPromise,
      usedUp: markOptionsInBasket(await usedUpPromise, []),
    };
  }

  const detailMap = await fetchDetailsMap([...ticked, ...probable].map((p) => p.id), callTool);
  // Something only "probably" due isn't worth a substitute when it can't be had:
  // skip it and offer the next one.
  const offered = probable.filter((p) => detailMap[p.id] && isAvailable(detailMap[p.id])).slice(0, PROBABLE_LIMIT);
  const wanted = [...ticked.map((p) => ({ ...p, probable: false })), ...offered.map((p) => ({ ...p, probable: true }))];

  const [candidateLists, discovery] = await Promise.all([
    searchCandidatesForNames(wanted.map((p) => p.name), callTool),
    discoveryPromise,
  ]);

  const knownIds = new Set(Object.keys(detailMap).map(Number));
  const candidateIdsNeeded = [
    ...new Set(candidateLists.flat().map((entry) => entry.productId).filter((id) => !knownIds.has(id))),
  ];
  const candidateDetailMap = await fetchDetailsMap(candidateIdsNeeded, callTool);
  const combinedDetailMap = { ...detailMap, ...candidateDetailMap };

  const items = [];
  const missingItems = [];

  wanted.forEach((product, idx) => {
    const detail = detailMap[product.id];
    const entries = candidateLists[idx] ?? [];
    const candidateEntries = entries.filter((entry) => entry.productId !== product.id);
    const candidates = candidateEntries.map((entry) => ({ entry, detail: combinedDetailMap[entry.productId] }));
    const ownEntry = entries.find((entry) => entry.productId === product.id);

    if (!detail || !isAvailable(detail)) {
      const referencePrice = detail?.prices ? effectivePrice(detail.prices) : product.averagePrice;
      missingItems.push({
        id: product.id,
        name: product.name,
        image: toImageUrl(ownEntry?.imgPath),
        frequency: product.count,
        totalOrders,
        reason: missingReason(detail),
        reasonDetail: detail?.stock?.availabilityReason ?? null,
        suggestedQty: product.medianQty,
        substitutes: rankSubstitutes(candidates, referencePrice, product.name, ALT_LIMIT, ownEntry?.categories),
      });
      return;
    }

    items.push({
      id: product.id,
      name: detail.name,
      amount: detail.textualAmount,
      image: toImageUrl(ownEntry?.imgPath),
      originalPrice: detail.prices?.originalPrice ?? null,
      salePrice: detail.prices?.salePrice ?? null,
      unitPrice: detail.prices?.unitPrice ?? null,
      priceUnit: priceUnitOf(detail.textualAmount),
      currency: detail.prices?.currency ?? 'CZK',
      frequency: product.count,
      totalOrders,
      every: product.every,
      lastBought: product.lastBought,
      probable: product.probable,
      suggestedQty: product.medianQty,
      description: detail.description ?? '',
      origin: (detail.countriesOfOrigin ?? []).join(', '),
      availability: detail.stock?.availabilityStatus ?? 'AVAILABLE',
      availabilityReason: detail.stock?.availabilityReason ?? null,
      alternatives: rankDiscountAlternatives(candidates, { ...detail, categories: ownEntry?.categories }, product.name, ALT_LIMIT),
    });
  });

  const usedUp = markOptionsInBasket(await usedUpPromise, items);
  return { generatedAt: now.toISOString(), totalOrders, items, missingItems, discovery, usedUp };
}
