import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { computeBasket } from './basket.js';
import { checkCart, parseCartQuantities, requestsFulfilled, syncCart } from './cart.js';
import { callTool } from './mcpClient.js';
import { fetchRandomAnimalImage } from './pexels.js';
import { createJsonRequestStore } from './requestStore.js';
import { createJsonSeenStore, createKeepImporter, keepBridgeFromEnv } from './keepImporter.js';
import { guardRequest, isPrivateIPv4, securityHeaders } from './security.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const DATA_DIR = path.join(__dirname, '..', 'data');
const { version } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const requestStore = createJsonRequestStore(path.join(DATA_DIR, 'requests.json'));
// Optional: items added by voice land in a shared Google Keep list and are pulled in here.
const keepImporter = createKeepImporter({
  bridge: keepBridgeFromEnv(process.env, path.join(__dirname, '..', 'keep', 'keep_bridge.py')),
  requestStore,
  seenStore: createJsonSeenStore(path.join(DATA_DIR, 'keep-seen.json')),
});

const app = express();
app.use(guardRequest);
app.use(securityHeaders);
app.use(express.json());
// This is a local personal app under active development, not a CDN-served
// production site — aggressive browser caching of app.js/styles.css only
// causes stale-UI confusion after every edit, so disable it outright.
app.use(express.static(PUBLIC_DIR, {
  etag: false,
  lastModified: false,
  setHeaders: (res) => res.set('Cache-Control', 'no-store'),
}));

let cachedBasket = null;
let lastKeep = { configured: keepImporter.configured, imported: 0, error: null };

app.get('/api/basket', async (req, res) => {
  try {
    const fresh = req.query.refresh !== 'false';
    if (fresh || !cachedBasket) {
      // Generate is the moment of truth, so always pull the latest from Keep first.
      lastKeep = await keepImporter.sync({ force: true });
      cachedBasket = await computeBasket({ requests: await requestStore.list() });
    }
    res.json({ ...cachedBasket, keep: lastKeep });
  } catch (err) {
    console.error('GET /api/basket failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// "Used up" requests — raw phrases like "milk". Matching to products happens
// at /api/basket time so stock and prices are live when you press Generate.
app.get('/api/requests', async (req, res) => {
  try {
    res.json({ requests: await requestStore.list() });
  } catch (err) {
    console.error('GET /api/requests failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// Separate from GET so the page can show the stored list instantly and fill in
// Keep items when the (slower) pull finishes.
app.post('/api/requests/sync', async (req, res) => {
  try {
    const keep = await keepImporter.sync();
    res.json({ requests: await requestStore.list(), keep });
  } catch (err) {
    console.error('POST /api/requests/sync failed:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/requests', async (req, res) => {
  try {
    const result = await requestStore.add(req.body?.text);
    if (!result.request) return res.status(400).json({ error: 'text must be a non-empty string' });
    res.status(result.added ? 201 : 200).json(result);
  } catch (err) {
    console.error('POST /api/requests failed:', err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/requests/:id', async (req, res) => {
  try {
    const removed = await requestStore.remove(req.params.id);
    res.status(removed ? 200 : 404).json({ removed });
  } catch (err) {
    console.error('DELETE /api/requests failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// An optional name for the welcome line, kept in server/.env rather than in the page.
app.get('/api/greeting', (req, res) => {
  res.json({ name: (process.env.GREETING_NAME ?? '').trim().slice(0, 40) });
});

// Which release is running, so that feedback can say so.
app.get('/api/version', (req, res) => {
  res.json({ version });
});

app.get('/api/random-animal-image', async (req, res) => {
  try {
    const photo = await fetchRandomAnimalImage(process.env.PEXELS_API_KEY);
    res.json(photo);
  } catch (err) {
    console.error('GET /api/random-animal-image failed:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cart', async (req, res) => {
  try {
    // items: the whole current selection; previous: the record from the last sync;
    // requests: [{id, productId}] for "used up" picks not yet fulfilled;
    // refill: yes, put items back into a cart they have gone from.
    const { items, previous = [], requests = [], refill = false } = req.body ?? {};
    if (![items, previous, requests].every(Array.isArray) || items.length + previous.length === 0) {
      return res.status(400).json({ error: 'items must be an array of {id, qty} with something to add or remove' });
    }
    const { landedIds, ...result } = await syncCart({ items, previous, refill: refill === true, callTool });
    // Requests are fulfilled once their pick is in the cart — only then do they leave the inbox
    // (and the Google Keep list, so it doesn't grow forever). A Keep failure is reported, never fatal.
    const fulfilled = requestsFulfilled(requests, landedIds);
    let keep = { configured: keepImporter.configured, deleted: 0, error: null };
    if (fulfilled.length > 0) {
      await requestStore.removeMany(fulfilled);
      keep = await keepImporter.clearFulfilled(fulfilled);
    }
    res.json({ ...result, confirmed: landedIds.length, fulfilled, keep });
  } catch (err) {
    console.error('POST /api/cart failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// Read-only: is what the page last sent still in the Rohlik cart?
app.post('/api/cart/check', async (req, res) => {
  try {
    const { record } = req.body ?? {};
    if (!Array.isArray(record)) return res.status(400).json({ error: 'record must be an array' });
    res.json(checkCart(record, parseCartQuantities(await callTool('get_cart'))));
  } catch (err) {
    console.error('POST /api/cart/check failed:', err);
    res.status(500).json({ error: err.message });
  }
});

function localNetworkAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal && isPrivateIPv4(entry.address)) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses;
}

const PORT = process.env.PORT || 4173;
const bindAddresses = ['127.0.0.1', ...localNetworkAddresses()];

for (const addr of bindAddresses) {
  http.createServer(app).listen(PORT, addr, () => {
    console.log(`rohlicek listening on http://${addr}:${PORT}`);
  });
}
console.log('Bound to loopback and private LAN addresses only — not reachable from the internet.');
console.log('First basket request will open a browser to authorize this app with Rohlik (one time).');
