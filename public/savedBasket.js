// The basket you were working on, kept in this browser so a reload or a quick
// return doesn't mean waiting again or redoing your choices.
export const SAVED_KEY = 'rohlik-basket';
// Bump when the saved shape changes, so an older copy is ignored, not misread.
export const SAVED_VERSION = 1;
// Measured from your last change. After that, prices and stock are worth fetching again.
export const KEEP_FOR_MS = 30 * 60 * 1000;

export function isExpired(savedAt, now = Date.now()) {
  const age = now - savedAt;
  return !(age >= 0 && age < KEEP_FOR_MS);
}

// `storage` is localStorage or anything shaped like it. It can be full or blocked
// (some private modes), so neither saving nor loading ever throws: the app then
// just fetches a fresh basket.
export function saveBasket(storage, { savedAt, generatedAt, basket, state, cartSync, fulfilled }) {
  try {
    storage.setItem(SAVED_KEY, JSON.stringify({
      version: SAVED_VERSION,
      savedAt,
      generatedAt,
      basket,
      state: [...state],
      cartSync,
      fulfilled: [...fulfilled],
    }));
    return true;
  } catch {
    return false;
  }
}

// null unless there is a readable basket that hasn't expired.
export function loadBasket(storage, now = Date.now()) {
  try {
    const saved = JSON.parse(storage.getItem(SAVED_KEY));
    if (saved.version !== SAVED_VERSION || isExpired(saved.savedAt, now)) return null;
    const { items, missing, discovery, usedUp } = saved.basket;
    if (![items, missing, discovery, usedUp, saved.state, saved.fulfilled].every(Array.isArray)) return null;
    return { ...saved, state: new Map(saved.state), fulfilled: new Set(saved.fulfilled) };
  } catch {
    return null;
  }
}

// A restored "Used up" card still counts only if its request is still waiting, or
// this basket already put it in the cart. Otherwise it was dealt with elsewhere,
// for example removed or bought from another phone. One removed here is kept, so
// it can still be undone.
export function stillWanted(usedUp, pending, fulfilled) {
  const waiting = new Set(pending.map((r) => r.id));
  return usedUp.filter((r) => r.removed || fulfilled.has(r.id) || waiting.has(r.id));
}
