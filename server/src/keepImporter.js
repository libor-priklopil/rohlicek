import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { requestIdFor } from './requestStore.js';

export const KEEP_SYNC_TIMEOUT_MS = 45_000;
export const KEEP_MIN_INTERVAL_MS = 30_000;

// What the Python helper prints: { items: [{ id, text, checked }] }.
export function parseKeepOutput(stdout) {
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error('Keep helper returned output that is not valid JSON');
  }
  if (!Array.isArray(parsed?.items)) throw new Error('Keep helper output has no items list');
  return parsed.items
    .filter((i) => i && typeof i.id === 'string' && typeof i.text === 'string')
    .map((i) => ({ id: i.id, text: i.text.trim(), checked: Boolean(i.checked) }));
}

function describeRunFailure(err, stderr, pythonCmd) {
  if (err.code === 'ENOENT') return `Python not found ("${pythonCmd}") — install Python or set KEEP_PYTHON in .env`;
  if (err.killed) return 'Google Keep took too long to respond';
  // The helper writes one readable line to stderr on purpose; a raw Python
  // traceback's last line is the next best thing.
  const lastLine = String(stderr ?? '').trim().split('\n').pop();
  return lastLine || err.message;
}

// What the helper prints after `delete`: { deleted: <count> }.
export function parseDeleteOutput(stdout) {
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error('Keep helper returned output that is not valid JSON');
  }
  if (!Number.isInteger(parsed?.deleted)) throw new Error('Keep helper output has no deleted count');
  return parsed.deleted;
}

// Runs the Python helper (gkeepapi has no Node equivalent). `fetchItems` reads
// the list; `deleteItems(ids)` removes those items from it.
export function createKeepBridge({ pythonCmd = 'python', scriptPath, env = process.env, run = execFile, timeoutMs = KEEP_SYNC_TIMEOUT_MS }) {
  const call = (args, parse) => new Promise((resolve, reject) => {
    run(pythonCmd, [scriptPath, ...args], { env, timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return reject(new Error(describeRunFailure(err, stderr, pythonCmd)));
      try {
        resolve(parse(stdout));
      } catch (parseErr) {
        reject(parseErr);
      }
    });
  });

  return {
    fetchItems: () => call([], parseKeepOutput),
    deleteItems: (ids) => call(['delete', ...ids], parseDeleteOutput),
  };
}

// Keep sync is optional: with no credentials in the environment the app simply
// runs on typed requests, exactly as before.
export function keepBridgeFromEnv(env, scriptPath) {
  if (!env.KEEP_EMAIL || !env.KEEP_MASTER_TOKEN) return null;
  return createKeepBridge({ pythonCmd: env.KEEP_PYTHON || 'python', scriptPath, env });
}

// Remembers which Keep items were already pulled in, so something you dismissed
// or already bought doesn't come back just because it is still on the Keep list.
export function createJsonSeenStore(filePath) {
  async function list() {
    try {
      const parsed = JSON.parse(await fs.readFile(filePath, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
  }

  return {
    list,
    async addMany(ids) {
      if (ids.length === 0) return;
      const merged = [...new Set([...(await list()), ...ids])];
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(merged, null, 2));
    },
  };
}

// Pulls unchecked items from a Keep list into the request inbox, and removes
// them from the list again once they are in the Rohlik cart. Neither sync() nor
// clearFulfilled() ever throws — a failure is reported in the result so the app
// keeps working (and a cart add is never undone by a Keep problem).
export function createKeepImporter({ bridge, requestStore, seenStore, minIntervalMs = KEEP_MIN_INTERVAL_MS, now = Date.now }) {
  if (!bridge) {
    return {
      configured: false,
      sync: async () => ({ configured: false, imported: 0, error: null }),
      clearFulfilled: async () => ({ configured: false, deleted: 0, error: null }),
    };
  }

  let inflight = null;
  let last = null;
  // Every item seen on the list at the last pull — the link from a request back
  // to its Keep item(s), so clearing needs no second round trip to Google.
  let lastItems = null;

  async function pull() {
    try {
      const items = await bridge.fetchItems();
      lastItems = items;
      const seen = new Set(await seenStore.list());
      const fresh = items.filter((i) => !i.checked && i.text && !seen.has(i.id));
      let imported = 0;
      for (const item of fresh) {
        const { added } = await requestStore.add(item.text);
        if (added) imported += 1;
      }
      // Only after every add succeeded, so a mid-way failure retries cleanly (add() dedupes).
      await seenStore.addMany(fresh.map((i) => i.id));
      const result = { configured: true, imported, error: null };
      last = { at: now(), result };
      return result;
    } catch (err) {
      return { configured: true, imported: 0, error: err.message };
    }
  }

  return {
    configured: true,
    sync({ force = false } = {}) {
      if (inflight) return inflight;
      if (!force && last && now() - last.at < minIntervalMs) return Promise.resolve({ ...last.result, imported: 0 });
      inflight = pull().finally(() => { inflight = null; });
      return inflight;
    },

    // Deletes the Keep items behind these (now fulfilled) request ids. Matching is
    // by the same normalised text the requests use, so "Milk" and "milk" both go.
    async clearFulfilled(requestIds) {
      try {
        const wanted = new Set(requestIds);
        if (wanted.size === 0) return { configured: true, deleted: 0, error: null };
        const items = lastItems ?? await bridge.fetchItems();
        const ids = items.filter((i) => wanted.has(requestIdFor(i.text))).map((i) => i.id);
        if (ids.length === 0) return { configured: true, deleted: 0, error: null };
        const deleted = await bridge.deleteItems(ids);
        const gone = new Set(ids);
        lastItems = items.filter((i) => !gone.has(i.id));
        return { configured: true, deleted, error: null };
      } catch (err) {
        return { configured: true, deleted: 0, error: err.message };
      }
    },
  };
}
