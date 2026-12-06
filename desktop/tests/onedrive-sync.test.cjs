const test = require('node:test');
const assert = require('node:assert/strict');
const sync = require('../ui/onedrive-sync.js');
const progress = n => ({'plc-days':{'2026-12-06':{n,ok:n}}});
const copy = (etag, n) => ({etag,progress:progress(n)});
function harness({remote = copy('v1',1), local = 1, base = copy('v1',1), dirty = false} = {}) {
  const box = {remote,state:{revision:1,base,dirty,progress:{...progress(local),'plc-mode':'device'}},writes:[]};
  const cloud = {
    read: async () => box.remote,
    write: async (contents, guard) => {
      box.writes.push(guard);
      return box.remote = {etag:'v2',progress:contents,verified:true};
    }
  };
  const disk = {
    read: async () => ({...box.state}),
    ack: async (base, revision, receipt) => {
      assert.equal(base,box.state.base);
      const current = revision === box.state.revision;
      box.state.base = receipt;
      if (current) box.state.dirty = false;
      return current;
    },
    adopt: async (base, revision, remote) => {
      assert.equal(base,box.state.base);
      if (revision !== box.state.revision) return false;
      box.state.progress = {...remote.progress,'plc-mode':box.state.progress['plc-mode']};
      box.state.base = remote;
      return true;
    }
  };
  return {...box, box, cloud, disk, engine:sync({disk,cloud})};
}
test('a remote-only change is loaded automatically and preserves device settings', async () => {
  const h = harness({remote:copy('v2',2)});
  assert.equal(await h.engine.run(),'synced');
  assert.deepEqual(h.box.state.progress,{...progress(2),'plc-mode':'device'});
  assert.deepEqual(h.writes,[]);
});
test('a local-only change is conditionally uploaded, without device settings', async () => {
  const h = harness({local:2,dirty:true});
  assert.equal(await h.engine.run(),'synced');
  assert.deepEqual(h.writes,[{ifMatch:'v1',createOnly:false}]);
  assert.deepEqual(h.box.remote.progress,progress(2));
  assert.equal(h.box.state.dirty,false);
});
test('provider read-back is required before reporting a local edit synced', async () => {
  const h = harness({local:2,dirty:true});
  h.cloud.write = async () => ({...copy('v2',2),verified:false});
  assert.equal(await h.engine.run(),'unverified');
  assert.equal(h.box.state.dirty,true);
});
test('offline saves stay queued and can be acknowledged on a later pass', async () => {
  const h = harness({local:2,dirty:true});
  const read = h.cloud.read;
  h.cloud.read = async () => { throw Error('offline'); };
  assert.equal(await h.engine.run(),'on-device');
  assert.equal(h.box.state.dirty,true);
  h.cloud.read = read;
  assert.equal(await h.engine.run(),'synced');
});
test('simultaneous divergent edits preserve both copies', async () => {
  const h = harness({remote:copy('v2',3),local:2,dirty:true});
  assert.equal(await h.engine.run(),'conflict');
  assert.deepEqual(h.box.state.progress['plc-days'],progress(2)['plc-days']);
  assert.deepEqual(h.box.remote,copy('v2',3));
  assert.deepEqual(h.writes,[]);
});
test('new device or external deletion never overwrites existing progress', async () => {
  assert.equal(await harness({base:null}).engine.run(),'synced'); // same progress, safe to link
  const diverged = harness({base:null,local:0});
  assert.equal(await diverged.engine.run(),'choose-copy');
  assert.deepEqual(diverged.writes,[]);
  const deleted = harness({remote:null,local:2,dirty:true});
  assert.equal(await deleted.engine.run(),'conflict');
  assert.deepEqual(deleted.writes,[]);
});
test('a newer offline edit made during upload remains queued', async () => {
  const h = harness({local:2,dirty:true});
  const write = h.cloud.write;
  h.cloud.write = async (...args) => {
    h.box.state.revision++;
    h.box.state.progress = progress(3);
    return write(...args);
  };
  assert.equal(await h.engine.run(),'on-device');
  assert.deepEqual(h.box.state.progress,progress(3));
  assert.equal(h.box.state.dirty,true);
  assert.deepEqual(h.box.state.base.progress,progress(2));
});
test('a first cloud write is creation-only', async () => {
  const h = harness({remote:null,base:null,local:2,dirty:true});
  assert.equal(await h.engine.run(),'synced');
  assert.deepEqual(h.writes,[{ifMatch:null,createOnly:true}]);
});
