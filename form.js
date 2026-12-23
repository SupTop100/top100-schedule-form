// Форма «Ваш график» (Лиза 23.12.2026). Движок — от опроса 24.12, но не анонимная: имя обязательно.
// Ответы можно исправить и отправить снова: в сводке берём последние по имени.
(function () {
  const S = window.SURVEY, CFG = window.SURVEY_CONFIG || {};
  const QS = new URLSearchParams(location.search);
  const PREVIEW = QS.has('preview');
  const SRC = QS.get('src') === 'team' ? 'team' : 'direct';
  const KEY = 'top100_' + S.id;
  const N = S.blocks.length, ALL = S.blocks.flatMap(b => b.q);
  const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const app = document.getElementById('app');
  const ls = {
    get(k) { try { return localStorage.getItem(KEY + k); } catch (e) { return null; } },
    set(k, v) { if (PREVIEW) return; try { localStorage.setItem(KEY + k, v); } catch (e) {} }
  };
  let st = { step: -1, a: {} };
  if (!PREVIEW) { try { st = JSON.parse(ls.get('_draft')) || st; } catch (e) {} }
  let view = !PREVIEW && ls.get('_done') ? 'done' : 'start', err = '', sending = false, miss = [];
  const save = () => ls.set('_draft', JSON.stringify(st));
  const closed = () => !PREVIEW && CFG.closeAt && Date.now() > Date.parse(CFG.closeAt);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const has = (q, o) => Array.isArray(st.a[q.id]) ? st.a[q.id].includes(o) : st.a[q.id] === o;
  const blank = k => !st.a[k] || !st.a[k].length || (typeof st.a[k] === 'string' && !st.a[k].trim());

  // Нет ответа на обязательный вопрос или выбран «свой вариант», но поле пустое
  const missing = i => S.blocks[i].q.filter(q => (q.req && blank(q.id)) || (q.other && has(q, q.other) && blank(q.id + '_other'))).map(q => q.id);
  function showMissing(i) {
    miss = missing(i);
    if (!miss.length) return false;
    view = 'block'; st.step = i;
    err = 'Ответьте, пожалуйста, на отмеченные вопросы.';
    render(); document.getElementById('q-' + miss[0]).scrollIntoView({ block: 'center' });
    return true;
  }

  const header = () => `<div class="top"><img src="logo.svg" alt="TOP100"><div class="pill">График</div></div>` +
    (PREVIEW ? '<div class="preview"><b>Предпросмотр.</b> Ответы не сохраняются и никуда не уходят.</div>' : '');
  function start() {
    return `${header()}<div class="card start">
      <h1>${esc(S.title)}</h1><p class="lead">${esc(S.lead)}</p>
      <div class="nav"><button class="next" data-go="${Math.max(0, st.step)}">${st.step >= 0 ? 'Продолжить' : 'Начать'}</button></div>
      <p class="sub">Как устроен цикл, 7–10 дней</p>
      <ul class="cyc">${S.cycle.map(([who, t]) => `<li class="${who}"><b>${who === 'you' ? 'Вы' : 'Мы'}:</b> ${esc(t)}</li>`).join('')}</ul>
      ${CFG.calendarUrl ? `<a class="link" href="${esc(CFG.calendarUrl)}" target="_blank" rel="noopener">Посмотреть пример календаря</a>` : ''}
    </div>`;
  }
  const btn = (q, o, cls, inner) => `<button class="${cls} ${has(q, o) ? 'on' : ''}" data-q="${q.id}" data-o="${esc(o)}" aria-pressed="${has(q, o)}">${inner || esc(o)}</button>`;
  function field(q) {
    const v = st.a[q.id] || '';
    if (q.type === 'name') return `<input class="other" autocomplete="name" data-t="${q.id}" maxlength="80" aria-label="${esc(q.text)}" value="${esc(v)}">`;
    if (q.type === 'text') return `<textarea data-t="${q.id}" maxlength="1500" aria-label="${esc(q.text)}" placeholder="${esc(q.placeholder || '')}">${esc(v)}</textarea>`;
    if (q.type === 'days') return `<div class="days">${DAYS.map(d => btn(q, d, '')).join('')}</div>${btn(q, q.none, 'wide')}`;
    const list = q.options.concat(q.other || []);
    return `<div class="opts">${list.map(o => btn(q, o, 'opt' + (q.type === 'single' ? ' r' : ''), `<i></i><span>${esc(o)}</span>`)).join('')}</div>` +
      (q.other && has(q, q.other) ? `<input class="other" data-t="${q.id}_other" maxlength="300" aria-label="${esc(q.other)}" placeholder="${esc(q.ask)}" value="${esc(st.a[q.id + '_other'] || '')}">` : '');
  }
  const question = q => `<div class="q ${miss.includes(q.id) ? 'miss' : ''}" id="q-${q.id}"><div class="qt">${esc(q.text)}${q.hint ? ` <span class="qh">${esc(q.hint)}</span>` : ''}${q.req ? '' : '<span class="optl">необязательно</span>'}</div>${field(q)}</div>`;
  function block(i) {
    const b = S.blocks[i], last = i === N - 1;
    return `${header()}<div class="prog">${S.blocks.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="card c-${b.color}">
      <div class="bh"><h1><span class="dot"></span>${esc(b.title)}</h1><span>${i + 1} из ${N}</span></div>
      ${b.note ? `<div class="bnote">${esc(b.note)}</div>` : ''}
      ${b.q.map(question).join('')}
      ${err ? `<div class="err" role="alert">${err}</div>` : ''}
      <div class="nav"><button class="back" data-go="${i - 1}">Назад</button>
      <button class="next" ${last ? 'data-send="1"' : `data-go="${i + 1}"`} ${sending ? 'disabled' : ''}>${last ? (sending ? 'Отправляем…' : 'Отправить') : 'Далее'}</button></div>
    </div>`;
  }
  const done = () => `${header()}<div class="card done"><h1>Спасибо!</h1>
    <p class="lead">${PREVIEW ? 'Так выглядит последний экран. Ответы не отправлены.' : 'Ответы у нас. Соберём по ним ваш календарь и пришлём в чат.'} Если планы поменяются, исправьте ответы здесь или напишите нам в чат.</p>
    <div class="nav"><button class="next" data-go="0">Изменить ответы</button></div></div>`;
  const over = () => `${header()}<div class="card done"><h1>Форма закрыта</h1><p class="lead">Чтобы сообщить о графике, напишите нам в чат.</p></div>`;

  function render() { app.innerHTML = closed() ? over() : view === 'done' ? done() : view === 'start' ? start() : block(st.step); }
  function go(i) {
    if (view === 'block' && i > st.step && showMissing(st.step)) return;
    err = ''; miss = [];
    if (i < 0) view = 'start'; else { view = 'block'; st.step = i; save(); }
    render(); window.scrollTo(0, 0);
  }
  function pick(id, val) {
    const q = ALL.find(x => x.id === id);
    if (q.type === 'single') { if (st.a[id] === val) delete st.a[id]; else st.a[id] = val; }
    else {
      let cur = st.a[id] || [];
      if (cur.includes(val)) cur = cur.filter(x => x !== val);
      else if (val === q.none) cur = [val];
      else cur = cur.filter(x => x !== q.none).concat(val);
      const order = q.type === 'days' ? DAYS.concat(q.none) : q.options.concat(q.other || []);
      cur = order.filter(x => cur.includes(x));
      if (cur.length) st.a[id] = cur; else delete st.a[id];
    }
    if (q.other && !has(q, q.other)) delete st.a[id + '_other'];
    miss = miss.filter(x => x !== id); if (!miss.length) err = '';
    save();
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }
  async function send() {
    if (sending) return;
    for (let i = 0; i < N; i++) if (showMissing(i)) return;
    if (PREVIEW) { view = 'done'; render(); window.scrollTo(0, 0); return; }
    if (!CFG.answerUrl) { err = 'Форма пока не принимает ответы.'; render(); return; }
    const a = {};
    for (const q of ALL) for (const k of [q.id, q.id + '_other']) if (!blank(k)) a[k] = typeof st.a[k] === 'string' ? st.a[k].trim() : st.a[k];
    sending = true; err = ''; render();
    let ok = false;
    try {
      const r = await fetch(CFG.answerUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ survey: S.id, src: SRC, a }) });
      ok = r.ok && (await r.json()).ok === true;
    } catch (e) {}
    sending = false;
    if (!ok) { err = 'Не получилось отправить. Проверьте интернет и попробуйте ещё раз: ответы сохранены на этом устройстве.'; render(); return; }
    ls.set('_done', '1'); view = 'done'; render(); window.scrollTo(0, 0);
  }
  app.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.go !== undefined) go(+t.dataset.go);
    else if (t.dataset.send) send();
    else if (t.dataset.q) pick(t.dataset.q, t.dataset.o);
  });
  app.addEventListener('input', e => {
    const k = e.target.dataset.t;
    if (!k) return;
    if (e.target.value.trim()) st.a[k] = e.target.value; else delete st.a[k];
    save();
  });
  render();
})();
