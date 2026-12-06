const test = require('node:test');
const assert = require('node:assert/strict');
const backup = require('../ui/progress-backup.js');
const data = {'plc-done':{forms:{},sent:{example:1},words:{}}};
function harness(overrides = {}) {
  const calls = [];
  const flow = backup({
    invoke: async (name, args) => { calls.push([name,args]); return name === 'choose_progress_backup' ? data : true; },
    flush: async () => { calls.push(['flush']); return true; },
    confirm: async () => { calls.push(['confirm']); return true; },
    restart: () => calls.push(['restart']),
    notify: () => {}, controls: () => {}, ...overrides
  });
  return {flow,calls};
}
test('cancelled restore does not change progress', async () => {
  const {flow,calls} = harness({confirm: async () => false});
  await flow.restore();
  assert.deepEqual(calls.map(x => x[0]),['choose_progress_backup']);
});
test('successful restore validates through the native picker, confirms, flushes, then reloads', async () => {
  const {flow,calls} = harness();
  await flow.restore();
  assert.deepEqual(calls.map(x => x[0]),['choose_progress_backup','confirm','flush','restore_progress_backup','restart']);
  assert.deepEqual(calls[3][1],{data});
  assert.equal(flow.busy(),false);
});
test('failed local save stops an export before the picker opens', async () => {
  const errors = [];
  const {flow,calls} = harness({flush:async () => false,notify:msg => errors.push(msg)});
  await flow.export();
  assert.deepEqual(calls,[]);
  assert.ok(errors.at(-1));
});
test('one backup operation at a time; it remains busy while a picker is open', async () => {
  let complete;
  const {flow,calls} = harness({invoke:async name => { calls.push(name); return new Promise(resolve => {complete = resolve;}); }});
  const first = flow.restore();
  assert.equal(flow.busy(),true);
  await flow.undo();
  complete(null);
  await first;
  assert.deepEqual(calls,['choose_progress_backup']);
  assert.equal(flow.busy(),false);
});
