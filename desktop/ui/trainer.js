(async () => {
/* ---------- данные ---------- */
const P = ['ja','ty','on / ona','my','wy','oni / one'];
const PV = [['ja'],['ty'],['on','ona','pan','pani'],['my'],['wy'],['oni','one']];
const G = {
  A:{name:'A · -ować', ends:['-uję','-ujesz','-uje','-ujemy','-ujecie','-ują'],
     rule:'Убери <b>-ować</b>, добавь <b>-uj-</b> + окончания -ę, -esz, -e, -emy, -ecie, -ą. <i>pracować → pracuję</i>'},
  B:{name:'B · -ać (-m, -sz)', ends:['-m','-sz','—','-my','-cie','-ją'],
     rule:'Убери <b>-ć</b>, добавь -m, -sz, ничего, -my, -cie, -ją. <i>czytać → czytam, czytają</i>'},
  C:{name:'C · -ić, -yć, -eć (-ę, -isz)', ends:['-ę / -ię','-isz / -ysz','-i / -y','-imy / -ymy','-icie / -ycie','-ą / -ią'],
     rule:'Убери <b>-ić / -yć / -eć</b>. После cz, sz, rz, ż → -ę, <b>-ysz</b>, -y… (tańczę, tańczysz). После b, p, w, m, n → <b>-ię … -ią</b> (lubię, lubią). Чередования в ja и oni: chodzić → chodzę, prosić → proszę, płacić → płacę, jeździć → jeżdżę, musieć → muszę.'},
  D:{name:'D · -ę, -esz', ends:['-ę','-esz','-e','-emy','-ecie','-ą'],
     rule:'Основа меняется: pisać → <b>pisz-</b>, móc → mog-/moż-, brać → bior-/bierz-. Окончания -ę, -esz, -e, -emy, -ecie, -ą. Ловушка: <b>-awać → -aję</b> (dawać → daję, wstawać → wstaję).'},
  S:{name:'Особые', ends:['-m','-sz','—','-my','-cie','-ją / -dzą'],
     rule:'Запоминаются целиком. jeść и wiedzieć: oni <b>jedzą, wiedzą</b>; rozumieć и umieć: oni <b>rozumieją, umieją</b>.'}
};
const sie = inf => inf.endsWith(' się') ? ' się' : '';
const A = (inf,ru,src) => ({inf,ru,g:'A',src,f:['uję','ujesz','uje','ujemy','ujecie','ują'].map(e=>inf.replace(/ować( się)?$/,'')+e+sie(inf))});
const B = (inf,ru,src) => ({inf,ru,g:'B',src,f:['m','sz','','my','cie','ją'].map(e=>inf.replace(/ć( się)?$/,'')+e+sie(inf))});
const M = (inf,ru,g,s,src) => ({inf,ru,g,src,f:s.split(',').map(x=>x.trim())});
const VERBS = [
  A('lądować','приземляться',1), A('parkować','парковать(ся)',1), A('studiować','учиться в вузе, изучать',1),
  A('pracować','работать',1), A('surfować','сёрфить (в интернете)',1), A('mailować','писать e-mail',1),
  A('interesować się','интересоваться',1), A('kupować','покупать'), A('gotować','готовить (еду)'),
  A('malować','рисовать красками'), A('dziękować','благодарить'), A('podróżować','путешествовать'),
  A('rysować','рисовать'), A('planować','планировать'), A('potrzebować','нуждаться'),

  B('czytać','читать',1), B('pływać','плавать',1), B('słuchać','слушать',1), B('śpiewać','петь',1),
  B('biegać','бегать',1), B('grać','играть',1), B('oglądać','смотреть',1), B('mieszkać','жить, проживать',1),
  B('znać','знать (кого/что)',1), B('przepraszać','извиняться',1), B('pytać','спрашивать'), B('czekać','ждать'),
  B('kochać','любить'), B('szukać','искать'), B('wracać','возвращаться'), B('pamiętać','помнить'),
  B('zamykać','закрывать'), B('otwierać','открывать'), B('odpoczywać','отдыхать'), B('zwiedzać','осматривать (город)'),
  B('nazywać się','называться'),

  M('lubić','любить, нравиться','C','lubię, lubisz, lubi, lubimy, lubicie, lubią',1),
  M('mówić','говорить','C','mówię, mówisz, mówi, mówimy, mówicie, mówią',1),
  M('robić','делать','C','robię, robisz, robi, robimy, robicie, robią',1),
  M('chodzić','ходить','C','chodzę, chodzisz, chodzi, chodzimy, chodzicie, chodzą',1),
  M('uczyć się','учиться','C','uczę się, uczysz się, uczy się, uczymy się, uczycie się, uczą się',1),
  M('tańczyć','танцевать','C','tańczę, tańczysz, tańczy, tańczymy, tańczycie, tańczą',1),
  M('woleć','предпочитать','C','wolę, wolisz, woli, wolimy, wolicie, wolą',1),
  M('myśleć','думать','C','myślę, myślisz, myśli, myślimy, myślicie, myślą'),
  M('widzieć','видеть','C','widzę, widzisz, widzi, widzimy, widzicie, widzą'),
  M('słyszeć','слышать','C','słyszę, słyszysz, słyszy, słyszymy, słyszycie, słyszą'),
  M('musieć','быть должным','C','muszę, musisz, musi, musimy, musicie, muszą'),
  M('płacić','платить','C','płacę, płacisz, płaci, płacimy, płacicie, płacą'),
  M('prosić','просить','C','proszę, prosisz, prosi, prosimy, prosicie, proszą'),
  M('kończyć','заканчивать','C','kończę, kończysz, kończy, kończymy, kończycie, kończą'),
  M('dzwonić','звонить','C','dzwonię, dzwonisz, dzwoni, dzwonimy, dzwonicie, dzwonią'),
  M('palić','курить','C','palę, palisz, pali, palimy, palicie, palą'),
  M('jeździć','ездить','C','jeżdżę, jeździsz, jeździ, jeździmy, jeździcie, jeżdżą'),
  M('wierzyć','верить','C','wierzę, wierzysz, wierzy, wierzymy, wierzycie, wierzą'),
  M('spać','спать','C','śpię, śpisz, śpi, śpimy, śpicie, śpią'),
  M('leżeć','лежать','C','leżę, leżysz, leży, leżymy, leżycie, leżą'),
  M('siedzieć','сидеть','C','siedzę, siedzisz, siedzi, siedzimy, siedzicie, siedzą'),

  M('pisać','писать','D','piszę, piszesz, pisze, piszemy, piszecie, piszą',1),
  M('móc','мочь','D','mogę, możesz, może, możemy, możecie, mogą',1),
  M('chcieć','хотеть','D','chcę, chcesz, chce, chcemy, chcecie, chcą',1),
  M('iść','идти','D','idę, idziesz, idzie, idziemy, idziecie, idą'),
  M('jechać','ехать','D','jadę, jedziesz, jedzie, jedziemy, jedziecie, jadą'),
  M('brać','брать','D','biorę, bierzesz, bierze, bierzemy, bierzecie, biorą'),
  M('pić','пить','D','piję, pijesz, pije, pijemy, pijecie, piją'),
  M('myć','мыть','D','myję, myjesz, myje, myjemy, myjecie, myją'),
  M('żyć','жить (существовать)','D','żyję, żyjesz, żyje, żyjemy, żyjecie, żyją'),
  M('dawać','давать','D','daję, dajesz, daje, dajemy, dajecie, dają'),
  M('wstawać','вставать','D','wstaję, wstajesz, wstaje, wstajemy, wstajecie, wstają'),
  M('sprzedawać','продавать','D','sprzedaję, sprzedajesz, sprzedaje, sprzedajemy, sprzedajecie, sprzedają'),

  M('być','быть','S','jestem, jesteś, jest, jesteśmy, jesteście, są',1),
  M('mieć','иметь','S','mam, masz, ma, mamy, macie, mają',1),
  M('jeść','есть, кушать','S','jem, jesz, je, jemy, jecie, jedzą',1),
  M('wiedzieć','знать (факт)','S','wiem, wiesz, wie, wiemy, wiecie, wiedzą',1),
  M('rozumieć','понимать','S','rozumiem, rozumiesz, rozumie, rozumiemy, rozumiecie, rozumieją',1),
  M('umieć','уметь','S','umiem, umiesz, umie, umiemy, umiecie, umieją'),
];
const V = Object.fromEntries(VERBS.map(v=>[v.inf,v]));

const SETS = [
 {id:'7A',t:'7 · A',items:[
  ['Dwa samoloty ___ .','lądować','lądują'],['Marek ___ samochód.','parkować','parkuje'],
  ['Dwa samochody ___ .','parkować','parkują'],['Co (ty) ___ ?','studiować','studiujesz'],
  ['Czym ona ___ ?','interesować się','interesuje się'],['Gdzie (wy) ___ ?','pracować','pracujecie'],
  ['(my) ___ w Bytomiu.','pracować','pracujemy'],['Codziennie (my) ___ w internecie.','surfować','surfujemy'],
  ['Maria rzadko ___ .','mailować','mailuje'],['(ja) ___ historią.','interesować się','interesuję się']]},
 {id:'7B',t:'7 · B',items:[
  ['(ja) ___ interesującą książkę.','czytać','czytam'],['Jak często (ty) ___ w restauracji?','jeść','jesz'],
  ['On ___ .','pływać','pływa'],['(my) ___ muzyki.','słuchać','słuchamy'],
  ['One pięknie ___ .','śpiewać','śpiewają'],['Czy (wy) ___ ?','biegać','biegacie'],
  ['Oni ___ w tenisa.','grać','grają'],['Czy (ty) ___ na gitarze?','grać','grasz'],
  ['Czy (wy) ___ w piłkę nożną?','grać','gracie'],['Jak często (ty) ___ telewizję?','oglądać','oglądasz']]},
 {id:'7C',t:'7 · C',items:[
  ['Czy (ty) ___ chodzić do kina?','lubić','lubisz'],['(ja) ___ słabo po polsku.','mówić','mówię'],
  ['Czy (wy) ___ po rosyjsku?','mówić','mówicie'],['Oni ___ pływać.','lubić','lubią'],
  ['Jak często (wy) ___ do kina?','chodzić','chodzicie'],['Dlaczego (ty) ___ języka polskiego?','uczyć się','uczysz się'],
  ['Co oni ___ codziennie?','robić','robią'],['Co (ty) ___ w weekend?','robić','robisz'],
  ['Czy one dobrze ___ ?','tańczyć','tańczą'],['Oni ___ chodzić do kina.','lubić','lubią']]},
 {id:'7D',t:'7 · D',items:[
  ['Dziennikarz ___ artykuł.','pisać','pisze'],['Czy (ty) często ___ e-maile?','pisać','piszesz'],
  ['Czy (ja) ___ prosić o uwagę?','móc','mogę'],['Czy ___ pan mówić wolniej?','móc','może'],
  ['Co (ty) ___ robić dzisiaj wieczorem?','chcieć','chcesz'],['Marta ___ pracować w Polsce.','chcieć','chce'],
  ['Anna i Dorota są dziennikarkami i ___ do „Gazety Wyborczej”.','pisać','piszą'],['One ___ mieszkać w Polsce.','chcieć','chcą'],
  ['Czy (wy) ___ powtórzyć, jaki macie numer telefonu?','móc','możecie'],['W poniedziałek (ja) ___ test z polskiego.','pisać','piszę']]},
 {id:'8A',t:'8 · A',items:[
  ['(ja) ___ artykuł.','pisać','piszę'],['One ___ regularnie na kurs francuskiego.','chodzić','chodzą'],
  ['Czy pan ___ pracować we Wrocławiu?','chcieć','chce'],['Czy (wy) ___ sport?','lubić','lubicie'],
  ['(ty) ___ problem?','mieć','masz'],['Czy pani ___ po niemiecku?','mówić','mówi'],
  ['Uczeń ___ do szkoły.','chodzić','chodzi'],['Oni świetnie ___ sambę.','tańczyć','tańczą'],
  ['Czy (ty) ___ w Krakowie?','studiować','studiujesz'],['Gdzie (ty) ___ ?','mieszkać','mieszkasz'],
  ['(ja) ___ języka polskiego.','uczyć się','uczę się'],['Czy (wy) ___ na kurs polskiego?','chodzić','chodzicie'],
  ['Oni świetnie ___ po polsku.','mówić','mówią'],['On ___ książkę.','pisać','pisze'],
  ['Anna ___ europeistykę.','studiować','studiuje']]},
 {id:'8B',t:'8 · B',items:[
  ['Oni ___ na dyskotece.','tańczyć','tańczą'],['(my) ___ duży dom.','mieć','mamy'],
  ['Czy Paweł ___ w Warszawie?','pracować','pracuje'],['Teraz (ja) nie ___ słuchać muzyki.','chcieć','chcę'],
  ['Czy (wy) ___ literaturą?','interesować się','interesujecie się'],['Czy pan ___ mówić trochę wolniej?','móc','może'],
  ['Oni ___ w pokoju.','być','są'],['Czy (wy) ___ po angielsku?','czytać','czytacie'],
  ['Czy (ty) ___ języka polskiego?','uczyć się','uczysz się'],['Wojtek i Ania ___ zadanie domowe.','robić','robią'],
  ['Czy (ty) ___ dobrze język polski?','znać','znasz'],['(oni) ___ , że to jest bez sensu.','wiedzieć','wiedzą'],
  ['(ja) ___ , ale nie ___ .','przepraszać / rozumieć','przepraszam / rozumiem'],['Czy (ty) ___ mówić wolniej?','móc','możesz'],
  ['(ja) ___ studiować ekonomię.','chcieć','chcę']]},
 {id:'N',t:'Новые глаголы',items:[
  ['(ja) ___ kawę w kawiarni.','pić','piję'],['Dokąd (ty) ___ ?','iść','idziesz'],
  ['Oni ___ do pracy autobusem.','jeździć','jeżdżą'],['(my) ___ obiad w domu.','gotować','gotujemy'],
  ['Czy (wy) ___ na mnie?','czekać','czekacie'],['Ona ___ mieszkania w Warszawie.','szukać','szuka'],
  ['(ja) ___ pracować w sobotę.','musieć','muszę'],['Czy (ty) ___ ten dom?','widzieć','widzisz'],
  ['Co (wy) ___ o tym?','myśleć','myślicie'],['(ja) ___ do mamy w niedzielę.','dzwonić','dzwonię'],
  ['Oni ___ chleb w sklepie.','kupować','kupują'],['Ile (my) ___ za bilet?','płacić','płacimy'],
  ['Dziecko ___ do dziesiątej.','spać','śpi'],['(ja) ___ o pomoc.','prosić','proszę'],
  ['Czy (ty) ___ grać na gitarze?','umieć','umiesz'],['One ___ do domu o piątej.','wracać','wracają'],
  ['(my) ___ pociągiem do Krakowa.','jechać','jedziemy'],['Czy pan ___ papierosy?','palić','pali'],
  ['(ja) ___ za pomoc.','dziękować','dziękuję'],['(ja) ___ taksówkę.','brać','biorę'],
  ['O której (wy) ___ ?','wstawać','wstajecie'],['(ja) nie ___ , gdzie on mieszka.','wiedzieć','wiem']]},
];

/* ---------- утилиты ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm = s => String(s).toLowerCase().replace(/[„”"«».,!?;:]/g,' ').replace(/\s+/g,' ').trim();
const DM = {ą:'a',ć:'c',ę:'e',ł:'l',ń:'n',ó:'o',ś:'s',ź:'z',ż:'z'};
const strip = s => s.replace(/[ąćęłńóśźż]/g,c=>DM[c]);
const rnd = a => a[Math.floor(Math.random()*a.length)];
const shuffle = a => {a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const syncStatus = $('#syncState');
const invoke = window.__TAURI__.core.invoke;
const desktopLifecycle = await invoke('uses_desktop_window_lifecycle');
let folderConnected = false, folderSettingsReady = false;
async function updateFolder() {
  const info = await invoke('progress_folder_info');
  if (!info) return;
  folderConnected = Boolean(info.path);
  $('#progressFolder').hidden = false;
  $('#folderRefresh').hidden = !info.document || !folderConnected;
  if (info.document) {
    $('#folderHeading').textContent = 'Общий файл прогресса';
    $('#folderChoose').textContent = 'Подключить файл';
    $('#folderHint').textContent = 'Выберите файл из облака, а не скачанную копию. Сохраняйте прогресс на одном устройстве за раз.';
  }
  $('#folderPath').textContent = info.path || 'На этом устройстве';
  $('#folderLocal').hidden = !folderConnected;
  $('#folderRestoreHint').hidden = !folderConnected;
  $('#folderStatus').textContent = info.warning || '';
  $('#backupRestore').disabled = folderConnected || backup.busy();
  $('#backupUndo').disabled = folderConnected || backup.busy();
  if (info.warning) {
    syncStatus.hidden = false;
    syncStatus.replaceChildren('Проверьте общий прогресс. ', Object.assign(document.createElement('a'), {
      href:'#settings', textContent:'Настройки'
    }));
  }
}
const store = await window.nativeProgress(invoke, (state) => {
  syncStatus.hidden = state !== 'failed';
  syncStatus.replaceChildren();
  if (state === 'saved' && folderSettingsReady) queueMicrotask(() => {
    // The initial notification fires before the settings controls are bound.
    if (folderSettingsReady) void updateFolder().catch(() => {});
  });
  if (state === 'failed') {
    syncStatus.append('Не удалось сохранить прогресс. ');
    const retry = Object.assign(document.createElement('button'), {type:'button', className:'chip', textContent:'Повторить'});
    retry.onclick = () => store.retry();
    syncStatus.append(retry);
  }
});
const backupDialog = $('#backupConfirm');
const backup = window.progressBackup({
  invoke, flush: () => store.flush(),
  confirm: (message, action) => new Promise(resolve => {
    $('#backupConfirmMessage').textContent = message;
    backupDialog.querySelector('[value=confirm]').textContent = action;
    backupDialog.returnValue = 'cancel';
    backupDialog.addEventListener('close', () => resolve(backupDialog.returnValue === 'confirm'), {once:true});
    backupDialog.showModal();
  }),
  restart: () => location.reload(),
  notify: message => { $('#backupStatus').textContent = message; },
  controls: busy => {
    // Keep an exercise from writing stale state during restore, without
    // disabling the separate modal or hiding the operation's status text.
    document.querySelectorAll('.view:not(#v-settings)').forEach(view => { view.inert = busy; });
    for (const id of ['backupExport','folderChoose','folderLocal','folderRefresh']) $('#'+id).disabled = busy;
    for (const id of ['backupRestore','backupUndo']) $('#'+id).disabled = busy || folderConnected;
    $('#v-settings').setAttribute('aria-busy',String(busy));
  },
});
$('#backupExport').onclick = () => backup.export();
$('#backupRestore').onclick = () => backup.restore();
$('#backupUndo').onclick = () => backup.undo();
void invoke('has_restore_undo').then(show => { $('#backupUndo').hidden = !show; }).catch(() => {});
{
  const folderNotify = msg => { $('#folderStatus').textContent = msg; };
  $('#folderChoose').onclick = () => backup.chooseFolder(folderNotify);
  $('#folderRefresh').onclick = () => backup.refreshDocument(folderNotify);
  $('#folderLocal').onclick = () => backup.useLocal(folderNotify);
  folderSettingsReady = true;
  await updateFolder().catch(() => folderNotify('Не удалось прочитать настройки папки.'));
}
await window.nativeProgress.bindLifecycle(store, {
  desktop: desktopLifecycle,
  canClose: () => !backup.busy(),
  getWindow: () => window.__TAURI__.window.getCurrentWindow(),
  page: document,
});

/* ---------- ошибки ---------- */
let MIST = store.get('plc-mist',{});
let DONE = store.get('plc-done',{forms:{},sent:{},words:{}});
if(!DONE.forms)DONE={forms:{},sent:{},words:{}};
if(!DONE.words)DONE.words={};
function saveDone(){store.set('plc-done',DONE);syncDone()}
function addMist(inf,p){const k=inf+'|'+p;delete DONE.forms[k];saveDone();MIST[k]=(MIST[k]||0)+1;store.set('plc-mist',MIST);updErr();syncMist()}
function okMist(inf,p){const k=inf+'|'+p;if(!MIST[k]&&!DONE.forms[k]){DONE.forms[k]=1;saveDone()}if(MIST[k]){MIST[k]--;if(MIST[k]<=0){delete MIST[k];DONE.forms[k]=1;saveDone()}store.set('plc-mist',MIST);updErr();syncMist()}}
// Ошибки в «Винительном»: ключ тема|слово|падеж (b или m)
let MISTB = store.get('plc-bmist',{});
const bKey = cur => cur.th+'|'+cur.w.m+'|'+cur.cs;
function addMistB(cur){const k=bKey(cur);delete DONE.words[k];saveDone();MISTB[k]=(MISTB[k]||0)+1;store.set('plc-bmist',MISTB);updErr();syncMist()}
function okMistB(cur){const k=bKey(cur);if(!MISTB[k]&&!DONE.words[k]){DONE.words[k]=1;saveDone()}if(MISTB[k]){MISTB[k]--;if(MISTB[k]<=0){delete MISTB[k];DONE.words[k]=1;saveDone()}store.set('plc-bmist',MISTB);updErr();syncMist()}}
function updErr(){const n=Object.keys(MIST).length+Object.keys(MISTB).length;$('#errCount').textContent=n?'· '+n:''}

/* ---------- проверка ---------- */
// sieFirst: пропуск не в начале предложения, поэтому się можно поставить и перед глаголом
function judge(user, verb, p, sieFirst){
  const u=norm(user), c=norm(verb.f[p]);
  if(!u) return {r:'empty'};
  if(u===c) return {r:'ok'};
  if(strip(u)===strip(c)) return {r:'diac'};
  if(sieFirst && sie(verb.inf)){
    const alt='się '+verb.f[p].replace(/ się$/,''), a=norm(alt);
    if(u===a) return {r:'ok',form:alt};
    if(strip(u)===strip(a)) return {r:'diac',form:alt};
  }
  if(sie(verb.inf) && u+' się'===c) return {r:'sie'};
  let idx=verb.f.findIndex(f=>norm(f)===u);
  if(idx<0) idx=verb.f.findIndex(f=>strip(norm(f))===strip(u));
  if(idx>=0 && idx!==p) return {r:'person',idx};
  return {r:'bad'};
}
function conjTable(verb,p,yours){
  return '<table class="conj">'+verb.f.map((f,i)=>`<tr class="${i===p?'target':''}${i===yours&&i!==p?' yours':''}"><td>${P[i]}</td><td>${esc(f)}</td></tr>`).join('')+'</table>';
}
function hintHTML(verb,p){
  const g=G[verb.g];
  return `<div class="fb hint"><b>Лицо:</b> ${P[p]}${p===2?' (pan/pani → как on/ona)':''}<br><b>Группа ${esc(g.name)}</b> — для «${P[p]}» окончание <span class="end">${g.ends[p]}</span><br><span class="muted">${g.rule}</span></div>`;
}
function fbHTML(res,verb,p,user){
  const right=`<b class="ink">${esc(res.form||verb.f[p])}</b>`;
  const tbl=conjTable(verb,p,res.idx);
  const grp=`<div class="muted" style="margin-top:6px">${esc(G[verb.g].name)}: ${G[verb.g].ends.join(', ')}</div>`;
  switch(res.r){
    case 'ok': return `<div class="fb ok">✓ Dobrze! ${right}</div>`;
    case 'diac': return `<div class="fb diac">Почти: проверь польские буквы. Правильно: ${right}${tbl}</div>`;
    case 'sie': return `<div class="fb diac">Не забудь <b>się</b>: ${right}</div>`;
    case 'person': return `<div class="fb bad">«${esc(user)}» — это форма для <b>${P[res.idx]}</b>. Нужна форма для <b>${P[p]}</b>: ${right}${tbl}${grp}</div>`;
    case 'show': return `<div class="fb hint">Ответ: ${right}${tbl}${grp}</div>`;
    default: return `<div class="fb bad">Неверно. Правильно: ${right}${tbl}${grp}</div>`;
  }
}
const cls = r => r==='ok'?'ok':(r==='diac'||r==='sie')?'diac':'bad';

/* ---------- польская клавиатура ---------- */
let lastInput=null;
$('#kbd').innerHTML='ąćęłńóśźż'.split('').map(c=>`<button type="button" data-c="${c}">${c}</button>`).join('');
// Поля, куда кнопки вставляют польские буквы: ответы и текст в «Словах»
const TYPE_SEL='input.ans,textarea.txt';
document.addEventListener('focusin',e=>{if(e.target.matches(TYPE_SEL))lastInput=e.target});
$('#kbd').addEventListener('pointerdown',e=>{
  const b=e.target.closest('button');if(!b)return;e.preventDefault();
  const el=lastInput&&document.body.contains(lastInput)&&!lastInput.closest('.view.hidden')?lastInput:document.querySelector('.view:not(.hidden) :is(input.ans,textarea.txt):not([readonly])');
  if(!el||el.readOnly)return;
  const s=el.selectionStart??el.value.length,en=el.selectionEnd??el.value.length;
  el.value=el.value.slice(0,s)+b.dataset.c+el.value.slice(en);
  el.focus();el.setSelectionRange(s+1,s+1);
  // Сообщаем об изменении, чтобы счётчик слов обновился
  el.dispatchEvent(new Event('input',{bubbles:true}));
});

/* ---------- ПРЕДЛОЖЕНИЯ ---------- */
const S={set:null,queue:[],i:0,ok:0,done:0,checked:false};
const ALLS=SETS.flatMap(s=>s.items.map((it,k)=>({it,lab:s.t+' · '+(k+1),key:s.id+'|'+k})));
const setItems=id=>id==='MIX'?ALLS:ALLS.filter(x=>x.key.startsWith(id+'|'));
const solvedOf=id=>setItems(id).filter(x=>DONE.sent[x.key]).length;
function setChips(){
  const lab=(id,t)=>{const n=setItems(id).length,d=solvedOf(id);return `${esc(t)} <small style="opacity:.75">${d===n?'✓':d+'/'+n}</small>`};
  $('#setChips').innerHTML=[...SETS.map(s=>`<button class="chip ${S.set===s.id?'on':''}" data-s="${s.id}">${lab(s.id,s.t)}</button>`),
    `<button class="chip ${S.set==='MIX'?'on':''}" data-s="MIX">${lab('MIX','Все наборы')}</button>`].join('');
}
$('#setChips').onclick=e=>{const b=e.target.closest('.chip');if(b)startSet(b.dataset.s)};
function setName(id){return id==='MIX'?'Все наборы':(SETS.find(x=>x.id===id)||{}).t}
function startSet(id){
  let items=setItems(id).filter(x=>!DONE.sent[x.key]);
  if(id==='MIX')items=shuffle(items);
  Object.assign(S,{set:id,queue:items,i:0,ok:0,done:0,wrong:[]});
  store.set('plc-set',id);setChips();
  if(!items.length){showSetDone(id);return}
  $('#sDone').classList.add('hidden');$('#sCard').classList.remove('hidden');
  renderS();
}
function twoClick(btn,label,action){
  btn.onclick=()=>{
    if(!btn.dataset.sure){btn.dataset.sure='1';btn.textContent='Точно? Нажми ещё раз';setTimeout(()=>{delete btn.dataset.sure;btn.textContent=label},4000);return}
    delete btn.dataset.sure;btn.textContent=label;action();
  };
}
function showSetDone(id){
  const n=setItems(id).length;
  $('#sCard').classList.add('hidden');$('#sDone').classList.remove('hidden');
  $('#sDone').innerHTML=`<h2>✓ ${esc(setName(id))}: решено ${n} из ${n}</h2><div class="progress"><i style="width:100%"></i></div>
    <p class="muted">Этот набор больше не предлагается. Выбери другой набор или сбрось прогресс, чтобы пройти его заново.</p>
    <div class="actions"><button class="btn ghost" id="sReset">Сбросить прогресс набора</button></div>`;
  twoClick($('#sReset'),'Сбросить прогресс набора',()=>{setItems(id).forEach(x=>delete DONE.sent[x.key]);saveDone();startSet(id)});
}
function updSetProgress(){
  const n=setItems(S.set).length,d=solvedOf(S.set);
  $('#sPos').textContent=`${S.queue[S.i].lab} · решено ${d} из ${n}`;
  $('#sBar').style.width=(d/n*100)+'%';
}
function curS(){
  const [t,vs,as]=S.queue[S.i].it;
  const verbs=vs.split(' / ').map(x=>V[x]), ans=as.split(' / ');
  const ps=ans.map((a,k)=>verbs[k].f.indexOf(a));
  return {t,vs,verbs,ans,ps};
}
function renderS(){
  const c=curS();S.checked=false;S.solved=false;$('#sSkip').classList.add('hidden');
  let k=0;
  const html=esc(c.t).split('___').map((part,i,arr)=>part+(i<arr.length-1?`<input class="ans" data-k="${k++}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">`:'')).join('');
  $('#sText').innerHTML=html+` <span class="verb-tag">${esc(c.vs)}</span>`;
  updSetProgress();
  $('#sScore').innerHTML=`верно: <b>${S.ok}</b> / ${S.done}`;
  $('#sFb').innerHTML='';$('#sMain').textContent='Проверить';
  $('#sHint').classList.remove('hidden');$('#sShow').classList.remove('hidden');
  const first=$('#sText input');if(first&&matchMedia('(hover:hover)').matches)first.focus();
  $('#sText').querySelectorAll('input').forEach(inp=>inp.addEventListener('keydown',e=>{
    if(e.key!=='Enter')return;e.preventDefault();
    const ins=[...$('#sText').querySelectorAll('input')];const ix=ins.indexOf(inp);
    const nx=ins.slice(ix+1).find(i=>!i.readOnly&&!i.value);if(!S.solved&&nx){nx.focus();return}
    sMain();
  }));
}
function checkS(show){
  const c=curS(),ins=[...$('#sText').querySelectorAll('input')];
  const first=!S.checked;let allOk=true,firstOk=!show,fb='';
  const parts=c.t.split('___');
  ins.forEach((inp,k)=>{
    const v=c.verbs[k],p=c.ps[k];
    if(inp.readOnly){if(inp.classList.contains('ok'))fb+=`<div class="fb ok">✓ <b>${esc(v.f[p])}</b></div>`;return}
    // Текст перед пропуском без подсказки в скобках: пусто или конец предложения - пропуск в начале
    const before=parts.slice(0,k+1).join('x').replace(/\([^)]*\)/g,'').trim();
    const sieFirst=before!==''&&!/[.!?]$/.test(before);
    let res=show?{r:'show'}:judge(inp.value,v,p,sieFirst);
    if(res.r==='empty')res={r:'bad'};
    if(show)inp.value=v.f[p];
    const good=res.r==='ok';
    inp.classList.remove('ok','bad','diac');inp.classList.add(show?'diac':cls(res.r));
    if(good||show)inp.readOnly=true;else allOk=false;
    if(!good)firstOk=false;
    if(first){if(good)okMist(v.inf,p);else addMist(v.inf,p);logResult('zdania',v.inf,p,inp.value,res.r)}
    fb+=(!first&&good)?`<div class="fb ok">✓ Теперь верно: <b>${esc(res.form||v.f[p])}</b></div>`:fbHTML(res,v,p,inp.value);
  });
  if(first){S.checked=true;S.done++;const sk=S.queue[S.i].key;if(firstOk){S.ok++;DONE.sent[sk]=1}else{S.wrong.push(S.queue[S.i]);delete DONE.sent[sk]}saveDone();setChips();updSetProgress()}
  S.solved=allOk;
  $('#sFb').innerHTML=fb;
  $('#sHint').classList.add('hidden');$('#sShow').classList.add('hidden');
  const last=S.i>=S.queue.length-1;
  $('#sMain').textContent=S.solved?(last?'Итог':'Дальше →'):'Проверить ещё раз';
  $('#sSkip').textContent=last?'Итог':'Дальше →';
  $('#sSkip').classList.toggle('hidden',S.solved);
  $('#sScore').innerHTML=`верно: <b>${S.ok}</b> / ${S.done}`;
  if(!S.solved){const i=ins.find(x=>!x.readOnly);i.focus();i.select()}
}
function nextS(){if(S.i<S.queue.length-1){S.i++;renderS()}else doneS()}
function sMain(){
  if(S.solved){nextS();return}
  const ins=[...$('#sText').querySelectorAll('input')].filter(i=>!i.readOnly);
  if(ins.every(i=>!i.value.trim())){ins[0].focus();return}
  checkS(false);
}
function doneS(){
  const left=setItems(S.set).filter(x=>!DONE.sent[x.key]).length;
  if(!left){showSetDone(S.set);return}
  $('#sCard').classList.add('hidden');$('#sDone').classList.remove('hidden');
  const n=setItems(S.set).length,d=n-left;
  $('#sDone').innerHTML=`<h2>Круг пройден: верно ${S.ok} из ${S.queue.length}</h2><div class="progress"><i style="width:${d/n*100}%"></i></div>
    <p class="muted">${esc(setName(S.set))}: решено ${d} из ${n}. Осталось ${left} — это задания с ошибками.</p>`+
   (S.wrong.length?`<ul class="list">${S.wrong.map(w=>{const [t,,a]=w.it;let k=0;const as=a.split(' / ');return `<li>${esc(t).split('___').map((x,i,arr)=>x+(i<arr.length-1?`<b>${esc(as[k++])}</b>`:'')).join('')}</li>`}).join('')}</ul>`:'')+
   `<div class="actions"><button class="btn primary" id="sAgain">Продолжить (${left})</button></div>`;
  $('#sAgain').onclick=()=>startSet(S.set);
}
$('#sMain').onclick=sMain;
$('#sHint').onclick=()=>{const c=curS();$('#sFb').innerHTML=c.verbs.map((v,k)=>hintHTML(v,c.ps[k])).join('')};
$('#sShow').onclick=()=>checkS(true);
$('#sSkip').onclick=nextS;

/* ---------- ФОРМЫ (drill) ---------- */
const D={groups:store.get('plc-groups',['A','B','C','D','S']),mode:store.get('plc-mode','type'),ok:0,n:0,streak:0,cur:null,checked:false,source:'all'};
function grpChips(){
  const doneG=k=>VERBS.filter(v=>v.g===k&&(D.source==='all'||v.src)).every(v=>v.f.every((_,p)=>DONE.forms[v.inf+'|'+p]&&!MIST[v.inf+'|'+p]));
  $('#grpChips').innerHTML=Object.entries(G).map(([k,g])=>`<button class="chip ${D.groups.includes(k)?'on':''}" data-g="${k}">${esc(g.name.split(' (')[0])}${doneG(k)?' ✓':''}</button>`).join('')+
    `<button class="chip ${D.source==='src'?'on':''}" data-src="1">только из урока</button>`;
}
$('#grpChips').onclick=e=>{
  const b=e.target.closest('.chip');if(!b)return;
  if(b.dataset.src){D.source=D.source==='src'?'all':'src'}
  else{const g=b.dataset.g;if(D.groups.includes(g)){if(D.groups.length>1)D.groups=D.groups.filter(x=>x!==g)}else D.groups.push(g);store.set('plc-groups',D.groups)}
  grpChips();nextD();
};
$('#modeChips').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;D.mode=b.dataset.m;store.set('plc-mode',D.mode);
  document.querySelectorAll('#modeChips .chip').forEach(c=>c.classList.toggle('on',c===b));renderD()};
