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
test('selecting a folder with existing progress asks before replacing local progress', async () => {
  const calls = [];
  const {flow} = harness({
    invoke: async name => { calls.push(name); return {path:'OneDrive/Trainer', exists:true}; },
    confirm: async (message, action) => { calls.push(action); return false; }
  });
  await flow.chooseFolder(() => {});
  assert.deepEqual(calls, ['choose_progress_folder', 'Открыть прогресс из папки']);
});
test('chooses a fresh folder only after local saves are flushed and the user confirms', async () => {
  const calls = [];
  const {flow} = harness({
    invoke: async (name,args) => { calls.push([name,args]); return {path:'OneDrive/Trainer', exists:false}; },
    flush: async () => { calls.push(['flush']); return true; },
    confirm: async (_, action) => { calls.push([action]); return true; },
    restart: () => calls.push(['restart']),
  });
  await flow.chooseFolder(() => {});
  assert.deepEqual(calls, [
    ['flush'], ['choose_progress_folder',undefined], ['Использовать папку'],
    ['use_progress_folder',{existing:false}], ['restart']
  ]);
});
test('Android connects the original document with confirmation; it is not a restore', async () => {
  const calls = [];
  const {flow} = harness({
    invoke: async (name,args) => { calls.push([name,args]); return {document:true, exists:true}; },
    confirm: async (_, action) => { calls.push([action]); return true; },
    restart: () => calls.push(['restart']),
  });
  await flow.chooseFolder(() => {});
  assert.deepEqual(calls, [
    ['choose_progress_folder',undefined], ['Подключить файл'],
    ['use_progress_folder',{existing:true}], ['restart']
  ]);
});
test('a failed refresh leaves the phone state loaded and shows a warning', async () => {
  const calls = [];
  const {flow} = harness({
    invoke: async name => { calls.push(name); throw 'Конфликт'; },
    restart: () => calls.push('restart'),
  });
  await flow.refreshDocument(msg => calls.push(msg));
  assert.deepEqual(calls, ['refresh_progress_document', 'Конфликт']);
});
