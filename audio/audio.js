// Озвучка предложений: готовые MP3 из audio/zdania/, список - в index.json.
// Файл ищется по тексту предложения: если текст изменили, а звук нет, кнопки просто не будет.
const sentenceAudio = (() => {
  const BASE = 'audio/zdania/';
  const CACHE = 'czasowniki-audio'; // то же имя в sw.js
  let index = {}, player, playing;

  // Предложение с пропусками -> текст, который читает диктор
  function text(template, answers, gap = '___') {
    const list = [...answers];
    const s = template.split(gap).reduce((a, b) => a + list.shift() + b)
      .replace(/\((ja|ty|on|ona|ono|my|wy|oni|one)\)\s*/g, '')
      .replace(/\s+/g, ' ').replace(/ ([.,?!])/g, '$1').trim();
    return s[0].toUpperCase() + s.slice(1);
  }

  function stop() {
    if (!player) return;
    player.pause();
    if (playing) playing.classList.remove('on');
    playing = null;
  }

  // Кнопка в slot, если для предложения есть звук. Файл загружается сразу, поэтому
  // play() вызывается прямо в обработчике нажатия - иначе iPhone его не разрешит.
  function mount(slot, sentence) {
    stop();
    slot.innerHTML = '';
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
    button.className = 'btn ghost listen';
    button.textContent = '▶ Послушать';
    const start = () => {
      stop();
      player ||= new Audio();
      player.onended = stop;
      player.src = url;
      playing = button;
      button.classList.add('on');
      return player.play();
    };
    button.onclick = async () => {
      try {
        if (!url) { await ready; if (!url) await (ready = load()); }
        if (!button.isConnected) return;
        await start();
      } catch (e) {
        if (e.name === 'AbortError') return; // нажали ещё раз во время запуска
        stop();
        button.textContent = e.name === 'NotAllowedError' ? '▶ Нажми ещё раз' : '▶ Звук не загрузился, повторить';
      }
    };
    slot.append(button);
  }

  // Докачать весь звук для работы без интернета и убрать устаревшие файлы
  async function saveOffline() {
    if (!('caches' in window) || !navigator.serviceWorker || navigator.connection?.saveData) return;
    await navigator.serviceWorker.ready;
    const cache = await caches.open(CACHE);
    const want = new Set(Object.values(index).map(f => new URL(BASE + f, location.href).href));
    const have = new Set();
    for (const r of await cache.keys()) want.has(r.url) ? have.add(r.url) : await cache.delete(r);
    for (const u of want) if (!have.has(u)) await cache.add(u);
  }

  async function init() {
    if (!/^https?:$/.test(location.protocol)) return;
    try {
      const r = await fetch(BASE + 'index.json');
      if (!r.ok) return;
      index = await r.json();
      await saveOffline();
    } catch (e) {} // без звука тренажёр работает как раньше
  }

  return {text, mount, stop, init};
})();
