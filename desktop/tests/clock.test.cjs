const test = require('node:test');
const assert = require('node:assert/strict');
const {answers, grade, examples} = require('../ui/clock.js');

test('distinguishes official and informal readings and accepts equivalent quarter-hour phrases', () => {
  const {official, informal} = answers(16, 15);
  assert.equal(grade('Jest godzina Szesnasta   PIĘTNAŚCIE.', official), 'correct');
  assert.equal(grade('kwadrans po czwartej', informal), 'correct');
  assert.equal(grade('piętnaście po czwartej', informal), 'correct');
  assert.equal(grade('kwadrans po czwartej', official), 'wrong');
  assert.equal(grade('kwadrans po piątej', informal), 'wrong');
});

test('accepts half-past and minutes-to with the next hour, including midnight', () => {
  assert.equal(grade('wpół do dziesiątej', answers(9,30).informal), 'correct');
  assert.equal(grade('wpół do dziewiątej', answers(9,30).informal), 'wrong');
  assert.equal(grade('za kwadrans siódma', answers(18,45).informal), 'correct');
  assert.equal(grade('za dwadzieścia północ', answers(23,40).informal), 'correct');
  assert.equal(grade('wpół do pierwszej', answers(0,30).informal), 'correct');
});

test('accepts round hours and a leading zero and distinguishes spelling from the wrong time', () => {
  assert.equal(grade('osiemnasta', answers(18,0).official), 'correct');
  assert.equal(grade('południe', answers(12,0).informal), 'correct');
  assert.equal(grade('północ', answers(0,0).informal), 'correct');
  assert.equal(grade('dwudziesta druga zero pięć', answers(22,5).official), 'correct');
  assert.equal(grade('osmа', answers(8,0).official), 'wrong'); // Cyrillic final a
  assert.equal(grade('osma', answers(8,0).official), 'accents');
  assert.equal(grade('  ', answers(8,0).official), 'empty');
});

test('every exercise has distinct, complete answer sets without missing number words', () => {
  assert.equal(new Set(examples.map(String)).size, examples.length);
  for (const [hour, minute] of examples) {
    for (const forms of Object.values(answers(hour, minute))) {
      assert.ok(forms.length);
      assert.ok(forms.every(s => s.length && !s.includes('undefined')));
    }
  }
});
