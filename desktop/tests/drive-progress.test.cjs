const test = require('node:test');
const assert = require('node:assert/strict');
const sync = require('../ui/drive-progress.js');

const day = '2026-12-05';
const id = suffix => 'stable-prototype-' + suffix;
const empty = () => ({clock: 0, pending: []});
const exercise = key => ({'plc-done':{sent:{[key]:1}}, 'plc-days':{[day]:{n:1,ok:1}}});
const exercises = result => Object.keys(result['plc-done'].sent).sort();

function fakeDrive() {
  let n = 0;
  const files = new Map();
  return {files, list: async () => [...files.values()], allocateId: async () => id(++n), async put(batch, fileId) { files.set(fileId,batch); }};
}

test('Windows and Android changes made from the same starting state survive in either upload order', async () => {
  for (const order of [['windows','android'],['android','windows']]) {
    const disk = fakeDrive();
    const devices = Object.fromEntries(order.map(name => [name,sync.queue(empty(),{},exercise(name),id(name))]));
    for (const name of order) await sync.synchronize(devices[name],disk,async () => {});
    const {progress} = await sync.synchronize(empty(),disk,async () => {});
    assert.deepEqual(exercises(progress),['android','windows']);
    assert.equal(progress['plc-days'][day].n,2);
    assert.equal(progress['plc-days'][day].ok,2);
  }
});

test('retry after the upload succeeded but acknowledgement was lost reuses the same file ID', async () => {
  const disk = fakeDrive();
  let durable = sync.queue(empty(),{},exercise('windows'),id('win'));
  const save = async next => { durable = structuredClone(next); };
  const lost = {...disk, async put(...args) { await disk.put(...args); throw Error('response lost'); }};
  await assert.rejects(sync.synchronize(durable,lost,save),/response lost/);
  const original = durable.pending[0].fileId;
  assert.ok(original);
  const {progress} = await sync.synchronize(durable,disk,save);
  assert.deepEqual([...disk.files.keys()],[original]);
  assert.equal(durable.pending.length,0);
  assert.equal(progress['plc-days'][day].n,1);
});

test('reset preserves unrelated exercises and settings are never uploaded', () => {
  const old = exercise('a');
  const first = sync.buildBatch({id:id('first'),clock:1,before:{},after:old});
  const reset = sync.buildBatch({id:id('reset'),clock:3,before:old,after:{'plc-days':old['plc-days'],'plc-set':'7A'}});
  const second = sync.buildBatch({id:id('second'),clock:2,before:{},after:exercise('b')});
  assert.deepEqual(exercises(sync.replay([reset,second,first])),['b']);
  assert.ok(!JSON.stringify(reset).includes('plc-set'));
});

test('reducing the last known mistake does not erase a concurrent new one', () => {
  const before = {'plc-mist':{verb:1}};
  const b = (s,clock,from,to) => sync.buildBatch({id:id(s),clock,before:from,after:to});
  const journal = [b('start',1,{},before),b('offline-fix',2,before,{}),b('new-miss',2,before,{'plc-mist':{verb:2}})];
  assert.equal(sync.replay(journal)['plc-mist'].verb,1);
});

test('Drive transport stays within appDataFolder, pages, and verifies a conflicting upload', async () => {
  const batch = sync.queue(empty(),{},exercise('a'),id('event')).pending[0].batch;
  const fileId = id('file');
  const calls = [];
  const d = sync.drive({getAccessToken:async () => 'test-only',fetch:async (url, opts) => {
    calls.push({url,opts});
    const u = new URL(url);
    if (u.pathname.endsWith('generateIds')) {
      assert.equal(u.searchParams.get('space'),'appDataFolder');
      return Response.json({ids:[fileId]});
    }
    if (opts.method === 'POST') {
      assert.match(opts.body,/"parents":\["appDataFolder"\]/);
      assert.match(opts.body,new RegExp(fileId));
      return new Response('',{status:409});
    }
    if (u.searchParams.get('alt') === 'media') return Response.json(batch);
    assert.equal(u.searchParams.get('spaces'),'appDataFolder');
    return Response.json(u.searchParams.has('pageToken') ? {files:[{id:fileId,name:'polish-trainer-progress-v1-'+batch.id+'.json'}]} : {files:[],nextPageToken:'next'});
  }});
  assert.equal(await d.allocateId(),fileId);
  await d.put(batch,fileId);
  assert.deepEqual(await d.list(),[batch]);
  assert.ok(calls.every(({opts}) => opts.headers.Authorization === 'Bearer test-only' && opts.redirect === 'error'));
});

test('conflicting duplicate batch is rejected rather than silently counting wrong progress', () => {
  const batch = sync.queue(empty(),{},exercise('a'),id('conflict')).pending[0].batch;
  assert.throws(() => sync.replay([batch,{...batch,clock:batch.clock+1}]),/Conflicting progress batch ID/);
});
