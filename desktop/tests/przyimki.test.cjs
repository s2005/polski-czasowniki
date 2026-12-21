const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../ui/przyimki.js'), 'utf8');
const tasks = vm.runInNewContext(source + '\nprepositionTasks');

test('each poster diagram has two exercises with distinct progress keys', () => {
  const answers = 'przy w na pod nad między wśród wokół do na ku przez wzdłuż w_poprzek od/do przed za od z wewnątrz obok powyżej poniżej';
  const expected = answers.split(' ').flatMap(label =>
    label.includes('/') ? label.split('/') : Array(2).fill(label.replace('_', ' ')));
  assert.deepEqual(Array.from(tasks, q => q.answer), expected);
  assert.equal(new Set(tasks.map(q => q.sentence)).size, tasks.length);
  for (const q of tasks) {
    assert.equal(q.sentence.split('_').length, 2, q.sentence);
    assert.ok(q.translation && q.rule, q.sentence);
  }
});

test('each group supports four distinct choices', () => {
  for (const topic of new Set(tasks.map(q => q.topic))) {
    const answers = new Set(tasks.filter(q => q.topic === topic).map(q => q.answer));
    assert.ok(answers.size >= 4);
  }
});
