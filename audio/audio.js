// Озвучка предложений: готовые MP3 из audio/zdania/, список - в index.json.
// Файл ищется по тексту предложения: если текст изменили, а звук нет, значка просто не будет.
const sentenceAudio = (() => {
  const BASE = 'audio/zdania/';
  const CACHE = 'czasowniki-audio'; // то же имя в sw.js
  let index = {}, player, playing, listedDone;
  const listed = new Promise(r => { listedDone = r; });

  // Предложение с пропусками -> текст, который читает диктор
  function text(template, answers, gap = '___') {
    const list = [...answers];
    const s = template.split(gap).reduce((a, b) => a + list.shift() + b)
      .replace(/\((ja|ty|on|ona|ono|my|wy|oni|one)\)\s*/g, '')
      .replace(/\s+/g, ' ').replace(/ ([.,?!])/g, '$1').trim();
    return s[0].toUpperCase() + s.slice(1);
  }

  // Форма глагола читается с местоимением: «Ja otwieram.»
  const form = (person, f) => `${['Ja', 'Ty', 'On', 'My', 'Wy', 'Oni'][person]} ${f}.`;

  function stop() {
    if (!player) return;
    player.pause();
    if (playing) playing.classList.remove('on');
    playing = null;
  }

  // Значок в slot, если для предложения есть звук. Файл загружается сразу, поэтому
  // play() вызывается прямо в обработчике нажатия - иначе iPhone его не разрешит.
  async function mount(slot, sentence, name = 'Послушать предложение') {
    slot.dataset.want = sentence;
    await listed;
    // Пока список загружался, задание могло смениться; готовый значок не трогаем, чтобы не оборвать звук
    if (slot.dataset.want !== sentence || slot.firstChild) return;
    const file = Object.hasOwn(index, sentence) && index[sentence];
    if (!file) return;
    let url;
    const load = () => fetch(BASE + file).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(b => { url = URL.createObjectURL(b); });
    let ready = load().catch(() => {});
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'listen';
    button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
    const label = (text, failed) => {
      button.title = text;
      button.setAttribute('aria-label', text);
      button.classList.toggle('err', !!failed);
    };
    label(name);
    button.onmousedown = e => e.preventDefault(); // курсор остаётся в поле ответа
    button.onclick = async () => {
      try {
        if (!url) { await ready; if (!url) await (ready = load()); }
        if (!button.isConnected) return;
        stop();
        player ||= new Audio();
        player.onended = stop;
        player.src = url;
        playing = button;
        button.classList.add('on');
        label(name);
        await player.play();
      } catch (e) {
        if (e.name === 'AbortError') return; // нажали ещё раз во время запуска
        stop();
        label('Не удалось включить звук. Нажми ещё раз', true);
      }
    };
    slot.append(button);
  }

  function clear(slot) {
    stop();
    delete slot.dataset.want;
    slot.innerHTML = '';
  }

  // Докачать весь звук для работы без интернета и убрать устаревшие файлы
  async function saveOffline() {
    if (!('caches' in window) || !navigator.serviceWorker || navigator.connection?.saveData) return;
    await navigator.serviceWorker.ready;
    const cache = await caches.open(CACHE);
    const want = new Set(Object.values(index).map(f => new URL(BASE + f, location.href).href));
    // Список записей хранится вместе с ними: версии без звука он не нужен, поэтому в sw.js его нет
    const list = new URL(BASE + 'index.json', location.href).href;
    await cache.put(list, new Response(JSON.stringify(index), {headers: {'Content-Type': 'application/json'}}));
    want.add(list);
    const have = new Set();
    for (const r of await cache.keys()) want.has(r.url) ? have.add(r.url) : await cache.delete(r);
    const left = [...want].filter(u => !have.has(u));
    const worker = async () => { while (left.length) await cache.add(left.shift()); };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  async function init() {
    if (!/^https?:$/.test(location.protocol)) return;
    try {
      const r = await fetch(BASE + 'index.json');
      if (!r.ok) return;
      index = await r.json();
      listedDone();
      await saveOffline();
    } catch (e) {} // без звука тренажёр работает как раньше
  }

  return {text, form, mount, clear, stop, init};
})();
