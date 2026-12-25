// Связывает предложения тренажёра с озвучкой.
//   node tools/audio/sentences.cjs csv     предложения из приложения -> sentences.csv
//   node tools/audio/sentences.cjs index   готовые MP3 -> audio/zdania/index.json
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const root = path.join(__dirname, '../..');
const csvFile = path.join(__dirname, 'sentences.csv');
const audioDir = path.join(root, 'audio/zdania');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function sentences() {
  const page = read('index.html');
  const from = page.indexOf('const SETS = [');
  const sets = vm.runInNewContext(page.slice(from, page.indexOf('\n];', from) + 3) + 'SETS');
  const tasks = vm.runInNewContext(read('desktop/ui/przyimki.js') + '\nprepositionTasks');
  const {text, form} = vm.runInNewContext(read('audio/audio.js') + '\nsentenceAudio');
  const cut = (a, b) => { const i = page.indexOf(a); return page.slice(i, page.indexOf(b, i) + b.length); };
  const verbs = vm.runInNewContext(cut('const sie = ', '\n') + cut('const A = ', '\n];') + 'VERBS');
  const words = vm.runInNewContext(cut('const BT = {', '\n};') + cut('Object.values(BT).forEach(th=>', '\n') + cut('function zFrames(', '\n}') + `
    Object.entries(BT).flatMap(([th, t]) => t.w.flatMap(w => ['b', 'm'].flatMap(cs =>
      zFrames(th, w, cs).map((frame, i) => ({id: th + '-' + w.m + '-' + cs + (i + 1), frame, word: w[cs]})))))`);
  const ascii = s => s.replaceAll('ł', 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll(' ', '-');
  const two = n => String(n).padStart(2, '0');
  const seen = new Set();
  return [
    ...sets.flatMap(s => s.items.map(([t,, a], i) => ({id: `${s.id}-${two(i + 1)}`, text: text(t, a.split(' / '))}))),
    ...tasks.map((q, i) => ({id: `P${two((i >> 1) + 1)}-${i % 2 + 1}`, text: text(q.sentence, [q.answer], '_')})),
    ...verbs.flatMap(v => v.f.map((f, p) => ({id: `F-${ascii(v.inf)}-${p + 1}`, text: form(p, f)}))),
    ...words.map(w => ({id: `B-${ascii(w.id)}`, text: text(w.frame, [w.word])})),
  ].filter(s => !seen.has(s.text) && seen.add(s.text)); // одинаковый текст озвучиваем один раз
}

const quote = s => /[",]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
const csv = () => ['id,text', ...sentences().map(s => `${s.id},${quote(s.text)}`)].join('\n') + '\n';

// ?v= меняется вместе с файлом, поэтому новый дубль не застрянет в кэше
function index() {
  const manifest = JSON.parse(fs.readFileSync(path.join(audioDir, 'manifest.json'), 'utf8'));
  const out = {};
  for (const {id, text} of sentences()) {
    const m = manifest[id];
    if (!m || m.text !== text) throw new Error(`${id}: нет озвучки для «${text}». Запусти generate_sentences.py`);
    const hash = crypto.createHash('sha1').update(fs.readFileSync(path.join(audioDir, m.file))).digest('hex').slice(0, 8);
    out[text] = `${m.file}?v=${hash}`;
  }
  return JSON.stringify(out, null, 1) + '\n';
}

module.exports = {sentences, csv, index, csvFile, audioDir};

if (require.main === module) {
  const command = process.argv[2];
  if (command === 'csv') fs.writeFileSync(csvFile, csv());
  else if (command === 'index') fs.writeFileSync(path.join(audioDir, 'index.json'), index());
  else { console.error('Команда: csv или index'); process.exit(1); }
}
