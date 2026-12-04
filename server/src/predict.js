// Which of your products are probably due on this shop?
//
// From the last three months of delivered orders: take every product bought at
// least three times, work out its usual gap in shopping trips ("every 2nd order"),
// and suggest it if it is due now or next time. Regulars (in half the trips or
// more) come pre-ticked; the best few of the rest are only offered.

export const HISTORY_DAYS = 91;
export const MIN_PURCHASES = 3;
export const EARLY_TRIPS = 1; // "due now, or on the order after"
export const LAPSED_FACTOR = 2; // silent for over twice the usual gap: probably given up
export const TICK_SHARE = 0.5;
export const PROBABLE_LIMIT = 10;
const MAX_PAGES = 20;

const dayOf = (value) => String(value ?? '').slice(0, 10);
const isoDay = (date) => date.toISOString().slice(0, 10);

function median(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Rohlik returns a date range one page at a time, newest first, and the page size
// varies. So keep asking for "up to the oldest day seen" until nothing new comes back.
export async function fetchHistory(callTool, now = new Date()) {
  const from = isoDay(new Date(now.getTime() - HISTORY_DAYS * 864e5));
  let to = isoDay(now);
  const byId = new Map();

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await callTool('fetch_orders', { date_from: from, date_to: to, order_type: 'delivered' });
    const fresh = (response?.orders ?? []).filter((order) => !byId.has(order.id));
    if (fresh.length === 0) break;
    for (const order of fresh) byId.set(order.id, order);

    const oldest = fresh.map((order) => dayOf(order.orderTime)).sort()[0];
    if (!oldest || oldest <= from) break; // Rohlik rejects a range that starts and ends on the same day
    to = oldest;
  }
  return [...byId.values()];
}

// A "trip" is a day you shopped: a forgotten-item top-up the same day would
// otherwise look like a second shop and distort every gap. Oldest first.
export function toTrips(orders) {
  const days = new Map();
  for (const order of orders) {
    const date = dayOf(order.orderTime);
    if (!date) continue;
    if (!days.has(date)) days.set(date, new Map());
    const items = days.get(date);
    for (const item of order.items ?? []) {
      const quantity = item.quantity || 1;
      const seen = items.get(item.id);
      items.set(item.id, {
        name: item.name,
        quantity: (seen?.quantity ?? 0) + quantity,
        price: item.totalPrice != null ? item.totalPrice / quantity : null,
      });
    }
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items }));
}

// One entry per product ever bought in these trips, with its rhythm.
export function productRhythms(trips) {
  const products = new Map();
  trips.forEach((trip, position) => {
    for (const [id, line] of trip.items) {
      if (!products.has(id)) products.set(id, { id, positions: [], quantities: [] });
      const product = products.get(id);
      product.positions.push(position);
      product.quantities.push(line.quantity);
      Object.assign(product, { name: line.name, price: line.price, lastBought: trip.date }); // latest wins
    }
  });

  return [...products.values()].map(({ id, name, price, lastBought, positions, quantities }) => {
    const gaps = positions.slice(1).map((position, k) => position - positions[k]);
    return {
      id,
      name,
      count: positions.length,
      every: gaps.length ? median(gaps) : null,
      since: trips.length - positions.at(-1), // 1 = bought on your latest trip
      lastBought,
      medianQty: Math.max(1, Math.round(median(quantities))),
      averagePrice: price,
    };
  });
}

// `ticked`: regulars that are due. `probable`: the other due products, best first
// (bought most often, then closest to their due time). The caller offers the first
// PROBABLE_LIMIT of those it can actually get today.
export function predictDue(trips) {
  const due = productRhythms(trips).filter((p) => p.count >= MIN_PURCHASES
    && p.since >= p.every - EARLY_TRIPS
    && p.since <= p.every * LAPSED_FACTOR + 1);

  const best = (a, b) => b.count - a.count
    || Math.abs(a.since - a.every) - Math.abs(b.since - b.every)
    || b.lastBought.localeCompare(a.lastBought)
    || a.id - b.id;
  const regular = (p) => p.count / trips.length >= TICK_SHARE;

  return {
    ticked: due.filter(regular).sort(best),
    probable: due.filter((p) => !regular(p)).sort(best),
  };
}
