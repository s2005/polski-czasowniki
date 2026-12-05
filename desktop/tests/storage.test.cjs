const test = require('node:test');
const assert = require('node:assert/strict');
const nativeProgress = require('../ui/native-progress.js');

test('restores persisted progress and saves a single fresh snapshot for synchronous mutations', async () => {
  const calls = [];
  const store = await nativeProgress(async (command, args) => {
    if (command === 'load_progress') return {'plc-mode': 'type'};
    calls.push(args.data);
  }, () => {});
  assert.equal(store.get('plc-mode', 'pick'), 'type');
  const pending = {x: 1};
  store.set('plc-mist', pending);
  pending.x = 2;
  store.set('plc-done', {forms: {}});
  assert.equal(await store.flush(), true);
  assert.deepEqual(calls, [{'plc-mode':'type','plc-mist':{x:1},'plc-done':{forms:{}}}]);
});

test('serializes in-flight writes and prevents a stale snapshot overwriting newer progress', async () => {
  let resume;
  const calls = [];
  const store = await nativeProgress(async (command, args) => {
    if (command === 'load_progress') return {};
    calls.push(args.data.value);
    if(calls.length === 1) await new Promise(resolve => { resume = resolve; });
  }, () => {});
  store.set('value', 1);
  await Promise.resolve();
  store.set('value', 2);
  assert.deepEqual(calls, [1]);
  resume();
  assert.equal(await store.flush(), true);
  assert.deepEqual(calls, [1,2]);
});

test('surfaces a disk error and retries the newest snapshot on close', async () => {
  const states = [];
  let unavailable = true;
  const store = await nativeProgress(async (command, args) => {
    if (command === 'load_progress') return {};
    if (unavailable) throw Error('disk full');
    assert.equal(args.data.value, 7);
  }, status => states.push(status));
  store.set('value', 7);
  assert.equal(await store.flush(), false);
  assert.equal(states.at(-1), 'failed');
  unavailable = false;
  assert.equal(await store.flush(), true);
  assert.equal(states.at(-1), 'saved');
});

test('refuses to start if disk data cannot be read', async () => {
  await assert.rejects(nativeProgress(async () => { throw Error('corrupt progress'); }, () => {}), /corrupt/);
});

test('mobile avoids desktop window APIs and drains saves only when hidden', async () => {
  let listener, flushes = 0;
  const page = {visibilityState: 'visible', addEventListener(name, fn) {
    assert.equal(name, 'visibilitychange'); listener = fn;
  }};
  await nativeProgress.bindLifecycle({flush: async () => { flushes++; return true; }}, {
    desktop: false, page, getWindow() { assert.fail('desktop window touched on mobile'); },
  });
  listener();
  assert.equal(flushes, 0);
  page.visibilityState = 'hidden';
  listener();
  assert.equal(flushes, 1);
});

test('desktop keeps preventing close until storage succeeds', async () => {
  let close, persisted = false;
  const events = [];
  await nativeProgress.bindLifecycle({flush: async () => persisted}, {
    desktop: true,
    getWindow: () => ({onCloseRequested: async fn => {close = fn;}, destroy: async () => {events.push('destroy');}}),
  });
  const evt = {preventDefault: () => {events.push('prevent');}};
  await close(evt);
  persisted = true;
  await close(evt);
  assert.deepEqual(events, ['prevent', 'prevent', 'destroy']);
});
