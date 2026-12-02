// Brings the Rohlik cart in line with what is selected on the page.
//
// Instead of blindly re-sending the whole selection (which doubles quantities on
// a second click), each sync reads the real cart and changes only what differs:
//  - tops a product up to the selected quantity, never beyond it
//  - reduces or removes only quantities this app added itself
//  - leaves everything else in the cart alone
// It then reads the cart again, so what we report is what is really in it.

export function parseCartQuantities(response) {
  if (!response?.data || response.success === false) throw new Error('Could not read the Rohlik basket');
  const quantities = new Map();
  for (const entry of Object.values(response.data.items ?? {})) {
    quantities.set(entry.productId, (quantities.get(entry.productId) ?? 0) + entry.quantity);
  }
  return quantities;
}

// The same product can be picked in two sections ("Used up" and "Ready to reorder").
export function sumByProduct(items) {
  const wanted = new Map();
  for (const { id, qty } of items) {
    if (qty > 0) wanted.set(id, (wanted.get(id) ?? 0) + qty);
  }
  return wanted;
}

// `previous` is the record returned by the last sync: [{ id, want, ours }], where
// `want` is what was selected then and `ours` is how much of the cart we added.
export function planCartChanges(wanted, previous, inCart) {
  const before = new Map(previous.map((p) => [p.id, p]));
  const changes = [];
  const record = [];

  for (const id of new Set([...wanted.keys(), ...before.keys()])) {
    const want = wanted.get(id) ?? 0;
    const prev = before.get(id) ?? { want: 0, ours: 0 };
    const current = inCart.get(id) ?? 0;
    let target = current;
    let ours = prev.ours;

    if (want > current) {
      target = want;
      ours += want - current;
    } else if (want < prev.want) {
      // Never below `want`, so repeating a half-finished sync can't over-remove.
      target = Math.max(want, current - Math.min(prev.ours, prev.want - want));
      ours -= current - target;
    }

    if (target !== current) changes.push({ id, from: current, to: target });
    record.push({ id, want, ours });
  }

  return { changes, record };
}

// How the cart compares with what the last sync put there. `gone` means most of
// the products that really went in are no longer there at all — the usual sign
// that the order was placed, or the cart emptied on Rohlik.
export function checkCart(record, inCart) {
  const wanted = record.filter((r) => r.want > 0);
  // Records saved before `landed` existed: "we added some of it" is the nearest equivalent.
  const wasThere = (r) => r.landed ?? r.ours > 0;
  const shortfalls = wanted
    .map((r) => ({ id: r.id, want: r.want, have: inCart.get(r.id) ?? 0, landed: wasThere(r) }))
    .filter((r) => r.have < r.want);
  const landed = wanted.filter(wasThere);
  const absent = landed.filter((r) => !inCart.get(r.id));
  return {
    gone: absent.length * 2 > landed.length,
    shortfalls,
    confirmed: wanted.length - shortfalls.length,
  };
}

// `refill` must be set to put items back into a cart they have gone from.
export async function syncCart({ items, previous = [], refill = false, callTool }) {
  const wanted = sumByProduct(items);
  const before = parseCartQuantities(await callTool('get_cart'));
  const found = checkCart(previous, before);
  // Never silently refill a cart that has been emptied, e.g. after ordering.
  if (found.gone && !refill) {
    return { gone: true, record: previous, landedIds: [], shortfalls: found.shortfalls, changed: 0, error: null };
  }
  // Refilling starts over: the old record no longer describes this cart.
  const plan = planCartChanges(wanted, found.gone ? [] : previous, before);
  const errors = [];
  const attempt = async (name, args) => {
    try {
      await callTool(name, args);
    } catch (err) {
      errors.push(err.message);
    }
  };

  const additions = plan.changes.filter((c) => c.from === 0);
  if (additions.length > 0) {
    await attempt('add_items_to_cart', { items: additions.map((c) => ({ productId: c.id, quantity: c.to })) });
  }
  // update_cart_item sets an absolute quantity (0 removes the product).
  for (const c of plan.changes.filter((c) => c.from > 0)) {
    await attempt('update_cart_item', { product_id: c.id, quantity: c.to });
  }

  const after = plan.changes.length > 0 ? parseCartQuantities(await callTool('get_cart')) : before;
  const shortfalls = [...wanted]
    .filter(([id, want]) => (after.get(id) ?? 0) < want)
    .map(([id, want]) => ({ id, want, have: after.get(id) ?? 0 }));
  const short = new Set(shortfalls.map((s) => s.id));

  return {
    gone: false,
    record: plan.record
      .map((r) => ({
        ...r,
        ours: Math.max(0, Math.min(r.ours, after.get(r.id) ?? 0)),
        landed: r.want > 0 && (after.get(r.id) ?? 0) >= r.want,
      }))
      .filter((r) => r.want > 0 || r.ours > 0),
    landedIds: [...wanted.keys()].filter((id) => !short.has(id)),
    shortfalls,
    changed: plan.changes.length,
    error: errors[0] ?? null,
  };
}

// A "used up" request is fulfilled only if the product picked for it really is in the cart.
export function requestsFulfilled(requests, landedIds) {
  const landed = new Set(landedIds);
  return requests.filter((r) => landed.has(r.productId)).map((r) => r.id);
}
