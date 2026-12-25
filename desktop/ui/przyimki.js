// Each row follows one diagram. Two sentences practise the same relation.
const prepositionTopics = ['Где?', 'Ориентиры', 'Куда и откуда?', 'Путь'];
const prepositionRows = [
  [0, 'przy', 'у, рядом с · miejscownik',
    'Siedzimy _ oknie.|Мы сидим у окна.',
    'Spotkajmy się _ wejściu.|Встретимся у входа.'],
  [0, 'w', 'внутри · miejscownik',
    'Klucze są _ kieszeni.|Ключи в кармане.',
    'Mieszkamy _ Krakowie.|Мы живём в Кракове.'],
  [0, 'na', 'на поверхности · miejscownik',
    'Książka leży _ stole.|Книга лежит на столе.',
    'Dzieci siedzą _ dywanie.|Дети сидят на ковре.'],
  [0, 'pod', 'под · narzędnik',
    'Kot śpi _ łóżkiem.|Кот спит под кроватью.',
    'Buty stoją _ krzesłem.|Туфли стоят под стулом.'],
  [0, 'nad', 'над · narzędnik',
    'Lampa wisi _ stołem.|Лампа висит над столом.',
    'Ptaki krążą _ jeziorem.|Птицы кружат над озером.'],
  [1, 'między', 'между · narzędnik',
    'Bank jest _ pocztą a apteką.|Банк между почтой и аптекой.',
    'Siedzę _ Olą a Tomkiem.|Я сижу между Олей и Томеком.'],
  [1, 'wśród', 'среди · dopełniacz',
    'Domek stoi _ drzew.|Домик стоит среди деревьев.',
    'Czuję się dobrze _ przyjaciół.|Мне хорошо среди друзей.'],
  [3, 'wokół', 'вокруг · dopełniacz',
    'Biegniemy _ jeziora.|Мы бежим вокруг озера.',
    'Ziemia krąży _ Słońca.|Земля вращается вокруг Солнца.'],
  [2, 'do', 'куда, внутрь · dopełniacz',
    'Wchodzę _ sklepu.|Я захожу в магазин.',
    'Wkładam klucze _ kieszeni.|Я кладу ключи в карман.'],
  [2, 'na', 'куда, на поверхность · biernik',
    'Kładę książkę _ stół.|Я кладу книгу на стол.',
    'Kot wskakuje _ parapet.|Кот запрыгивает на подоконник.'],
  [2, 'ku', 'по направлению к · celownik',
    'Statek płynie _ brzegowi.|Корабль плывёт к берегу.',
    'Dziewczynka biegnie _ mamie.|Девочка бежит навстречу маме.'],
  [3, 'przez', 'через, сквозь · biernik',
    'Pociąg jedzie _ tunel.|Поезд едет через тоннель.',
    'Patrzę _ okno.|Я смотрю через окно.'],
  [3, 'wzdłuż', 'вдоль · dopełniacz',
    'Idziemy _ rzeki.|Мы идём вдоль реки.',
    'Ścieżka biegnie _ płotu.|Тропинка идёт вдоль забора.'],
  [3, 'w poprzek', 'поперёк · dopełniacz',
    'Drzewo leży _ drogi.|Дерево лежит поперёк дороги.',
    'Most biegnie _ doliny.|Мост проходит поперёк долины.'],
  [3, 'od … do', 'от … до · dopełniacz после обоих предлогов',
    'Idziemy _ mostu do parku.|Мы идём от моста до парка.',
    'Biegniemy od szkoły _ domu.|Мы бежим от школы до дома.'],
  [1, 'przed', 'перед · narzędnik',
    'Autobus stoi _ szkołą.|Автобус стоит перед школой.',
    'Czekam _ kinem.|Я жду перед кинотеатром.'],
  [1, 'za', 'за, позади · narzędnik',
    'Ogród jest _ domem.|Сад за домом.',
    'Chłopiec stoi _ drzwiami.|Мальчик стоит за дверью.'],
  [2, 'od', 'от, прочь от · dopełniacz',
    'Odchodzę _ okna.|Я отхожу от окна.',
    'Łódź odpływa _ brzegu.|Лодка отплывает от берега.'],
  [2, 'z', 'из · dopełniacz',
    'Wychodzę _ domu.|Я выхожу из дома.',
    'Wyjmuję list _ koperty.|Я достаю письмо из конверта.'],
  [0, 'wewnątrz', 'внутри · dopełniacz',
    'Kasa jest _ dworca.|Касса находится внутри вокзала.',
    'Czujnik jest _ urządzenia.|Датчик находится внутри устройства.'],
  [1, 'obok', 'рядом с · dopełniacz',
    'Piekarnia jest _ banku.|Пекарня рядом с банком.',
    'Siadam _ koleżanki.|Я сажусь рядом с подругой.'],
  [1, 'powyżej', 'выше уровня · dopełniacz',
    'Temperatura jest _ zera.|Температура выше нуля.',
    'Schronisko leży _ granicy lasu.|Приют находится выше границы леса.'],
  [1, 'poniżej', 'ниже уровня · dopełniacz',
    'Temperatura spadła _ zera.|Температура опустилась ниже нуля.',
    'Wioska leży _ poziomu morza.|Деревня находится ниже уровня моря.']
];