function drillForms(){
  const out=[];VERBS.filter(v=>D.groups.includes(v.g)&&(D.source==='all'||v.src))
    .forEach(v=>{for(let p=0;p<6;p++)out.push({v,p,k:v.inf+'|'+p})});
  const wrong=out.filter(f=>MIST[f.k]),fresh=out.filter(f=>!MIST[f.k]&&!DONE.forms[f.k]);
  return {all:out,wrong,fresh,learned:out.length-wrong.length-fresh.length};
}
function pickD(){
  const F=drillForms();
  let pool;
  if(F.wrong.length&&(Math.random()<0.4||!F.fresh.length))pool=F.wrong;
  else if(F.fresh.length)pool=F.fresh;
  else return null;
  const cur=D.cur?D.cur.v.inf+'|'+D.cur.p:'';
  let f,tries=0;do{f=rnd(pool);tries++}while(pool.length>1&&f.k===cur&&tries<10);
  return {v:f.v,p:f.p,pron:rnd(PV[f.p])};
}
function progLine(){
  const F=drillForms(),n=F.all.length;
  return `<div class="progress" style="margin:8px 0 4px"><i style="width:${n?F.learned/n*100:0}%"></i></div>
    <div class="score">выучено <b>${F.learned}</b> из ${n} · осталось ${F.fresh.length+F.wrong.length}${F.wrong.length?` (с ошибками ${F.wrong.length})`:''}</div>`;
}
function nextD(){D.cur=pickD();renderD()}
function resetGroups(){drillForms().all.forEach(f=>delete DONE.forms[f.k]);saveDone();grpChips();nextD()}
twoClick($('#resetDone'),'Сбросить прогресс выбранных групп',resetGroups);
function renderD(){
  if(!D.cur){
    const n=drillForms().all.length;
    $('#dCard').innerHTML=`<h2>✓ Выучено ${n} из ${n}</h2><div class="progress"><i style="width:100%"></i></div>
      <p class="muted">Все формы выбранных групп выучены, больше они не предлагаются. Выбери другие группы или сбрось прогресс кнопкой выше.</p>`;
    return;
  }
  renderDrill($('#dCard'),D,()=>{grpChips();nextD()});
}
function renderDrill(box,st,onNext){
  const {v,p,pron}=st.cur;st.checked=false;st.solved=false;
  const head=`<div class="row" style="justify-content:space-between"><span class="score">${st===E?'Работа над ошибками':'Формы'}</span><span class="score">верно <b>${st.ok}</b> / ${st.n} · серия <b>${st.streak}</b></span></div>${st===D?progLine():''}
   <div class="prompt"><span class="pron">${pron}</span> · ${esc(v.inf)}</div><div class="sub">${esc(v.ru)}${pron==='pan'||pron==='pani'?' · вежливое «Вы» → как on/ona':''}</div>`;
  if(st.mode==='choice'){
    const uniq=[...new Set(v.f)];const others=shuffle(uniq.filter(f=>f!==v.f[p])).slice(0,3);
    const opts=shuffle([v.f[p],...others]);
    box.innerHTML=head+`<div class="choices">${opts.map(o=>`<button data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="fb-slot"></div>
      <div class="actions"><button class="btn primary nx hidden">Дальше →</button><button class="btn ghost hn">Подсказка</button></div>`;
    box.querySelector('.choices').onclick=e=>{
      const b=e.target.closest('button');if(!b||st.checked)return;
      const res=judge(b.dataset.o,v,p);finish(res,b.dataset.o);
      box.querySelectorAll('.choices button').forEach(x=>{if(x.dataset.o===v.f[p])x.classList.add('ok');else if(x===b)x.classList.add('bad')});
    };
  }else{
    box.innerHTML=head+`<input class="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${pron} …"><div class="fb-slot"></div>
      <div class="actions"><button class="btn primary ck">Проверить</button><button class="btn primary nx hidden">Дальше →</button><button class="btn ghost hn">Подсказка</button><button class="btn ghost sw">Ответ</button></div>`;
    const inp=box.querySelector('input');
    if(matchMedia('(hover:hover)').matches)inp.focus();
    const go=()=>{
      if(st.solved){onNext();focusAfter(box);return}
      if(!inp.value.trim()){inp.focus();return}
      const res=judge(inp.value,v,p);inp.classList.remove('ok','bad','diac');inp.classList.add(cls(res.r));
      if(st.checked){retry(res,inp.value);return}
      finish(res,inp.value)};
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go()}});
    box.querySelector('.ck').onclick=go;
    box.querySelector('.sw').onclick=()=>{if(st.checked)return;inp.value=v.f[p];inp.classList.add('diac');finish({r:'show'},'')};
  }
  box.querySelector('.hn').onclick=()=>{if(!st.checked)box.querySelector('.fb-slot').innerHTML=hintHTML(v,p)};
  box.querySelector('.nx').onclick=()=>{onNext();focusAfter(box)};
  function setSolved(){
    st.solved=true;const i=box.querySelector('input');if(i)i.readOnly=true;
    box.querySelectorAll('.ck,.sw,.hn').forEach(x=>x.classList.add('hidden'));
    const nx=box.querySelector('.nx');nx.classList.remove('hidden','ghost');nx.classList.add('primary');
  }
  function finish(res,user){
    st.checked=true;st.n++;
    if(res.r==='ok'){st.ok++;st.streak++;okMist(v.inf,p)}else{st.streak=0;addMist(v.inf,p)}
    logResult(st===E?'bledy':(st.mode==='choice'?'formy-wybor':'formy'),v.inf,p,user,res.r);
    box.querySelector('.fb-slot').innerHTML=fbHTML(res,v,p,user);
    box.querySelector('.score:last-child').innerHTML=`верно <b>${st.ok}</b> / ${st.n} · серия <b>${st.streak}</b>`;
    const i=box.querySelector('input');
    if(res.r==='ok'||res.r==='show'||!i){setSolved();return}
    // неверно: даём ввести ещё раз
    box.querySelectorAll('.sw,.hn').forEach(x=>x.classList.add('hidden'));
    box.querySelector('.ck').textContent='Проверить ещё раз';
    const nx=box.querySelector('.nx');nx.classList.remove('hidden','primary');nx.classList.add('ghost');
    i.focus();i.select();
  }
  function retry(res,user){
    if(res.r==='ok'){box.querySelector('.fb-slot').innerHTML=`<div class="fb ok">✓ Теперь верно: <b>${esc(v.f[p])}</b></div>`;setSolved();return}
    box.querySelector('.fb-slot').innerHTML=fbHTML(res,v,p,user);
    const i=box.querySelector('input');i.focus();i.select();
  }
}
function focusAfter(box){const i=box.querySelector('input.ans');if(i)i.focus()}

/* ---------- ТАБЛИЦА ---------- */
function tSel(){
  $('#tSel').innerHTML=Object.entries(G).map(([k,g])=>`<optgroup label="${esc(g.name)}">${VERBS.filter(v=>v.g===k).map(v=>`<option value="${esc(v.inf)}">${esc(v.inf)} — ${esc(v.ru)}</option>`).join('')}</optgroup>`).join('');
}
const T={first:true};
function renderT(inf){
  const v=V[inf];$('#tSel').value=inf;T.first=true;$('#tCheck').textContent='Проверить';
  $('#tBody').innerHTML=`<div class="grid6">${P.map((p,i)=>`<span class="p">${p}</span><input class="ans" data-i="${i}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next">`).join('')}</div><div id="tFb"></div>`;
  const ins=[...$('#tBody').querySelectorAll('input')];
  ins.forEach((inp,i)=>inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(T.first&&i<5)ins[i+1].focus();else checkT()}}));
  if(matchMedia('(hover:hover)').matches)ins[0].focus();
}
function checkT(){
  const v=V[$('#tSel').value];let ok=0;
  $('#tBody').querySelectorAll('.fix').forEach(x=>x.remove());
  $('#tBody').querySelectorAll('input').forEach(inp=>{
    const i=+inp.dataset.i,res=judge(inp.value,v,i);
    if(T.first)logResult('tabela',v.inf,i,inp.value,res.r==='empty'?'bad':res.r);
    inp.classList.remove('ok','bad','diac');inp.classList.add(cls(res.r==='empty'?'bad':res.r));
    if(res.r==='ok'){ok++;if(T.first)okMist(v.inf,i);inp.readOnly=true}
    else{if(T.first)addMist(v.inf,i);const d=document.createElement('div');d.className='fix';
      d.innerHTML=(res.r==='person'?`это форма для ${P[res.idx]} · `:'')+'правильно: <b>'+esc(v.f[i])+'</b>';inp.after(d)}
  });
  T.first=false;$('#tCheck').textContent=ok===6?'Проверить':'Проверить ещё раз';
  if(ok<6){const w=$('#tBody').querySelector('input:not([readonly])');w.focus();w.select()}
  $('#tFb').innerHTML=`<div class="fb ${ok===6?'ok':'hint'}">${ok===6?'✓ Wszystko dobrze!':'Верно '+ok+' из 6. Исправь красные поля и проверь ещё раз.'} <span class="muted">${esc(G[v.g].name)}</span></div>`;
}
$('#tSel').onchange=()=>renderT($('#tSel').value);
$('#tRand').onclick=$('#tNext').onclick=()=>renderT(rnd(VERBS).inf);
$('#tCheck').onclick=checkT;

/* ---------- BIERNIK: mianownik или biernik после глагола ---------- */
// Слово: 'mianownik|biernik|тип|перевод|свои фразы для biernik через ;'.
// Пустой biernik - не меняется. Тип - ключ ZK. Слова - из словаря учебника POLSKI krok po kroku 1.
const ZK = {
  f:{n:'Женский род',r:'-a → <b>-ę</b>, прилагательное -a → <b>-ą</b>'},
  fa:{n:'Женский род, склоняется как прилагательное',r:'-a → <b>-ą</b>'},
  fc:{n:'Женский род на согласный',r:'не меняется'},
  ma:{n:'Мужской род, одушевлённый (люди и животные, в том числе курица и рыбы: kurczak, łosoś)',r:'+<b>a</b>, прилагательное → <b>-ego</b>. Беглое -e- выпадает: pies → psa, ojciec → ojca'},
  mA:{n:'Мужской род на -a',r:'как женский: -a → <b>-ę</b>'},
  mv:{n:'Мужской род: овощи, фрукты, котлета',r:'часто +<b>a</b>, как у одушевлённых (ogórka, banana), и без изменения (ogórek, banan) — засчитываются обе формы'},
  mi:{n:'Мужской род, неодушевлённый',r:'не меняется'},
  n:{n:'Средний род',r:'не меняется'},
  pl:{n:'Множественное число',r:'не меняется'},
  pv:{n:'Множественное число с мужчинами',r:'→ <b>-ów</b>, как в dopełniacz'},
};
const BT = {
  zam:{t:'Заказ',lead:'Kelner: <i>Co dla państwa?</i>',B:['Proszę ___.'],M:['Dla mnie ___.'],w:[
    'kawa z mlekiem|kawę z mlekiem|f|кофе с молоком','herbata z cytryną|herbatę z cytryną|f|чай с лимоном',
    'pizza|pizzę|f|пицца','zupa pomidorowa|zupę pomidorową|f|томатный суп',
    'woda mineralna|wodę mineralną|f|минеральная вода','sałatka grecka|sałatkę grecką|f|греческий салат',
    'szarlotka|szarlotkę|f|шарлотка','kanapka z serem|kanapkę z serem|f|бутерброд с сыром',
    'gorąca czekolada|gorącą czekoladę|f|горячий шоколад','jajecznica na boczku|jajecznicę na boczku|f|яичница с беконом',
    'lemoniada|lemoniadę|f|лимонад','zapiekanka|zapiekankę|f|запеканка (багет с начинкой)',
    'kurczak z frytkami|kurczaka z frytkami|ma|курица с картошкой фри','pstrąg z grilla|pstrąga z grilla|ma|форель на гриле',
    'łosoś z ryżem|łososia z ryżem|ma|лосось с рисом','schabowy z ziemniakami|schabowego z ziemniakami|ma|отбивная с картофелем',
    'indyk z warzywami|indyka z warzywami|ma|индейка с овощами',
    'sok pomarańczowy||mi|апельсиновый сок','sernik||mi|творожный торт (чизкейк)',
    'rosół z makaronem||mi|бульон с лапшой','barszcz czerwony||mi|красный борщ',
    'makaron z kurczakiem||mi|паста с курицей','bigos||mi|бигос','żurek||mi|журек',
    'kompot||mi|компот','deser||mi|десерт','koktajl||mi|коктейль',
    'piwo||n|пиво','czerwone wino||n|красное вино','ciasto czekoladowe||n|шоколадный пирог','spaghetti||n|спагетти',
    'frytki||pl|картошка фри','pierogi ruskie||pl|вареники с картошкой и творогом',
    'naleśniki z serem||pl|блинчики с творогом','lody waniliowe||pl|ванильное мороженое']},
  jedz:{t:'Продукты',B:['Kupuję ___.','Lubię ___.','Mam ___.'],M:['To jest ___.','Gdzie jest ___?','Tu jest ___.'],w:[
    'bułka|bułkę|f|булочка','cytryna|cytrynę|f|лимон','sałata|sałatę|f|салат (листья)','szynka|szynkę|f|ветчина',
    'herbata|herbatę|f|чай','kawa|kawę|f|кофе','kasza|kaszę|f|крупа, каша','kiełbasa|kiełbasę|f|колбаса',
    'margaryna|margarynę|f|маргарин','ryba|rybę|f|рыба','wędlina|wędlinę|f|мясная нарезка','śmietana|śmietanę|f|сметана',
    'brzoskwinia|brzoskwinię|f|персик','cebula|cebulę|f|лук','śliwka|śliwkę|f|слива','fasola|fasolę|f|фасоль',
    'gruszka|gruszkę|f|груша','kapusta|kapustę|f|капуста','kukurydza|kukurydzę|f|кукуруза','malina|malinę|f|малина',
    'marchewka|marchewkę|f|морковка','papryka|paprykę|f|перец (овощ)','pomarańcza|pomarańczę|f|апельсин',
    'pietruszka|pietruszkę|f|петрушка','rzodkiewka|rzodkiewkę|f|редиска','truskawka|truskawkę|f|клубника',
    'wiśnia|wiśnię|f|вишня','czekolada|czekoladę|f|шоколад','sól||fc|соль',
    'chleb||mi|хлеб','cukier||mi|сахар','sok||mi|сок','biały ser||mi|творог','żółty ser||mi|сыр',
    'dżem||mi|джем','jogurt||mi|йогурт','makaron||mi|макароны','miód||mi|мёд','pieprz||mi|чёрный перец',
    'ryż||mi|рис','czosnek||mi|чеснок','groszek||mi|зелёный горошек','szpinak||mi|шпинат','tort||mi|торт',
    'ogórek|ogórka|mv|огурец','ziemniak|ziemniaka|mv|картофелина','pomidor|pomidora|mv|помидор',
    'grzyb|grzyba|mv|гриб','kalafior|kalafiora|mv|цветная капуста','banan||mv|банан','ananas||mv|ананас',
    'arbuz||mv|арбуз','kotlet||mv|котлета',
    'kurczak|kurczaka|ma|курица','łosoś|łososia|ma|лосось','dorsz|dorsza|ma|треска','pstrąg|pstrąga|ma|форель',
    'indyk|indyka|ma|индейка',
    'jabłko||n|яблоко','jajko||n|яйцо','masło||n|сливочное масло','mleko||n|молоко','mięso||n|мясо',
    'ciasto||n|пирог','ciastko||n|пирожное','wino||n|вино',
    'lody||pl|мороженое','słodycze||pl|сладости']},
  ludzie:{t:'Люди и животные',B:['Mam ___.','Kocham ___.','Widzę ___.'],M:['To jest ___.','Gdzie jest ___?'],w:[
    'brat|brata|ma|брат','syn|syna|ma|сын','ojciec|ojca|ma|отец','dziadek|dziadka|ma|дедушка','wujek|wujka|ma|дядя',
    'kuzyn|kuzyna|ma|двоюродный брат','mąż|męża|ma|муж','chłopak|chłopaka|ma|парень','bratanek|bratanka|ma|племянник',
    'teść|teścia|ma|тесть','znajomy|znajomego|ma|знакомый','przewodnik|przewodnika|ma|гид|Widzę ___.;Znam ___.;Czekam na ___.',
    'listonosz|listonosza|ma|почтальон|Widzę ___.;Znam ___.;Czekam na ___.',
    'fryzjer|fryzjera|ma|парикмахер|Mam ___.;Znam ___.','pies|psa|ma|собака','kot|kota|ma|кот','koń|konia|ma|лошадь',
    'smok|smoka|ma|дракон|Widzę ___.;Znam ___.','król|króla|ma|король|Widzę ___.;Znam ___.',
    'tata|tatę|mA|папа','turysta|turystę|mA|турист|Widzę ___.;Znam ___.',
    'mama|mamę|f|мама','córka|córkę|f|дочка','siostra|siostrę|f|сестра','babcia|babcię|f|бабушка','ciocia|ciocię|f|тётя',
    'żona|żonę|f|жена','dziewczyna|dziewczynę|f|девушка','kuzynka|kuzynkę|f|двоюродная сестра',
    'siostrzenica|siostrzenicę|f|племянница','przyjaciółka|przyjaciółkę|f|подруга','koleżanka|koleżankę|f|приятельница, коллега',
    'matka|matkę|f|мать','rodzina|rodzinę|f|семья','szwagierka|szwagierkę|f|свояченица, золовка',
    'królewna|królewnę|f|принцесса|Widzę ___.;Znam ___.',
    'bratowa|bratową|fa|жена брата','teściowa|teściową|fa|тёща, свекровь','synowa|synową|fa|невестка (жена сына)',
    'narzeczona|narzeczoną|fa|невеста',
    'rodzeństwo||n|братья и сёстры','dzieci||pl|дети',
    'rodzice|rodziców|pv|родители','dziadkowie|dziadków|pv|бабушка и дедушка']},
  ubr:{t:'Одежда',B:['Kupuję ___.','Mam ___.','Biorę ___.'],M:['To jest ___.','Gdzie jest ___?'],w:[
    'bluzka|bluzkę|f|блузка','czapka|czapkę|f|шапка','chustka|chustkę|f|платок','spódnica|spódnicę|f|юбка',
    'sukienka|sukienkę|f|платье','kamizelka|kamizelkę|f|жилет','koszula|koszulę|f|рубашка','kurtka|kurtkę|f|куртка',
    'marynarka|marynarkę|f|пиджак',
    'szalik||mi|шарф','sweter||mi|свитер','żakiet||mi|жакет','dres||mi|спортивный костюм','garnitur||mi|мужской костюм',
    'kapelusz||mi|шляпа','kostium||mi|женский костюм','krawat||mi|галстук','płaszcz||mi|пальто, плащ',
    'podkoszulek||mi|майка','pasek||mi|ремень',
    'ubranie||n|одежда',
    'spodnie||pl|брюки','szorty||pl|шорты','rajstopy||pl|колготки','buty||pl|обувь, ботинки','skarpety||pl|носки',
    'rękawiczki||pl|перчатки','adidasy||pl|кроссовки','sandały||pl|сандалии']},
  dom:{t:'Дом и кухня',B:['Kupuję ___.','Mam ___.','Widzę ___.'],M:['To jest ___.','Gdzie jest ___?','Tu jest ___.'],w:[
    'lampa|lampę|f|лампа','lodówka|lodówkę|f|холодильник','sofa|sofę|f|диван','szafa|szafę|f|шкаф','szafka|szafkę|f|шкафчик',
    'zmywarka|zmywarkę|f|посудомоечная машина','komoda|komodę|f|комод','kuchenka|kuchenkę|f|плита',
    'poduszka|poduszkę|f|подушка','półka|półkę|f|полка','pralka|pralkę|f|стиральная машина',
    'łyżka|łyżkę|f|ложка','łyżeczka|łyżeczkę|f|чайная ложка','szklanka|szklankę|f|стакан','filiżanka|filiżankę|f|чашка',
    'miska|miskę|f|миска','patelnia|patelnię|f|сковорода',
    'dywan||mi|ковёр','fotel||mi|кресло','obraz||mi|картина','regał||mi|стеллаж','telewizor||mi|телевизор',
    'wieszak||mi|вешалка','czajnik||mi|чайник','garnek||mi|кастрюля','nóż||mi|нож','talerz||mi|тарелка',
    'widelec||mi|вилка','stół||mi|стол','kubek||mi|кружка',
    'biurko||n|письменный стол','lustro||n|зеркало','łóżko||n|кровать','krzesło||n|стул']},
  miasto:{t:'Город и транспорт',B:['Widzę ___.','Oglądam ___.'],M:['To jest ___.','Gdzie jest ___?'],w:[
    'katedra|katedrę|f|собор','rzeka|rzekę|f|река','kamienica|kamienicę|f|старый городской дом','wieża|wieżę|f|башня',
    'wyspa|wyspę|f|остров',
    'zamek||mi|замок','kościół||mi|костёл, церковь','rynek||mi|рыночная площадь','ratusz||mi|ратуша',
    'pomnik||mi|памятник','plac||mi|площадь','most||mi|мост','dworzec||mi|вокзал','zabytek||mi|памятник архитектуры',
    'las||mi|лес','miasto||n|город','jezioro||n|озеро','morze||n|море',
    'taksówka|taksówkę|f|такси|Czekam na ___.;Widzę ___.;Biorę ___.','winda|windę|f|лифт|Czekam na ___.;Widzę ___.',
    'autobus||mi|автобус|Czekam na ___.;Widzę ___.','tramwaj||mi|трамвай|Czekam na ___.;Widzę ___.',
    'pociąg||mi|поезд|Czekam na ___.;Widzę ___.','samochód||mi|машина|Mam ___.;Kupuję ___.;Widzę ___.',
    'rower||mi|велосипед|Mam ___.;Kupuję ___.;Widzę ___.','motocykl||mi|мотоцикл|Mam ___.;Kupuję ___.;Widzę ___.',
    'metro||n|метро|Czekam na ___.;Widzę ___.']},
  rzeczy:{t:'Вещи, чтение, кино',B:['Mam ___.','Kupuję ___.','Widzę ___.'],M:['To jest ___.','Gdzie jest ___?'],w:[
    'książka|książkę|f|книга|Czytam ___.;Mam ___.;Kupuję ___.','gazeta|gazetę|f|газета|Czytam ___.;Kupuję ___.',
    'torba|torbę|f|сумка','komórka|komórkę|f|мобильный телефон','gumka|gumkę|f|ластик','mapa|mapę|f|карта',
    'koperta|kopertę|f|конверт','pocztówka|pocztówkę|f|открытка|Piszę ___.;Kupuję ___.;Mam ___.',
    'paczka|paczkę|f|посылка|Mam ___.;Czekam na ___.','butelka|butelkę|f|бутылка','pamiątka|pamiątkę|f|сувенир',
    'legenda|legendę|f|легенда|Czytam ___.;Znam ___.','historia|historię|f|история|Czytam ___.;Znam ___.',
    'ołówek||mi|карандаш','zeszyt||mi|тетрадь','długopis||mi|ручка','słownik||mi|словарь','plecak||mi|рюкзак',
    'portfel||mi|кошелёк','znaczek||mi|марка','bilet||mi|билет',
    'list||mi|письмо|Piszę ___.;Czytam ___.;Mam ___.','film||mi|фильм|Oglądam ___.;Lubię ___.',
    'mecz||mi|матч|Oglądam ___.;Lubię ___.','paszport||mi|паспорт|Mam ___.;Widzę ___.',
    'pudełko||n|коробка','słowo||n|слово|Znam ___.;Piszę ___.','zdanie||n|предложение|Piszę ___.;Czytam ___.',
    'okulary przeciwsłoneczne||pl|солнцезащитные очки','nożyczki||pl|ножницы','pieniądze||pl|деньги|Mam ___.;Widzę ___.']},
};
// Разбираем строки слов один раз
Object.values(BT).forEach(th=>{th.w=th.w.map(s=>{const [m,b,t,ru,fr]=s.split('|');return {m,b:b||m,t,ru,B:fr?fr.split(';'):null}})});
const Z = {th:store.get('plc-bt',Object.keys(BT)),c:store.get('plc-bc','mix'),ok:0,n:0,streak:0,cur:null,checked:false,solved:false};
Z.th=Z.th.filter(k=>BT[k]);if(!Z.th.length)Z.th=Object.keys(BT);
if(!['mix','b','m'].includes(Z.c))Z.c='mix';
const zCases=()=>Z.c==='mix'?['b','m']:[Z.c];
function zItems(ths){
  const out=[];(ths||Z.th).forEach(th=>BT[th].w.forEach(w=>zCases().forEach(cs=>out.push({th,w,cs,k:th+'|'+w.m+'|'+cs}))));
  const wrong=out.filter(x=>MISTB[x.k]),fresh=out.filter(x=>!MISTB[x.k]&&!DONE.words[x.k]);
  return {all:out,wrong,fresh,learned:out.length-wrong.length-fresh.length};
}
function pickZ(){
  const F=zItems();let pool;
  if(F.wrong.length&&(Math.random()<0.4||!F.fresh.length))pool=F.wrong;
  else if(F.fresh.length)pool=F.fresh;
  else return null;
  const cur=Z.cur?bKey(Z.cur):'';
  let x,t=0;do{x=rnd(pool);t++}while(pool.length>1&&x.k===cur&&t<10);
  return {th:x.th,w:x.w,cs:x.cs,fr:zFrame(x.th,x.w,x.cs)};
}
function zProg(){
  const F=zItems(),n=F.all.length;
  return `<div class="progress" style="margin:8px 0 4px"><i style="width:${n?F.learned/n*100:0}%"></i></div>
    <div class="score">выучено <b>${F.learned}</b> из ${n} · осталось ${F.fresh.length+F.wrong.length}${F.wrong.length?` (с ошибками ${F.wrong.length})`:''}</div>`;
}
function zFrame(th,w,cs){
  const T=BT[th];let fr=cs==='b'?rnd(w.B||T.B):rnd(T.M);
  if(cs==='m'&&w.t.startsWith('p'))fr=fr.replace(/\bjest\b/,'są');
  return fr;
}
const zAns = cur => cur.cs==='b'?cur.w.b:cur.w.m;
// Для mv засчитываются обе формы biernika
const zAlt = cur => cur.cs==='b'&&cur.w.t==='mv'?(cur.w.b===cur.w.m?cur.w.m+'a':cur.w.m):null;
const zSent = (cur,x) => esc(cur.fr).replace('___',x);
const zTrig = cur => cur.fr.split('___')[0].trim().toLowerCase();
// Если ввели всю фразу целиком, начало фразы отбрасываем
const zNorm = (s,cur) => {const u=norm(s),p=norm(zTrig(cur));return p&&u.startsWith(p+' ')?u.slice(p.length+1):u};
function judgeZ(user,cur){
  const u=zNorm(user,cur),c=norm(zAns(cur)),a=zAlt(cur),o=norm(cur.cs==='b'?cur.w.m:cur.w.b);
  if(!u)return 'empty';
  if(u===c||(a&&u===norm(a)))return 'ok';
  // Точная форма другого падежа - ошибка падежа, даже если отличие только в ą (teściowa / teściową)
  if(o!==c&&u===o)return 'case';
  if(strip(u)===strip(c)||(a&&strip(u)===strip(norm(a))))return 'diac';
  if(o!==c&&strip(u)===strip(o))return 'case';
  return 'bad';
}
function zWhy(cur){
  const tr=esc(zTrig(cur));
  if(cur.cs==='m')return `После <b>${tr}</b> — именительный падеж (mianownik): форма как в словаре.`;
  const k=ZK[cur.w.t];
  return `После <b>${tr}</b> — винительный падеж (biernik). ${k.n}: ${k.r}.`+(/ (z|na) /.test(cur.w.m)?' Часть после <i>z / na</i> не меняется.':'');
}
function fbZ(res,cur,user){
  const a=zAlt(cur);
  const right=`<b class="ink">${zSent(cur,esc(zAns(cur)))}</b>`+(a?` <span class="muted">(можно и <i>${esc(a)}</i>)</span>`:'');
  const why=`<div class="muted" style="margin-top:6px">${zWhy(cur)}</div>`;
  switch(res){
    case 'ok': return `<div class="fb ok">✓ Dobrze! ${right}${why}</div>`;
    case 'diac': return `<div class="fb diac">Почти: проверь польские буквы. Правильно: ${right}${why}</div>`;
    case 'case': return `<div class="fb bad">«${esc(user)}» — это ${cur.cs==='m'?'винительный':'именительный'} падеж. После <b>${esc(zTrig(cur))}</b> нужен ${cur.cs==='m'?'именительный (mianownik)':'винительный (biernik)'}: ${right}${why}</div>`;
    case 'show': return `<div class="fb hint">Ответ: ${right}${why}</div>`;
    default: return `<div class="fb bad">Неверно. Правильно: ${right}${why}</div>`;
  }
}
function zChips(){
  $('#zTh').innerHTML=Object.entries(BT).map(([k,t])=>{const F=zItems([k]),n=F.all.length;return `<button class="chip${Z.th.includes(k)?' on':''}" data-t="${k}">${esc(t.t)} <span style="opacity:.7">${F.learned===n?'✓':F.learned+'/'+n}</span></button>`}).join('');
  document.querySelectorAll('#zChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.z===Z.c));
}
$('#zTh').onclick=e=>{
  const b=e.target.closest('.chip');if(!b)return;const k=b.dataset.t;
  if(Z.th.includes(k)){if(Z.th.length>1)Z.th=Z.th.filter(x=>x!==k)}else Z.th.push(k);
  store.set('plc-bt',Z.th);zChips();nextZ();
};
$('#zChips').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;Z.c=b.dataset.z;store.set('plc-bc',Z.c);zChips();nextZ()};
function nextZ(){
  Z.cur=pickZ();zChips();
  if(!Z.cur){
    const n=zItems().all.length;
    $('#zCard').innerHTML=`<h2>✓ Выучено ${n} из ${n}</h2><div class="progress"><i style="width:100%"></i></div>
      <p class="muted">Все слова выбранных тем выучены, больше они не предлагаются. Выбери другие темы или сбрось прогресс кнопкой выше.</p>`;
    return;
  }
  renderZ($('#zCard'),Z,nextZ);
}
twoClick($('#zReset'),'Сбросить прогресс выбранных тем',()=>{zItems().all.forEach(x=>delete DONE.words[x.k]);saveDone();nextZ()});
// st - состояние (Z для вкладки «Винительный», ZE для «Ошибок»), onNext - следующее задание
function renderZ(box,st,onNext){
  const cur=st.cur,T=BT[cur.th];st.checked=false;st.solved=false;
  const score=()=>`верно <b>${st.ok}</b> / ${st.n} · серия <b>${st.streak}</b>`;
  const [pre,post]=esc(cur.fr).split('___');
  box.innerHTML=`<div class="row" style="justify-content:space-between"><span class="score">${st===Z?'':'Работа над ошибками · '}${esc(T.t)}</span><span class="score zs">${score()}</span></div>${st===Z?zProg():''}
    ${T.lead?`<div class="sub" style="margin:6px 0 4px">${T.lead}</div>`:''}
    <div class="sentence">${pre}<input class="ans" style="width:12.5em;max-width:100%" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">${post}</div>
    <div class="sub" style="margin:4px 0 0"><span class="verb-tag">${esc(cur.w.m)}</span> ${esc(cur.w.ru)}</div>
    <div class="fb-slot"></div>
    <div class="actions"><button class="btn primary ck">Проверить</button><button class="btn primary nx hidden">Дальше →</button><button class="btn ghost hn">Подсказка</button><button class="btn ghost sw">Ответ</button></div>`;
  const inp=box.querySelector('input'),slot=box.querySelector('.fb-slot'),ck=box.querySelector('.ck'),nx=box.querySelector('.nx');
  if(matchMedia('(hover:hover)').matches)inp.focus();
  const solved=()=>{st.solved=true;inp.readOnly=true;box.querySelectorAll('.ck,.sw,.hn').forEach(x=>x.classList.add('hidden'));nx.classList.remove('hidden','ghost');nx.classList.add('primary');nx.focus()};
  const next=()=>{onNext();focusAfter(box)};
  const go=()=>{
    if(st.solved){next();return}
    if(!inp.value.trim()){inp.focus();return}
    const res=judgeZ(inp.value,cur);
    inp.classList.remove('ok','bad','diac');inp.classList.add(cls(res));
    if(!st.checked){st.checked=true;st.n++;if(res==='ok'){st.ok++;st.streak++;okMistB(cur)}else{st.streak=0;addMistB(cur)}logResult(st===Z?'vinit':'bledy-vinit',cur.th+'|'+cur.w.m,cur.cs,inp.value,res);box.querySelector('.zs').innerHTML=score()}
    else if(res==='ok'){slot.innerHTML=`<div class="fb ok">✓ Теперь верно: <b class="ink">${zSent(cur,esc(zAns(cur)))}</b></div>`;solved();return}
    slot.innerHTML=fbZ(res,cur,inp.value);
    if(res==='ok'){solved();return}
    // неверно: даём ввести ещё раз, в счёт идёт только первая попытка
    box.querySelectorAll('.sw,.hn').forEach(x=>x.classList.add('hidden'));
    ck.textContent='Проверить ещё раз';nx.classList.remove('hidden','primary');nx.classList.add('ghost');
    inp.focus();inp.select();
  };
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go()}});
  ck.onclick=go;nx.onclick=next;
  box.querySelector('.hn').onclick=()=>{slot.innerHTML=`<div class="fb hint">${zWhy(cur)}</div>`};
  box.querySelector('.sw').onclick=()=>{
    st.checked=true;st.n++;st.streak=0;addMistB(cur);logResult(st===Z?'vinit':'bledy-vinit',cur.th+'|'+cur.w.m,cur.cs,'','show');box.querySelector('.zs').innerHTML=score();
    inp.value=zAns(cur);inp.classList.add('diac');slot.innerHTML=fbZ('show',cur,'');solved();
  };
}

/* ---------- ОШИБКИ ---------- */
const E={mode:'type',ok:0,n:0,streak:0,cur:null,checked:false,kind:'v'};
const ZE={ok:0,n:0,streak:0,cur:null,checked:false,solved:false};
// Слова, которых больше нет в BT, убираем из списка ошибок
function cleanMistB(){
  Object.keys(MISTB).forEach(k=>{const [th,m]=k.split('|');if(!BT[th]||!BT[th].w.some(w=>w.m===m))delete MISTB[k]});
  store.set('plc-bmist',MISTB);
}
function pickBE(){
  const keys=Object.keys(MISTB);if(!keys.length)return null;
  const ws=keys.flatMap(k=>Array(Math.min(MISTB[k],4)).fill(k));
  let k,t=0;do{k=rnd(ws);t++}while(ZE.cur&&keys.length>1&&k===bKey(ZE.cur)&&t<10);
  const [th,m,cs]=k.split('|'),w=BT[th].w.find(x=>x.m===m);
  return {th,w,cs,fr:zFrame(th,w,cs)};
}
function pickE(){
  const keys=Object.keys(MIST);if(!keys.length)return null;
  const w=keys.flatMap(k=>Array(Math.min(MIST[k],4)).fill(k));
  let k,t=0;do{k=rnd(w);t++}while(E.cur&&keys.length>1&&k===E.cur.v.inf+'|'+E.cur.p&&t<10);
  const [inf,p]=k.split('|');return {v:V[inf],p:+p,pron:rnd(PV[+p])};
}
function renderE(){
  cleanMistB();updErr();
  const nv=Object.keys(MIST).length,nb=Object.keys(MISTB).length;
  $('#eKind').classList.toggle('hidden',!(nv&&nb));
  if(!nv&&!nb){$('#eCard').innerHTML='<div class="empty">Ошибок пока нет. Сделай упражнения — сюда попадут формы, в которых ты ошибся.</div>';$('#eList').classList.add('hidden');return}
  if(E.kind==='v'&&!nv)E.kind='b';
  if(E.kind==='b'&&!nb)E.kind='v';
  $('#eKinds').innerHTML=`<button class="chip${E.kind==='v'?' on':''}" data-k="v">Формы глаголов · ${nv}</button><button class="chip${E.kind==='b'?' on':''}" data-k="b">Винительный · ${nb}</button>`;
  if(E.kind==='b'){renderBE();return}
  E.cur=pickE();renderDrill($('#eCard'),E,renderE);
  const top=Object.entries(MIST).sort((a,b)=>b[1]-a[1]).slice(0,15);
  $('#eList').classList.remove('hidden');
  $('#eList').innerHTML=`<p class="label">Трудные формы (уходят после верного ответа)</p><ul class="list">${top.map(([k,n])=>{const [inf,p]=k.split('|');return `<li>${P[p]} · <b>${esc(V[inf].f[p])}</b> <span class="muted">(${esc(inf)}) ×${n}</span></li>`}).join('')}</ul>
   <div class="actions"><button class="btn ghost" id="eClear">Очистить список</button></div>`;
  $('#eClear').onclick=()=>{MIST={};store.set('plc-mist',MIST);updErr();renderE()};
}
$('#eKinds').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;E.kind=b.dataset.k;renderE()};
function renderBE(){
  ZE.cur=pickBE();renderZ($('#eCard'),ZE,renderE);
  const top=Object.entries(MISTB).sort((a,b)=>b[1]-a[1]).slice(0,15);
  $('#eList').classList.remove('hidden');
  $('#eList').innerHTML=`<p class="label">Трудные слова: падеж (уходят после верного ответа)</p><ul class="list">${top.map(([k,n])=>{const [th,m,cs]=k.split('|'),w=BT[th].w.find(x=>x.m===m);return `<li>${cs==='b'?'винительный':'именительный'} · <b>${esc(cs==='b'?w.b:w.m)}</b> <span class="muted">(${esc(w.m)}) ×${n}</span></li>`}).join('')}</ul>
   <div class="actions"><button class="btn ghost" id="eClear">Очистить список</button></div>`;
  $('#eClear').onclick=()=>{MISTB={};store.set('plc-bmist',MISTB);updErr();renderE()};
}

/* ---------- ШПАРГАЛКА ---------- */
const R=store.get('plc-ref',{sec:'how',verb:{}});
function lcp(a){let x=a[0];for(const y of a)while(!y.startsWith(x))x=x.slice(0,-1);return x}
function refTable(v){
  const stem=lcp(v.f);
  return '<table class="conj">'+v.f.map((f,i)=>`<tr><td>${P[i]}</td><td>${stem?esc(stem)+'<span class="end">'+esc(f.slice(stem.length))+'</span>':esc(f)}</td></tr>`).join('')+'</table>';
}
function renderRef(){
  const secs=[['how','Как выбрать'],...Object.entries(G).map(([k,g])=>[k,g.name.split(' (')[0]])];
  let body;
  if(R.sec==='how'){
    body=`<h2>Как выбрать форму</h2><ol class="list">
     <li><b>Лицо:</b> местоимение в скобках или подлежащее (Marek = on, dwa samochody = one, pan/pani = on/ona).</li>
     <li><b>Группа:</b> по инфинитиву — -ować → A, -ać → B, -ić/-yć/-eć → C. Исключения: pisać, brać, jechać, dawać, wstawać, sprzedawać, pić, myć, żyć, chcieć, móc, iść → D; spać → C; być, mieć, jeść, wiedzieć, rozumieć, umieć → особые.</li>
     <li><b>Форма:</b> основа + окончание. <i>się</i> стоит после глагола или перед ним (<i>Czym ona się interesuje?</i>), но не в начале предложения: <i>Interesuję się historią.</i></li></ol>`;
  }else{
    const g=G[R.sec],vs=VERBS.filter(v=>v.g===R.sec);
    const cur=V[R.verb[R.sec]]&&V[R.verb[R.sec]].g===R.sec?V[R.verb[R.sec]]:vs[0];
    body=`<h2>${esc(g.name)}</h2><p style="margin:0">${g.rule}</p>
      <div class="ends">${g.ends.map((e,i)=>`<div><small>${P[i]}</small>${esc(e)}</div>`).join('')}</div>
      <p class="label" style="margin-top:14px">Глагол</p>
      <div class="chips" id="refVerbs">${vs.map(v=>`<button class="chip ${v===cur?'on':''}" data-v="${esc(v.inf)}">${esc(v.inf)}</button>`).join('')}</div>
      <div style="margin-top:14px"><h3>${esc(cur.inf)} <span class="muted" style="font-weight:400">— ${esc(cur.ru)}</span></h3>${refTable(cur)}</div>`;
  }
  $('#ref').innerHTML=`<div class="card"><p class="label">Раздел</p><div class="chips" id="refSecs">${secs.map(([k,t])=>`<button class="chip ${R.sec===k?'on':''}" data-r="${k}">${esc(t)}</button>`).join('')}</div></div><div class="card">${body}</div>`;
}
$('#ref').addEventListener('click',e=>{
  const b=e.target.closest('.chip');if(!b)return;
  if(b.dataset.r)R.sec=b.dataset.r;else if(b.dataset.v)R.verb[R.sec]=b.dataset.v;else return;
  store.set('plc-ref',R);renderRef();
});

/* ---------- local learning history ---------- */
function syncDone() {}
function syncMist() {}
function logResult(_mode, _inf, _person, _answer, result) {
  const day = new Date().toLocaleDateString('sv-SE');
  const days = store.get('plc-days', {});
  const entry = days[day] || {n: 0, ok: 0};
  entry.n++;
  if (result === 'ok') entry.ok++;
  days[day] = entry;
  store.set('plc-days', days);
}
function renderStats() {
  const rows = Object.entries(store.get('plc-days', {}))
    .filter(([,v]) => v && v.n > 0).sort(([a],[b]) => b.localeCompare(a)).slice(0,14);
  $('#eStats').innerHTML = '<p class="label">Статистика по дням (первая попытка)</p>' +
    (!rows.length ? '<div class="empty">Пока нет ответов.</div>' :
     '<table class="stat"><tr><th>Дата</th><th>Ответов</th><th>Верно</th></tr>' +
     rows.map(([d,v]) => `<tr><td>${esc(d)}</td><td>${Number(v.n)}</td><td>${Math.round(Number(v.ok)/Number(v.n)*100)}%</td></tr>`).join('') + '</table>');
}

/* ---------- навигация ---------- */
const VIEWS=['zdania','formy','tabela','biernik','bledy','sciaga','settings'];
function route(){
  const h=location.hash.slice(1);
  const v=VIEWS.includes(h)?h:'zdania';
  VIEWS.forEach(x=>$('#v-'+x).classList.toggle('hidden',x!==v));
  document.querySelectorAll('#nav a').forEach(a => {
    const active = a.dataset.v === v;
    a.classList.toggle('on', active);
    if (active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
  });
  const settings = $('#settingsLink');
  if (v === 'settings') settings.setAttribute('aria-current','page'); else settings.removeAttribute('aria-current');
  const on=document.querySelector('#nav a.on');if(on)on.scrollIntoView({block:'nearest',inline:'nearest'});
  if(v==='bledy')renderE();
  if(v==='settings'){renderStats();window.scrollTo(0,0)}
  if(v==='formy'&&!D.cur)nextD();
  if(v==='biernik'&&!Z.cur)nextZ();
}
window.addEventListener('hashchange',route);

/* ---------- клавиатура только там, где есть поле ввода ---------- */
function updKbd(){
  const on=!!document.querySelector('.view:not(.hidden) :is(input.ans,textarea.txt):not([readonly])');
  $('#kbd').classList.toggle('hide',!on);document.body.classList.toggle('has-kbd',on);
}
new MutationObserver(updKbd).observe(document.querySelector('.wrap'),{subtree:true,childList:true,attributes:true,attributeFilter:['class','readonly']});

/* ---------- старт ---------- */
setChips();grpChips();zChips();
document.querySelectorAll('#modeChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.m===D.mode));
tSel();renderT(rnd(VERBS).inf);renderRef();updErr();
startSet(store.get('plc-set','7A'));
route();

/* ---------- приложение для компьютера (Claude Desktop) ---------- */
})().catch(err => {
  console.error(err);
  const el=document.querySelector('#syncState');
  el.hidden=false;
  el.textContent='Не удалось открыть хранилище прогресса. Данные не перезаписаны.';
  document.querySelectorAll('button,input,textarea').forEach(node => node.disabled=true);
});
