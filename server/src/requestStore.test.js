import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createJsonRequestStore, requestIdFor, cleanRequestText, MAX_REQUEST_LENGTH } from './requestStore.js';

describe('requestIdFor', () => {
  test('ignores case, spacing, punctuation and accents', () => {
    assert.equal(requestIdFor('  Milk '), 'milk');
    assert.equal(requestIdFor('MILK!'), 'milk');
    assert.equal(requestIdFor('Crème   fraîche'), 'creme fraiche');
  });

  test('treats a simple plural as the same request', () => {
    assert.equal(requestIdFor('eggs'), requestIdFor('egg'));
    assert.equal(requestIdFor('bananas'), requestIdFor('banana'));
  });

  test('does not strip the s from short words', () => {
    assert.equal(requestIdFor('gas'), 'gas');
  });

  test('returns an empty id for text with nothing usable', () => {
    assert.equal(requestIdFor('   '), '');
    assert.equal(requestIdFor('!!!'), '');
    assert.equal(requestIdFor(null), '');
  });
});

describe('cleanRequestText', () => {
  test('collapses whitespace and trims', () => {
    assert.equal(cleanRequestText('  cream   cheese \n'), 'cream cheese');
  });

  test('caps the length', () => {
    assert.equal(cleanRequestText('a'.repeat(500)).length, MAX_REQUEST_LENGTH);
  });
});

describe('createJsonRequestStore', () => {
  let dir;
  let store;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'request-store-'));
    store = createJsonRequestStore(path.join(dir, 'nested', 'requests.json'));
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  test('starts empty when the file does not exist yet', async () => {
    assert.deepEqual(await store.list(), []);
  });

  test('adds a request and lists it back, creating the folder as needed', async () => {
    const { added, request } = await store.add('Milk');
    assert.equal(added, true);
    assert.equal(request.id, 'milk');
    assert.equal(request.text, 'Milk');
    assert.ok(request.addedAt);
    assert.deepEqual((await store.list()).map((r) => r.text), ['Milk']);
  });

  test('deduplicates repeats, keeping the first wording', async () => {
    await store.add('Milk');
    const second = await store.add(' milk ');
    assert.equal(second.added, false);
    assert.equal(second.request.text, 'Milk');
    assert.equal((await store.list()).length, 1);
  });

  test('rejects empty text without writing anything', async () => {
    const result = await store.add('   ');
    assert.deepEqual(result, { added: false, request: null });
    assert.deepEqual(await store.list(), []);
  });

  test('removes a request by id and reports whether anything was removed', async () => {
    await store.add('milk');
    await store.add('butter');
    assert.equal(await store.remove('milk'), true);
    assert.equal(await store.remove('milk'), false);
    assert.deepEqual((await store.list()).map((r) => r.id), ['butter']);
  });

  test('removeMany drops several at once and ignores unknown ids', async () => {
    await store.add('milk');
    await store.add('butter');
    await store.add('bread');
    const removed = await store.removeMany(['milk', 'bread', 'nope']);
    assert.equal(removed, 2);
    assert.deepEqual((await store.list()).map((r) => r.id), ['butter']);
  });

  test('concurrent adds are not lost', async () => {
    await Promise.all(['milk', 'butter', 'bread', 'eggs', 'cheese'].map((t) => store.add(t)));
    assert.equal((await store.list()).length, 5);
  });

  test('concurrent duplicate adds produce one entry', async () => {
    await Promise.all([store.add('milk'), store.add('Milk'), store.add('MILK')]);
    assert.equal((await store.list()).length, 1);
  });

  test('surfaces a corrupt file instead of silently overwriting it', async () => {
    const file = path.join(dir, 'broken.json');
    await fs.writeFile(file, '{not json');
    const broken = createJsonRequestStore(file);
    await assert.rejects(() => broken.list());
    await assert.rejects(() => broken.add('milk'));
    assert.equal(await fs.readFile(file, 'utf8'), '{not json');
  });
});
