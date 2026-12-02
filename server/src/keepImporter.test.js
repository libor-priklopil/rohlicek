import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createJsonRequestStore } from './requestStore.js';
import {
  createJsonSeenStore,
  createKeepBridge,
  createKeepImporter,
  keepBridgeFromEnv,
  parseDeleteOutput,
  parseKeepOutput,
} from './keepImporter.js';

describe('parseKeepOutput', () => {
  test('keeps well-formed items and trims text', () => {
    const out = JSON.stringify({ items: [{ id: 'a', text: ' milk ', checked: false }, { id: 'b', text: 'eggs', checked: true }] });
    assert.deepEqual(parseKeepOutput(out), [
      { id: 'a', text: 'milk', checked: false },
      { id: 'b', text: 'eggs', checked: true },
    ]);
  });

  test('drops malformed entries', () => {
    const out = JSON.stringify({ items: [{ id: 'a' }, null, { text: 'x' }, { id: 'c', text: 'ok' }] });
    assert.deepEqual(parseKeepOutput(out), [{ id: 'c', text: 'ok', checked: false }]);
  });

  test('rejects output that is not the expected shape', () => {
    assert.throws(() => parseKeepOutput('Traceback...'), /not valid JSON/);
    assert.throws(() => parseKeepOutput('{"nope":1}'), /no items list/);
  });
});

describe('parseDeleteOutput', () => {
  test('returns the deleted count', () => {
    assert.equal(parseDeleteOutput('{"deleted": 3}'), 3);
  });

  test('rejects output without a count', () => {
    assert.throws(() => parseDeleteOutput('oops'), /not valid JSON/);
    assert.throws(() => parseDeleteOutput('{"items": []}'), /no deleted count/);
  });
});

describe('createKeepBridge', () => {
  const opts = { pythonCmd: 'python', scriptPath: 'x.py', env: {} };

  test('fetchItems resolves with parsed items', async () => {
    const run = (cmd, args, o, cb) => cb(null, JSON.stringify({ items: [{ id: '1', text: 'milk', checked: false }] }), '');
    const items = await createKeepBridge({ ...opts, run }).fetchItems();
    assert.equal(items[0].text, 'milk');
  });

  test('deleteItems passes the ids after a delete argument and returns the count', async () => {
    let seenArgs;
    const run = (cmd, args, o, cb) => { seenArgs = args; cb(null, '{"deleted": 2}', ''); };
    const deleted = await createKeepBridge({ ...opts, run }).deleteItems(['a', 'b']);
    assert.deepEqual(seenArgs, ['x.py', 'delete', 'a', 'b']);
    assert.equal(deleted, 2);
  });

  test('explains a missing Python install', async () => {
    const run = (cmd, args, o, cb) => cb(Object.assign(new Error('spawn'), { code: 'ENOENT' }), '', '');
    await assert.rejects(createKeepBridge({ ...opts, run }).fetchItems(), /Python not found/);
  });

  test('surfaces the helper\'s own error line', async () => {
    const run = (cmd, args, o, cb) => cb(new Error('exit 1'), '', 'first\nKeep login failed\n');
    await assert.rejects(createKeepBridge({ ...opts, run }).fetchItems(), /Keep login failed/);
  });

  test('reports a timeout plainly', async () => {
    const run = (cmd, args, o, cb) => cb(Object.assign(new Error('killed'), { killed: true }), '', '');
    await assert.rejects(createKeepBridge({ ...opts, run }).deleteItems(['a']), /too long/);
  });
});

describe('keepBridgeFromEnv', () => {
  test('is off unless both credentials are present', () => {
    assert.equal(keepBridgeFromEnv({}, 'x.py'), null);
    assert.equal(keepBridgeFromEnv({ KEEP_EMAIL: 'a@b.c' }, 'x.py'), null);
    const bridge = keepBridgeFromEnv({ KEEP_EMAIL: 'a@b.c', KEEP_MASTER_TOKEN: 't' }, 'x.py');
    assert.equal(typeof bridge.fetchItems, 'function');
    assert.equal(typeof bridge.deleteItems, 'function');
  });
});

