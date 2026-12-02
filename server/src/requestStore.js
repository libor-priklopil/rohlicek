import fs from 'node:fs/promises';
import path from 'node:path';
import { foldDiacritics } from './basket.js';

export const MAX_REQUEST_LENGTH = 100;

// Two people saying "Milk" and "milk " (or voice recognition adding a plural)
// should end up as one request, so the id is a normalised form of the text.
export function requestIdFor(text) {
  return foldDiacritics(String(text ?? ''))
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word))
    .join(' ');
}

export function cleanRequestText(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_REQUEST_LENGTH);
}

// The "inbox" of things people asked for ("used up" items). Anything that can
// list/add/remove requests can stand in for this — e.g. a Google Keep list
// later — so the matching logic never needs to know where requests came from.
export function createJsonRequestStore(filePath) {
  let writeChain = Promise.resolve();

  async function read() {
    try {
      const parsed = JSON.parse(await fs.readFile(filePath, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
  }

  async function write(requests) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(requests, null, 2));
  }

  // Serialise read-modify-write cycles so two quick requests can't overwrite each other.
  function mutate(fn) {
    const run = writeChain.then(async () => {
      const requests = await read();
      const result = await fn(requests);
      return result;
    });
    writeChain = run.catch(() => {});
    return run;
  }

  return {
    list: () => read(),

    add: (text) => mutate(async (requests) => {
      const clean = cleanRequestText(text);
      const id = requestIdFor(clean);
      if (!id) return { added: false, request: null };
      const existing = requests.find((r) => r.id === id);
      if (existing) return { added: false, request: existing };
      const request = { id, text: clean, addedAt: new Date().toISOString() };
      await write([...requests, request]);
      return { added: true, request };
    }),

    removeMany: (ids) => mutate(async (requests) => {
      const drop = new Set(ids);
      const kept = requests.filter((r) => !drop.has(r.id));
      if (kept.length !== requests.length) await write(kept);
      return requests.length - kept.length;
    }),

    remove(id) {
      return this.removeMany([id]).then((n) => n > 0);
    },
  };
}
