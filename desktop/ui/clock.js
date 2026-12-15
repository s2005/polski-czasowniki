(() => {
  'use strict';
  const hours = ['dwunasta','pierwsza','druga','trzecia','czwarta','piąta','szósta','siódma','ósma','dziewiąta','dziesiąta','jedenasta','dwunasta','trzynasta','czternasta','piętnasta','szesnasta','siedemnasta','osiemnasta','dziewiętnasta','dwudziesta','dwudziesta pierwsza','dwudziesta druga','dwudziesta trzecia'];
  const declined = ['dwunastej','pierwszej','drugiej','trzeciej','czwartej','piątej','szóstej','siódmej','ósmej','dziewiątej','dziesiątej','jedenastej'];
  const numbers = {5:'pięć',10:'dziesięć',15:'piętnaście',20:'dwadzieścia',25:'dwadzieścia pięć',30:'trzydzieści',35:'trzydzieści pięć',40:'czterdzieści',45:'czterdzieści pięć',50:'pięćdziesiąt',55:'pięćdziesiąt pięć'};
  const examples = [[16,15],[9,30],[18,45],[8,0],[22,5],[14,20],[7,50],[12,0],[19,25],[23,40],[0,30],[10,55],[17,35],[6,10],[13,0]];
  const normalize = s => s.normalize('NFC').toLocaleLowerCase('pl').trim().replace(/[.!?]+$/, '').trim().replace(/^jest\s+(godzina\s+)?|^godzina\s+/u, '').replace(/\s+/gu, ' ');
  const withoutAccents = s => s.normalize('NFD').replace(/\p{M}/gu,'').replace(/ł/g,'l');

  function answers(hour, minute) {
    const current = hour % 12, next = (hour + 1) % 12;
    const formalHour = hour === 0 ? 'zero' : hours[hour];
    const official = [];
    if (!minute) {
      official.push(formalHour, formalHour + ' zero zero');
      if (!hour) official.push('północ');
    } else {
      official.push(formalHour + ' ' + (minute < 10 ? 'zero ' : '') + numbers[minute]);
      if (minute < 10) official.push(formalHour + ' ' + numbers[minute]);
      if (!hour) official.push('zero zero ' + (minute < 10 ? 'zero ' : '') + numbers[minute]);
    }
    const informal = [];
    if (!minute) {
      if (hour === 0) informal.push('północ');
      if (hour === 12) informal.push('południe', 'w południe');
      informal.push(hours[current], 'punktualnie ' + hours[current]);
    } else {
      const after = hour === 0 ? 'północy' : declined[current];
      const before = hour === 23 ? 'północ' : hours[next];
      if (minute === 30) informal.push('wpół do ' + declined[next], 'w pół do ' + declined[next]);
      if (minute > 30) {
        informal.push('za ' + numbers[60-minute] + ' ' + before);
        if (minute === 45) informal.push('za kwadrans ' + before);
        if (hour === 23) informal.push('za ' + numbers[60-minute] + ' dwunasta');
      }
      informal.push(numbers[minute] + ' po ' + after);
      if (minute === 15) informal.push('kwadrans po ' + after);
    }
    return {official, informal};
  }

  function grade(value, accepted) {
    const normalized = normalize(value);
    if (!normalized) return 'empty';
    if (accepted.map(normalize).includes(normalized)) return 'correct';
    if (accepted.some(a => withoutAccents(normalize(a)) === withoutAccents(normalized))) return 'accents';
    return 'wrong';
  }

  if (typeof module !== 'undefined') module.exports = {answers, grade, examples};
  if (typeof document === 'undefined') return;
  const section = document.querySelector('#v-godziny');
  if (!section) return;
  const find = id => section.querySelector('#clock-' + id);
  const fields = [find('official'), find('informal')];
  const feedback = [find('official-feedback'), find('informal-feedback')];
  const audio = find('audio'), audioStatus = find('audio-status');
  const synth = globalThis.speechSynthesis;
  const polishVoice = () => synth?.getVoices().find(v => v.localService && /^pl(?:[-_]|$)/i.test(v.lang));
  let index = 0, solved = 0, counted = false;
  function refreshAudio() {
    const available = !!polishVoice();
    audio.disabled = !available;
    audioStatus.textContent = available ? '' : 'Озвучка недоступна: нужен установленный польский голос.';
  }
  refreshAudio();
  synth?.addEventListener('voiceschanged', refreshAudio);
  function render() {
    const [hour, minute] = examples[index];
    find('time').textContent = [hour,minute].map(n => String(n).padStart(2,'0')).join(':');
    fields.forEach(field => {field.value = ''; field.removeAttribute('aria-invalid');});
    feedback.forEach(el => {el.textContent = ''; el.className = '';});
    find('solution').hidden = true;
    find('solution').textContent = '';
    counted = false;
    find('pos').textContent = `${index+1} / ${examples.length} · Верно: ${solved}`;
  }
  find('form').addEventListener('submit', event => {
    event.preventDefault();
    const {official, informal} = answers(...examples[index]);
    const scores = [official, informal].map((expected, i) => {
      const result = grade(fields[i].value, expected);
      feedback[i].className = 'fb ' + ({correct:'ok',accents:'warn',wrong:'bad',empty:'warn'}[result]);
      feedback[i].textContent = ({correct:'Верно',accents:'Почти: проверь польские буквы.',wrong:'Пока неверно. Попробуй ещё раз.',empty:'Впиши ответ.'})[result];
      fields[i].setAttribute('aria-invalid', String(result === 'wrong' || result === 'accents'));
      return result;
    });
    if (!counted && scores.every(x => x === 'correct')) {
      counted = true;
      if (find('solution').hidden) solved++;
      find('pos').textContent = `${index+1} / ${examples.length} · Верно: ${solved}`;
    }
  });
  find('show').addEventListener('click', () => {
    const {official, informal} = answers(...examples[index]);
    find('solution').textContent = `Oficjalnie: ${official[0]}. Nieoficjalnie: ${informal[0]}.`;
    find('solution').hidden = false;
  });
  find('next').addEventListener('click', () => {
    synth?.cancel();
    index++;
    if (index === examples.length) { index = 0; solved = 0; }
    render();
  });
  audio.addEventListener('click', () => {
    const voice = polishVoice();
    if (!voice) { refreshAudio(); return; }
    const {official, informal} = answers(...examples[index]);
    const line = new SpeechSynthesisUtterance(`Jest ${official[0]}. Jest ${informal[0]}.`);
    line.voice = voice; line.lang = voice.lang; line.rate = 0.9;
    line.onerror = event => {
      if (!['canceled','interrupted'].includes(event.error)) audioStatus.textContent = 'Не удалось воспроизвести польскую озвучку.';
    };
    synth.cancel(); refreshAudio(); synth.speak(line);
  });
  window.addEventListener('hashchange', () => { if (location.hash !== '#godziny') synth?.cancel(); });
  render();
})();
