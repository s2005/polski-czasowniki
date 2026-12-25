const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {sentences, csv, index, csvFile, audioDir} = require('./sentences.cjs');

test('every sentence is complete and unique', () => {
  const all = sentences();
  for (const s of all) assert.match(s.text, /^[^_()]+[.?!]$/, s.id);
  assert.equal(new Set(all.map(s => s.text)).size, all.length);
  assert.equal(new Set(all.map(s => s.id)).size, all.length);
  assert.ok(all.some(s => s.text === 'Proszę kurczaka z frytkami.'));
  assert.ok(all.some(s => s.text === 'To są okulary przeciwsłoneczne.'));
  assert.equal(all.find(s => s.id === 'F-uczyc-sie-6').text, 'Oni uczą się.');
  assert.equal(all.find(s => s.id === '8B-13').text, 'Przepraszam, ale nie rozumiem.');
});

test('sentences.csv matches the app', () => {
  assert.equal(fs.readFileSync(csvFile, 'utf8'), csv());
});

test('index.json matches the MP3 files', () => {
  assert.equal(fs.readFileSync(path.join(audioDir, 'index.json'), 'utf8'), index());
  const used = new Set(Object.values(JSON.parse(index())).map(f => f.split('?')[0]));
  const files = fs.readdirSync(audioDir).filter(f => f.endsWith('.mp3'));
  assert.deepEqual(files.filter(f => !used.has(f)), []);
});