describe('createKeepImporter', () => {
  let dir;
  let requestStore;
  let seenStore;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'keep-importer-'));
    requestStore = createJsonRequestStore(path.join(dir, 'requests.json'));
    seenStore = createJsonSeenStore(path.join(dir, 'seen.json'));
  });
  afterEach(() => fs.rm(dir, { recursive: true, force: true }));

  const item = (id, text, checked = false) => ({ id, text, checked });
  const importerFor = (fetchItems, extra = {}) => {
    const { deleteItems = async () => 0, ...rest } = extra;
    return createKeepImporter({ bridge: { fetchItems, deleteItems }, requestStore, seenStore, ...rest });
  };

  test('is a no-op when Keep is not configured', async () => {
    const importer = createKeepImporter({ bridge: null, requestStore, seenStore });
    assert.equal(importer.configured, false);
    assert.deepEqual(await importer.sync(), { configured: false, imported: 0, error: null });
    assert.deepEqual(await importer.clearFulfilled(['milk']), { configured: false, deleted: 0, error: null });
  });

  test('imports unchecked items into the request inbox', async () => {
    const importer = importerFor(async () => [item('1', 'milk'), item('2', 'toilet paper')]);
    const result = await importer.sync({ force: true });
    assert.deepEqual(result, { configured: true, imported: 2, error: null });
    assert.deepEqual((await requestStore.list()).map((r) => r.text), ['milk', 'toilet paper']);
  });

  test('skips checked and blank items', async () => {
    const importer = importerFor(async () => [item('1', 'milk', true), item('2', ''), item('3', 'eggs')]);
    await importer.sync({ force: true });
    assert.deepEqual((await requestStore.list()).map((r) => r.text), ['eggs']);
  });

  test('does not bring back an item that was imported and then removed', async () => {
    const importer = importerFor(async () => [item('1', 'milk')]);
    await importer.sync({ force: true });
    await requestStore.remove('milk');
    const second = await importer.sync({ force: true });
    assert.equal(second.imported, 0);
    assert.deepEqual(await requestStore.list(), []);
  });

  test('a new Keep item with the same words as an existing request is not double counted', async () => {
    await requestStore.add('milk');
    const importer = importerFor(async () => [item('9', 'Milk')]);
    const result = await importer.sync({ force: true });
    assert.equal(result.imported, 0);
    assert.equal((await requestStore.list()).length, 1);
  });

  test('picks up an item that is added later', async () => {
    let items = [item('1', 'milk')];
    const importer = importerFor(async () => items);
    await importer.sync({ force: true });
    items = [item('1', 'milk'), item('2', 'butter')];
    const result = await importer.sync({ force: true });
    assert.equal(result.imported, 1);
    assert.deepEqual((await requestStore.list()).map((r) => r.text), ['milk', 'butter']);
  });

  test('does not hit Keep again within the minimum interval unless forced', async () => {
    let calls = 0;
    let clock = 1000;
    const importer = importerFor(async () => { calls += 1; return []; }, { minIntervalMs: 30_000, now: () => clock });
    await importer.sync();
    clock += 10_000;
    await importer.sync();
    assert.equal(calls, 1);
    await importer.sync({ force: true });
    assert.equal(calls, 2);
    clock += 31_000;
    await importer.sync();
    assert.equal(calls, 3);
  });

  test('overlapping syncs share one pull', async () => {
    let calls = 0;
    const importer = importerFor(async () => { calls += 1; return [item('1', 'milk')]; });
    const [a, b] = await Promise.all([importer.sync({ force: true }), importer.sync({ force: true })]);
    assert.equal(calls, 1);
    assert.equal(a.imported, 1);
    assert.equal(b.imported, 1);
  });

  test('a failed pull is reported, not thrown, and is retried next time', async () => {
    let fail = true;
    const importer = importerFor(async () => {
      if (fail) throw new Error('Keep login failed');
      return [item('1', 'milk')];
    });
    const first = await importer.sync();
    assert.deepEqual(first, { configured: true, imported: 0, error: 'Keep login failed' });
    fail = false;
    const second = await importer.sync();
    assert.equal(second.imported, 1);
  });

  test('items are retried if saving the requests fails part-way', async () => {
    let boom = true;
    const flakyStore = {
      ...requestStore,
      add: async (text) => {
        if (boom && text === 'eggs') throw new Error('disk full');
        return requestStore.add(text);
      },
    };
    const importer = createKeepImporter({
      bridge: { fetchItems: async () => [item('1', 'milk'), item('2', 'eggs')], deleteItems: async () => 0 },
      requestStore: flakyStore,
      seenStore,
    });
    const first = await importer.sync({ force: true });
    assert.equal(first.error, 'disk full');
    assert.deepEqual(await seenStore.list(), []);
    boom = false;
    await importer.sync({ force: true });
    assert.deepEqual((await requestStore.list()).map((r) => r.text), ['milk', 'eggs']);
  });

  describe('clearFulfilled', () => {
    test('deletes the Keep items behind fulfilled requests, and only those', async () => {
      let deletedIds;
      const importer = importerFor(
        async () => [item('1', 'Milk'), item('2', 'Eggs'), item('3', 'butter')],
        { deleteItems: async (ids) => { deletedIds = ids; return ids.length; } },
      );
      await importer.sync({ force: true });
      const result = await importer.clearFulfilled(['milk', 'butter']);
      assert.deepEqual(deletedIds, ['1', '3']);
      assert.deepEqual(result, { configured: true, deleted: 2, error: null });
    });

    test('matches the way requests do: case, spacing and simple plurals', async () => {
      let deletedIds;
      const importer = importerFor(
        async () => [item('1', 'Kitchen  towels'), item('2', 'MILK'), item('3', 'milk')],
        { deleteItems: async (ids) => { deletedIds = ids; return ids.length; } },
      );
      await importer.sync({ force: true });
      await importer.clearFulfilled(['kitchen towel', 'milk']);
      assert.deepEqual(deletedIds, ['1', '2', '3']);
    });

    test('also clears a matching item that was already ticked off', async () => {
      let deletedIds;
      const importer = importerFor(
        async () => [item('1', 'milk', true)],
        { deleteItems: async (ids) => { deletedIds = ids; return ids.length; } },
      );
      await importer.sync({ force: true });
      await importer.clearFulfilled(['milk']);
      assert.deepEqual(deletedIds, ['1']);
    });

    test('does not call Keep when there is nothing to delete', async () => {
      let deleteCalls = 0;
      const importer = importerFor(async () => [item('1', 'milk')], { deleteItems: async () => { deleteCalls += 1; return 0; } });
      await importer.sync({ force: true });
      assert.deepEqual(await importer.clearFulfilled([]), { configured: true, deleted: 0, error: null });
      assert.deepEqual(await importer.clearFulfilled(['bread']), { configured: true, deleted: 0, error: null });
      assert.equal(deleteCalls, 0);
    });

    test('fetches the list itself if no pull has happened yet', async () => {
      let deletedIds;
      const importer = importerFor(
        async () => [item('7', 'milk')],
        { deleteItems: async (ids) => { deletedIds = ids; return ids.length; } },
      );
      await importer.clearFulfilled(['milk']);
      assert.deepEqual(deletedIds, ['7']);
    });

    test('does not try to delete the same item twice', async () => {
      const calls = [];
      const importer = importerFor(
        async () => [item('1', 'milk')],
        { deleteItems: async (ids) => { calls.push(ids); return ids.length; } },
      );
      await importer.sync({ force: true });
      await importer.clearFulfilled(['milk']);
      await importer.clearFulfilled(['milk']);
      assert.equal(calls.length, 1);
    });

    test('a Keep failure is reported, not thrown', async () => {
      const importer = importerFor(
        async () => [item('1', 'milk')],
        { deleteItems: async () => { throw new Error('Keep could not save the deletion'); } },
      );
      await importer.sync({ force: true });
      assert.deepEqual(await importer.clearFulfilled(['milk']), { configured: true, deleted: 0, error: 'Keep could not save the deletion' });
    });

    test('a deleted item is not re-imported by the next pull', async () => {
      const importer = importerFor(async () => [item('1', 'milk')], { deleteItems: async () => 1 });
      await importer.sync({ force: true });
      await requestStore.remove('milk');
      await importer.clearFulfilled(['milk']);
      // Even if Keep were to still return it (sync lag), it was already seen.
      const result = await importer.sync({ force: true });
      assert.equal(result.imported, 0);
      assert.deepEqual(await requestStore.list(), []);
    });
  });
});

describe('createJsonSeenStore', () => {
  test('starts empty and accumulates unique ids', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'keep-seen-'));
    try {
      const store = createJsonSeenStore(path.join(dir, 'nested', 'seen.json'));
      assert.deepEqual(await store.list(), []);
      await store.addMany(['a', 'b']);
      await store.addMany(['b', 'c']);
      assert.deepEqual(await store.list(), ['a', 'b', 'c']);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