const prepositionTasks = prepositionRows.flatMap(([topic, label, rule, ...pairs]) =>
  pairs.map((pair, i) => {
    const [sentence, translation] = pair.split('|');
    const answer = label === 'od … do' ? ['od', 'do'][i] : label;
    return {topic, answer, rule, sentence, translation};
  })
);

function initPrepositions({store, shuffle, strip, twoClick, logResult, audio}) {
  const view = document.getElementById('v-przyimki');
  const get = selector => view.querySelector(selector);
  const key = 'plc-przyimki';
  const state = store.get(key, {topics: prepositionTopics.map((_,i) => i), mode: 'choice', results: {}});
  state.showTranslation ??= true;
  const save = () => store.set(key, state);
  const resetLabel = 'Сбросить прогресс групп';
  const selected = () => prepositionTasks.filter(q => state.topics.includes(q.topic));
  const result = q => state.results[q.sentence];
  let current, queue = [], correct = 0, attempts = 0, streak = 0;

  view.innerHTML = `
    <div class="card">
      <p class="label">Группы предлогов</p>
      <div class="chips" id="prepTopics">${prepositionTopics.map((t,i) =>
        `<button class="chip" data-topic="${i}">${t}</button>`).join('')}</div>
      <p class="label" style="margin-top:14px">Режим</p>
      <div class="chips">
        <button class="chip" data-mode="type">Ввод</button>
        <button class="chip" data-mode="choice">Выбор из 4</button>
        <button id="prepTranslation" role="switch" aria-checked="${state.showTranslation}">Показывать перевод</button>${audio ? audio.switchHTML() : ''}
      </div>
      <div class="actions"><button class="btn ghost" id="prepReset">${resetLabel}</button></div>
    </div>
    <div class="card" id="prepCard"></div>
    <div class="card">
      <details>
        <summary>Схема предлогов <span>· Przyimki</span></summary>
        <p>Где? <b>Na stole</b> (на столе). Куда? <b>Na stół</b> (на стол).</p>
        <p>Откуда? <b>Z domu</b> (из дома), <b>od domu</b> (от дома).</p>
        <img loading="lazy" width="1154" height="1363" style="width:100%;height:auto" src="${view.dataset.poster}" alt="Przyimki: положение и направление движения">
        <table class="conj">${prepositionRows.map(([,label,rule]) =>
          `<tr><td lang="pl">${label}</td><td>${rule}</td></tr>`).join('')}</table>
      </details>
    </div>`;

  const toggle = get('#prepTranslation');
  toggle.onclick = () => {
    state.showTranslation = !state.showTranslation;
    toggle.setAttribute('aria-checked', String(state.showTranslation));
    const translation = get('#prepCard .sub');
    if (translation) translation.hidden = !state.showTranslation;
    save();
  };

  function controls() {
    view.querySelectorAll('.chip').forEach(button => {
      const active = button.dataset.mode ? state.mode === button.dataset.mode :
        state.topics.includes(Number(button.dataset.topic));
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function progress() {
    const all = selected();
    const done = all.filter(q => result(q) === 'ok').length;
    const missed = all.filter(q => result(q) === 'retry').length;
    get('#prepProgress').innerHTML = `
      <div class="row" style="justify-content:space-between">
        <span class="score">Предлоги</span>
        <span class="score">верно <b>${correct}</b> / ${attempts} · серия <b>${streak}</b></span>
      </div>
      <div class="progress" style="margin:8px 0 4px"><i style="width:${100*done/all.length}%"></i></div>
      <div class="score">выучено <b>${done}</b> из ${all.length} · осталось ${all.length-done}${missed ? ' (с ошибками '+missed+')' : ''}</div>`;
  }

  function start() {
    queue = shuffle(selected().filter(q => result(q) !== 'ok'));
    controls();
    delete get('#prepReset').dataset.sure;
    get('#prepReset').textContent = resetLabel;
    next();
  }

  function next() {
    current = queue.shift();
    render();
  }

  function render() {
    const box = get('#prepCard');
    if (!current) {
      box.innerHTML = '<div id="prepProgress"></div><h2 style="margin-top:16px">Все предлоги выбранных групп выучены!</h2><p class="muted">Выбери другие группы или сбрось прогресс выше.</p>';
      progress();
      return;
    }
    const q = current;
    const typing = state.mode === 'type';
    const choices = [...new Set(prepositionTasks.filter(t => t.topic === q.topic && t.answer !== q.answer).map(t => t.answer))];
    const options = shuffle([q.answer, ...shuffle(choices).slice(0,3)]);
    const [left, right] = q.sentence.split('_');
    box.innerHTML = `<div id="prepProgress"></div>
      <div class="prompt" lang="pl" style="font-size:1.55rem;line-height:1.4;margin:12px 0 4px">${left}<span class="pron">___</span>${right}<span class="audio-slot"></span></div>
      <div class="sub" lang="ru"${state.showTranslation ? '' : ' hidden'}>${q.translation}</div>
      ${typing ? '<input class="ans" lang="pl" aria-label="Вставь предлог" placeholder="Вставь предлог" autocomplete="off" autocapitalize="off" spellcheck="false">' :
        `<div class="choices" lang="pl">${options.map(o => `<button>${o}</button>`).join('')}</div>`}
      <div class="fb-slot" role="status"></div>
      <div class="actions">
        ${typing ? '<button class="btn primary ck">Проверить</button><button class="btn ghost sw">Ответ</button>' : ''}
        <button class="btn primary nx hidden">Дальше</button>
      </div>`;
    progress();
    if (audio) audio.set(get('.audio-slot'), q.sentence, [q.answer], '_');
    const input = get('input');
    const advance = get('.nx');
    const buttons = box.querySelectorAll('.choices button');
    advance.onclick = () => {
      next();
      if (typing && get('input')) get('input').focus();
    };

    function check(value, reveal = false) {
      if (!advance.classList.contains('hidden')) return;
      const answer = value.trim().toLowerCase().normalize('NFC').replace(/\s+/g,' ');
      if (!answer && !reveal) return input.focus();
      const ok = answer === q.answer;
      const diac = !ok && strip(answer) === strip(q.answer);
      attempts++;
      if (ok) { correct++; streak++; }
      else { streak = 0; queue.push(q); }
      state.results[q.sentence] = ok ? 'ok' : 'retry';
      save();
      logResult('przyimki', q.answer, q.topic, value, ok ? 'ok' : reveal ? 'show' : diac ? 'diac' : 'bad');
      progress();
      get('.pron').textContent = q.answer;
      buttons.forEach(b => {
        b.disabled = true;
        if (b.textContent === q.answer) b.classList.add('ok');
        else if (b.textContent === answer) b.classList.add('bad');
      });
      if (input) {
        input.readOnly = true;
        if (reveal) input.value = q.answer;
        input.classList.add(ok ? 'ok' : diac || reveal ? 'diac' : 'bad');
        get('.ck').classList.add('hidden');
        get('.sw').classList.add('hidden');
      }
      const msg = ok ? 'Верно!' : reveal ? 'Ответ' : diac ? 'Проверь польские буквы' : 'Правильный ответ';
      get('.fb-slot').innerHTML = `<div class="fb ${ok ? 'ok' : diac || reveal ? 'diac' : 'bad'}">${msg} <b>${q.answer}</b> · ${q.rule}${ok ? '' : '<br>Повторим это предложение позже.'}</div>`;
      if (audio) audio.set(get('.audio-slot'), q.sentence, [q.answer], '_', true);
      advance.classList.remove('hidden');
      advance.focus({preventScroll:true});
      advance.scrollIntoView({block:'nearest'});
    }

    buttons.forEach(b => b.onclick = () => check(b.textContent));
    if (typing) {
      input.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          if (input.readOnly) advance.click();
          else check(input.value);
        }
      };
      get('.ck').onclick = () => check(input.value);
      get('.sw').onclick = () => check('', true);
    }
  }

  view.querySelectorAll('[data-topic]').forEach(b => b.onclick = () => {
    const topic = Number(b.dataset.topic);
    if (!state.topics.includes(topic)) state.topics.push(topic);
    else if (state.topics.length > 1) state.topics = state.topics.filter(t => t !== topic);
    else return;
    save();
    start();
  });
  view.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    if (state.mode === b.dataset.mode) return;
    state.mode = b.dataset.mode;
    save();
    controls();
    if (!current) return;
    if (get('.nx').classList.contains('hidden')) render();
    else next();
  });
  const reset = get('#prepReset');
  twoClick(reset, reset.textContent, () => {
    selected().forEach(q => delete state.results[q.sentence]);
    correct = attempts = streak = 0;
    save();
    start();
  });
  start();
}
