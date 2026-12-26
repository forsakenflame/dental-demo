/* =====================================================================
   АДМИНКА КЛИНИКИ — admin.html?for=КЛЮЧ (клиники — в clients.js)

   Два режима:
   — ПОКАЗ (у клиники в clients.js нет adminUrl): правки лежат только в этом браузере,
     сайт в этом же браузере сразу их показывает;
   — НАСТОЯЩИЙ (adminUrl — адрес скрипта Google): вход по кодовому слову, правки
     уходят в Google Таблицу клиники. Скрипт и инструкция — dental-tools/clinic-admin.gs.
   ===================================================================== */
(() => {
  const D = window.DENTAL, CFG = window.SMILED_CONFIG, FALLBACK = window.SMILED_FALLBACK;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const low = (v) => String(v || '').trim().toLowerCase().replace(/ё/g, 'е');
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const plural = (n, a, b, c) => { const t = n % 100, o = n % 10; return t > 10 && t < 20 ? c : o === 1 ? a : o > 1 && o < 5 ? b : c; };
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => localStorage.setItem(k, v),
    del: (k) => { try { localStorage.removeItem(k); } catch (e) {} }
  };

  const KEY = ((location.search.match(/[?&]for=([\w-]+)/) || [])[1] || '').toLowerCase();
  const CLIENT = (window.SMILED_CLIENTS || {})[KEY];
  const stateEl = $('#state');
  if (!CLIENT) { stateEl.textContent = 'Эта страница открывается по личной ссылке клиники.'; return; }

  // проверка настоящего режима на своём компьютере: admin.html?for=…&api=http://localhost:…
  const testApi = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('api');
  const API = CLIENT.adminUrl || testApi || '';
  const PASS = `dental-admin-key:${KEY}`;
  const draftKey = (k) => D.draftKey(KEY, k);

  document.title = `${CLIENT.name} — админка сайта`;
  document.documentElement.style.setProperty('--accent', CLIENT.color);
  $('#brandName').textContent = CLIENT.name;
  const icon = CLIENT.logo && CLIENT.logo.icon;
  $('#brandIcon').innerHTML = icon ? `<img src="${esc(icon)}" alt="" />` : esc(CLIENT.name.slice(0, 2));
  if (icon) $('link[rel="icon"]').href = icon;
  const site = $('#openSite');
  site.href = `./?for=${KEY}`; site.hidden = false;

  /* ---------- Разделы ---------- */
  const COLS = {
    services: ['категория', 'услуга_ru', 'услуга_kk', 'цена_от', 'показывать'],
    doctors: ['имя', 'специальность_ru', 'специальность_kk', 'стаж_лет', 'фото', 'филиал_ru', 'показывать'],
    promos: ['текст_ru', 'текст_kk', 'до', 'показывать'],
    branches: ['город_ru', 'город_kk', 'филиал_ru', 'филиал_kk', 'адрес_ru', 'адрес_kk', 'часы_ru', 'часы_kk', 'телефон', 'whatsapp', 'точка', '2гис', 'показывать']
  };
  const KK_HINT = 'Если оставить пустым, на казахской версии будет русский текст';
  const TABS = {
    services: { tab: 'Цены', add: 'Добавить услугу', one: 'Услуга', name: (r) => r['услуга_ru'] || r['услуга_kk'], last: 'На сайте должна остаться хотя бы одна услуга',
      fields: [
        { k: 'услуга_ru', label: 'Название по-русски', req: 'Впишите название услуги' },
        { k: 'услуга_kk', label: 'Название по-казахски', hint: KK_HINT },
        { k: 'категория', label: 'Раздел', type: 'cat' },
        { k: 'цена_от', label: 'Цена от, ₸', type: 'price', hint: 'Если поставить 0, на сайте будет «Бесплатно»' }] },
    doctors: { tab: 'Врачи', add: 'Добавить врача', one: 'Врач', name: (r) => r['имя'], last: 'На сайте должен остаться хотя бы один врач',
      fields: [
        { k: 'фото', label: 'Фото', type: 'photo' },
        { k: 'имя', label: 'Имя и фамилия', req: 'Впишите имя врача' },
        { k: 'специальность_ru', label: 'Специальность по-русски' },
        { k: 'специальность_kk', label: 'Специальность по-казахски', hint: KK_HINT },
        { k: 'стаж_лет', label: 'Стаж, лет', type: 'num', hint: 'Пустое поле на сайте не показывается' },
        { k: 'филиал_ru', label: 'Где принимает', type: 'places' }] },
    promos: { tab: 'Акции', add: 'Добавить акцию', one: 'Акция', name: (r) => r['текст_ru'] || r['текст_kk'],
      hint: 'На сайте видна одна акция: первая включённая, у которой не прошёл срок.',
      fields: [
        { k: 'текст_ru', label: 'Текст по-русски', type: 'area', req: 'Впишите текст акции' },
        { k: 'текст_kk', label: 'Текст по-казахски', type: 'area', hint: KK_HINT },
        { k: 'до', label: 'Действует до', type: 'date', hint: 'После этого дня акция сама исчезнет с сайта. Пусто — без срока' }] },
    branches: { tab: 'Филиалы', add: 'Добавить филиал', one: 'Филиал', name: (r) => r['филиал_ru'] || r['филиал_kk'], last: 'На сайте должен остаться хотя бы один филиал',
      fields: [
        { k: 'филиал_ru', label: 'Название филиала', req: 'Впишите название филиала', half: 1 },
        { k: 'филиал_kk', label: 'По-казахски', half: 1 },
        { k: 'город_ru', label: 'Город', req: 'Впишите город', half: 1 },
        { k: 'город_kk', label: 'По-казахски', half: 1 },
        { k: 'адрес_ru', label: 'Адрес по-русски' },
        { k: 'адрес_kk', label: 'Адрес по-казахски' },
        { k: 'часы_ru', label: 'Часы работы по-русски', hint: 'Например: Ежедневно 9:00–21:00' },
        { k: 'часы_kk', label: 'Часы работы по-казахски' },
        { k: 'телефон', label: 'Телефон', type: 'tel' },
        { k: 'whatsapp', label: 'WhatsApp для записи', type: 'tel', hint: 'Сюда придут заявки этого филиала. Пусто — на общий номер клиники' },
        { k: 'точка', label: 'Точка на карте', type: 'point', more: 1, hint: 'Два числа через запятую: в Google Картах нажмите на здание правой кнопкой и скопируйте их' },
        { k: '2гис', label: 'Ссылка на филиал в 2ГИС', type: 'gis', more: 1 }] }
  };
  const KEYS = Object.keys(TABS);

  /* ---------- Данные: S — то, что правим; base — то, что сохранено ---------- */
  const S = {}, base = {}, rev = {};
  let uid = 0, tab = 'services', find = '', pass = '';
  const clean = (key, r) => {
    const o = { _id: ++uid, _row: r._row };
    COLS[key].forEach((c) => { o[c] = String(r[c] == null ? '' : r[c]).trim(); });
    o['показывать'] = D.isShown(o['показывать']) ? 'да' : 'нет';
    if (key === 'services') { const n = D.toNum(o['цена_от']); o['цена_от'] = n === null ? '' : String(n); o['категория'] = low(o['категория']) || 'другое'; }
    return o;
  };
  const setBase = (key, rows) => { S[key] = rows.map((r) => clean(key, r)); base[key] = S[key].map((r) => ({ ...r })); };
  const on = (r) => r['показывать'] !== 'нет';
  const same = (key, a, b) => COLS[key].every((c) => a[c] === b[c]);
  const changes = (key) => {
    const was = new Map(base[key].map((r) => [r._id, r])), ids = new Set(S[key].map((r) => r._id));
    const n = S[key].filter((r) => !was.has(r._id) || !same(key, r, was.get(r._id))).length + base[key].filter((r) => !ids.has(r._id)).length;
    // ничего не поменялось, кроме порядка
    return n || (S[key].map((r) => r._id).join() !== base[key].map((r) => r._id).join() ? 1 : 0);
  };
  const total = () => KEYS.reduce((n, k) => n + changes(k), 0);
  const baseRow = (key, r) => base[key].find((b) => b._id === r._id);

  const api = async (body) => {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 40000);
    try {
      // без заголовка JSON: иначе браузер шлёт предварительный запрос, а скрипты Google на него не отвечают
      const r = await fetch(API, { method: 'POST', body: JSON.stringify({ key: pass, ...body }), signal: ctrl.signal });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || 'server');
      return d;
    } finally { clearTimeout(t); }
  };
  const errText = (e) => ({
    key: 'Кодовое слово не подошло',
    changed: 'Таблицу только что изменил кто-то другой. Загрузите свежие данные и повторите правку',
    setup: 'В скрипте Google ещё не задано кодовое слово'
  }[e && e.message] || 'Нет связи с таблицей. Проверьте интернет и попробуйте ещё раз');

  const fromSite = async (key) => {
    const saved = store.get(draftKey(key));
    if (saved !== null) return D.parseCSV(saved);
    if (key === 'promos' && CLIENT.promo === false) return [];       // условную акцию эта клиника не показывает
    if (key === 'branches' && CLIENT.branches && !(CLIENT.sheets || {}).branches) return D.parseCSV(CLIENT.branches);
    const url = { ...CFG.sheets, ...(CLIENT.sheets || {}) }[key];
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const text = await (await fetch(url, { signal: ctrl.signal, cache: 'no-cache' })).text();
      const rows = /^\s*</.test(text) ? [] : D.parseCSV(text);
      if (rows.length) return rows;
    } catch (e) { /* нет сети — берём запасные */ } finally { clearTimeout(t); }
    return D.parseCSV(store.get('smiled:' + key) || FALLBACK[key]);
  };

  const load = async () => {
    stateEl.hidden = false;
    stateEl.textContent = 'Загружаем данные сайта…';
    if (API) {
      const d = await api({ action: 'list' });
      KEYS.forEach((k) => { const s = d.sheets[k] || { rows: [], rev: '' }; rev[k] = s.rev; setBase(k, s.rows); });
    } else {
      const all = await Promise.all(KEYS.map(fromSite));
      KEYS.forEach((k, i) => setBase(k, all[i]));
    }
    stateEl.hidden = true;
    $('#app').hidden = false;
    $('#demoNote').hidden = !!API;
    $('#exitBtn').hidden = !API;
    drawTabs(); draw();
  };

  /* ---------- Рисуем ---------- */
  const panel = $('#panel');
  const drawTabs = () => {
    $('#tabs').innerHTML = KEYS.map((k) => `<button type="button" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="panel" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}">${TABS[k].tab}</button>`).join('');
    panel.setAttribute('aria-labelledby', 'tab-' + tab);
  };
  const sw = (r, name) => `<button class="switch" type="button" role="switch" aria-checked="${on(r)}" data-switch="${r._id}" aria-label="Показывать на сайте: ${esc(name)}"><i></i></button>`;
  const face = (r) => {
    const p = D.photoSrc(r['фото']), art = /^art-(\d+)$/.exec(p);
    return `<span class="ava" aria-hidden="true">${art ? D.portrait(+art[1]) : p ? `<img src="${esc(p)}" alt="" referrerpolicy="no-referrer" />` : esc((r['имя'] || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase())}</span>`;
  };
  const mine = (r) => {   // филиалы врача, которые есть на сайте
    const p = low(r['филиал_ru']).split(/[,;\n]/).map(low);
    return S.branches.filter((b) => p.includes(low(b['филиал_ru'])) || (b['филиал_kk'] && p.includes(low(b['филиал_kk']))));
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const rowHtml = (key, r) => {
    const name = TABS[key].name(r) || 'Без названия';
    let main = `<span><b>${esc(name)}</b><small class="row__edit">Изменить</small></span>`, extra = '';
    if (key === 'services') {
      const b = baseRow(key, r);
      extra = `<span class="price${!b || b['цена_от'] !== r['цена_от'] ? ' is-dirty' : ''}"><input inputmode="numeric" autocomplete="off" maxlength="12" data-price="${r._id}" value="${r['цена_от'] === '' ? '' : fmt(r['цена_от'])}"${r['цена_от'] === '' ? ' aria-invalid="true"' : ''} aria-label="Цена: ${esc(name)}" /></span>`;
    }
    if (key === 'doctors') main = `${face(r)}<span><b>${esc(name)}</b><small>${esc(r['специальность_ru'] || r['специальность_kk'])}${S.branches.length > 1 ? ` · ${esc(mine(r).map((b) => b['филиал_ru']).join(', ') || 'все филиалы')}` : ''}</small><small class="row__edit">Изменить</small></span>`;
    if (key === 'branches') main = `<span><b>${esc(name)}</b><small>${esc([r['город_ru'], r['адрес_ru']].filter(Boolean).join(', '))}</small><small>${esc([r['часы_ru'], r['телефон']].filter(Boolean).join(' · '))}</small><small class="row__edit">Изменить</small></span>`;
    if (key === 'promos') {
      const until = D.parseDate(r['до']), past = until && until < new Date();
      const live = S.promos.find((p) => on(p) && !(D.parseDate(p['до']) < new Date() && D.parseDate(p['до'])));
      const st = !on(r) ? 'Выключена' : past ? 'Срок прошёл' : live === r ? 'Показывается' : 'Ждёт своей очереди';
      main = `<span><b>${esc(name)}</b><small>${r['до'] ? 'До ' + esc(r['до']) : 'Без срока'}</small><span class="tag${live === r ? ' tag--on' : ''}">${st}</span><small class="row__edit">Изменить</small></span>`;
    }
    return `<div class="row${on(r) ? '' : ' is-off'}${baseRow(key, r) ? '' : ' is-new'}"><button class="row__main" type="button" data-edit="${r._id}">${main}</button>${extra}${sw(r, name)}</div>`;
  };
  const drawList = () => {
    const t = TABS[tab], list = $('#list');
    let rows = S[tab];
    if (tab === 'services' && find) rows = rows.filter((r) => low(r['услуга_ru'] + ' ' + r['услуга_kk']).includes(low(find)));
    if (!rows.length) { list.innerHTML = `<p class="state">${find && tab === 'services' ? 'Такой услуги нет. Проверьте слово в поиске.' : `Пока пусто. Нажмите «${t.add}».`}</p>`; return; }
    if (tab !== 'services') { list.innerHTML = `<div class="card">${rows.map((r) => rowHtml(tab, r)).join('')}</div>`; return; }
    list.innerHTML = [...new Set(rows.map((r) => r['категория']))].map((c) => `<section class="group"><h2>${esc(cap(c))}</h2><div class="card">${rows.filter((r) => r['категория'] === c).map((r) => rowHtml(tab, r)).join('')}</div></section>`).join('');
  };
  const draw = () => {
    const t = TABS[tab];
    panel.innerHTML = `<div class="head">
      ${tab === 'services' ? `<input type="search" id="find" placeholder="Найти услугу" aria-label="Найти услугу" value="${esc(find)}" /><button class="btn btn--line" type="button" id="bulkBtn">Изменить цены на %</button>` : ''}
      <button class="btn btn--main" type="button" id="addBtn">${t.add}</button></div>
      ${t.hint ? `<p class="hint">${t.hint}</p>` : ''}<div id="list"></div>`;
    drawList(); drawBar();
  };
  const bar = $('#bar');
  const drawBar = () => {
    const n = total();
    if (n) $('#barText').textContent = `${n} ${plural(n, 'изменение', 'изменения', 'изменений')}`;
    bar.classList.toggle('is-on', n > 0);
    bar.inert = !n;
    bar.setAttribute('aria-hidden', String(!n));
    $('#resetBtn').hidden = !!API || !KEYS.some((k) => store.get(draftKey(k)) !== null);
  };

  let toastTimer;
  const toast = (html, ms = 5000) => {
    const el = $('#toast');
    el.innerHTML = html; el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), ms);
  };

  /* ---------- Список: цены, выключатели, вкладки ---------- */
  const byId = (id) => S[tab].find((r) => r._id === +id);
  panel.addEventListener('input', (e) => {
    if (e.target.id === 'find') { find = e.target.value; drawList(); return; }
    const id = e.target.dataset.price;
    if (!id) return;
    const r = byId(id), n = e.target.value.replace(/\D/g, '').slice(0, 9);
    r['цена_от'] = n === '' ? '' : String(+n);
    const b = baseRow('services', r);
    e.target.closest('.price').classList.toggle('is-dirty', !b || b['цена_от'] !== r['цена_от']);
    e.target.setAttribute('aria-invalid', String(n === ''));
    drawBar();
  });
  panel.addEventListener('focusin', (e) => { if (e.target.dataset.price) e.target.select(); });
  // нажатие мышью или пальцем снимает выделение — выделяем ещё раз, чтобы новая цена заменила старую
  let fresh = null;
  panel.addEventListener('pointerdown', (e) => { fresh = e.target.dataset.price && e.target !== document.activeElement ? e.target : null; });
  panel.addEventListener('click', (e) => { const el = fresh; fresh = null; if (el && e.target === el) setTimeout(() => el.select(), 0); });
  panel.addEventListener('focusout', (e) => { if (e.target.dataset.price) { const v = byId(e.target.dataset.price); if (v) e.target.value = v['цена_от'] === '' ? '' : fmt(v['цена_от']); } });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.price) e.target.blur(); });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.switch) {
      const r = byId(b.dataset.switch);
      r['показывать'] = on(r) ? 'нет' : 'да';
      b.setAttribute('aria-checked', String(on(r)));
      b.closest('.row').classList.toggle('is-off', !on(r));
      if (tab === 'promos') { drawList(); $(`[data-switch="${r._id}"]`).focus(); }
      drawBar();
    } else if (b.dataset.edit) edit(byId(b.dataset.edit));
    else if (b.id === 'addBtn') edit(null);
    else if (b.id === 'bulkBtn') bulk();
  });
  const setTab = (k) => { tab = k; find = ''; drawTabs(); draw(); if ($('#tabs').getBoundingClientRect().top <= 0) window.scrollTo(0, $('#app').offsetTop); };
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { setTab(b.dataset.tab); $('#tab-' + tab).focus({ preventScroll: true }); } });
  $('#tabs').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    setTab(KEYS[(KEYS.indexOf(tab) + step + KEYS.length) % KEYS.length]);
    $('#tab-' + tab).focus({ preventScroll: true });
  });

  /* ---------- Окно: правка, проценты, подтверждение ---------- */
  const sheet = $('#sheet');
  const openSheet = (html) => { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; };
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) sheet.close(); });
  const foot = (yes, no = 'Отмена') => `<div class="sheet__foot"><button class="btn btn--line" type="button" data-close>${no}</button><button class="btn btn--main" type="submit">${yes}</button></div>`;
  const ask = (title, text, yes, fn) => {
    openSheet(`<form novalidate><h2 id="sheetTitle">${title}</h2><p>${text}</p>${foot(yes)}</form>`);
    $('form', sheet).onsubmit = (e) => { e.preventDefault(); sheet.close(); fn(); };
  };

  const isoDate = (v) => { const d = D.parseDate(v); return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };
  const fieldHtml = (f, r) => {
    const id = 'f-' + COLS[tab].indexOf(f.k), v = r[f.k] || '';
    const attrs = `id="${id}" name="${esc(f.k)}" aria-describedby="${id}-e"`;
    const tail = `${f.hint ? `<small>${f.hint}</small>` : ''}<span class="err" id="${id}-e" role="alert"></span>`;
    if (f.type === 'photo') return `<div class="field"><span>${f.label}</span><div class="photo"><span id="photoBox">${face(r)}</span><div><button class="btn btn--line" type="button" id="photoBtn">Выбрать фото</button><button class="btn btn--line" type="button" id="photoDel"${v ? '' : ' hidden'}>Убрать</button><input type="file" id="photoFile" accept="image/*" hidden /></div></div><span class="err" id="${id}-e" role="alert"></span></div>`;
    if (f.type === 'places') {
      if (S.branches.length < 2) return '';
      const has = mine(r);
      return `<fieldset class="field"><legend>${f.label}</legend><small>Ничего не выбрано — принимает во всех филиалах</small><div class="chips">${S.branches.map((b) => `<label><input type="checkbox" name="place" value="${esc(b['филиал_ru'])}"${has.includes(b) ? ' checked' : ''} /><span>${esc(b['филиал_ru'])}</span></label>`).join('')}</div></fieldset>`;
    }
    if (f.type === 'cat') {
      const cats = [...new Set(S.services.map((s) => s['категория']))];
      return `<label class="field"><span>${f.label}</span><select ${attrs}>${cats.map((c) => `<option value="${esc(c)}"${c === v ? ' selected' : ''}>${esc(cap(c))}</option>`).join('')}<option value="+">Новый раздел…</option></select></label>
        <label class="field" id="newCat" hidden><span>Название нового раздела</span><input name="newcat" maxlength="40" /><span class="err" id="newcat-e" role="alert"></span></label>`;
    }
    const input = f.type === 'area' ? `<textarea ${attrs} maxlength="160">${esc(v)}</textarea>`
      : f.type === 'date' ? `<input type="date" ${attrs} value="${isoDate(v)}" />`
      : f.type === 'price' || f.type === 'num' ? `<input inputmode="numeric" autocomplete="off" maxlength="12" ${attrs} value="${esc(f.type === 'price' && v !== '' ? fmt(v) : v)}" />`
      : `<input ${f.type === 'tel' ? 'type="tel" ' : ''}autocomplete="off" maxlength="${f.type === 'gis' ? 300 : 120}" ${attrs} value="${esc(v)}" />`;
    return `<label class="field"><span>${f.label}</span>${input}${tail}</label>`;
  };

  const edit = (row) => {
    const key = tab, t = TABS[key], isNew = !row;
    const r = row ? { ...row } : clean(key, key === 'services' ? { 'категория': (S.services[0] || {})['категория'] } : key === 'branches' ? { 'город_ru': (S.branches[0] || {})['город_ru'], 'город_kk': (S.branches[0] || {})['город_kk'] } : {});
    const half = t.fields.filter((f) => f.half), more = t.fields.filter((f) => f.more), rest = t.fields.filter((f) => !f.half && !f.more);
    openSheet(`<form novalidate><h2 id="sheetTitle">${isNew ? t.add : esc(t.name(row) || t.one)}</h2>
      ${half.length ? `<div class="two">${half.map((f) => fieldHtml(f, r)).join('')}</div>` : ''}
      ${rest.map((f) => fieldHtml(f, r)).join('')}
      ${more.length ? `<details><summary>Карта и 2ГИС</summary><div>${more.map((f) => fieldHtml(f, r)).join('')}</div></details>` : ''}
      ${isNew ? '' : `<div class="sheet__more"><button class="btn btn--line" type="button" data-move="-1">Выше в списке</button><button class="btn btn--line" type="button" data-move="1">Ниже</button><button class="btn btn--bad" type="button" id="delBtn">Удалить</button></div>`}
      ${foot('Готово')}</form>`);
    const form = $('form', sheet);
    const fail = (id, text) => {
      const e = document.getElementById(id); e.textContent = text;
      const inp = e.parentElement.querySelector('input, textarea, select');
      const d = e.closest('details'); if (d) d.open = true;
      if (inp) { inp.setAttribute('aria-invalid', 'true'); if (!form.querySelector('[data-first]')) { inp.dataset.first = 1; inp.focus(); } }
    };

    let busy = false;
    if (key === 'doctors') {
      const show = () => { $('#photoBox').innerHTML = face(r); $('#photoDel').hidden = !r['фото']; };
      const err = $('#f-4-e');
      $('#photoBtn').onclick = () => $('#photoFile').click();
      $('#photoDel').onclick = () => { r['фото'] = ''; show(); };
      $('#photoFile').onchange = async (e) => {
        const file = e.target.files[0]; e.target.value = '';
        if (!file) return;
        const btn = $('#photoBtn');
        err.textContent = ''; busy = true; btn.disabled = true; btn.textContent = 'Загружаем…';
        try {
          const data = await shrink(file);
          r['фото'] = API ? `https://drive.google.com/file/d/${(await api({ action: 'photo', name: form.elements['имя'].value, data: data.split(',')[1] })).id}/view` : data;
          if (sheet.contains(form)) show();
        } catch (x) { err.textContent = x.message === 'image' ? 'Этот файл не открылся как фото. Выберите JPG или PNG' : errText(x); }
        busy = false; btn.disabled = false; btn.textContent = 'Выбрать фото';
      };
    }
    if (key === 'services') form.elements['категория'].onchange = (e) => { $('#newCat').hidden = e.target.value !== '+'; if (e.target.value === '+') form.elements.newcat.focus(); };

    form.onclick = (e) => {
      const m = e.target.closest('[data-move]');
      if (m) {
        const list = S[key], peers = key === 'services' ? list.filter((x) => x['категория'] === row['категория']) : list;
        const to = peers[peers.indexOf(row) + +m.dataset.move];
        if (!to) { toast(+m.dataset.move < 0 ? 'Уже первый в списке' : 'Уже последний в списке', 2000); return; }
        const a = list.indexOf(row), b = list.indexOf(to);
        [list[a], list[b]] = [list[b], list[a]];
        drawList(); drawBar(); toast('Переставлено', 1500);
      }
      if (e.target.id === 'delBtn') {
        const i = S[key].indexOf(row);
        S[key].splice(i, 1); sheet.close(); draw();
        toast(`Удалено: ${esc(t.name(row))}<button type="button" id="undel">Вернуть</button>`, 8000);
        $('#undel').onclick = () => { S[key].splice(i, 0, row); if (tab === key) draw(); else drawBar(); $('#toast').classList.remove('is-on'); };
      }
    };
    form.oninput = (e) => {   // начал исправлять — ошибка гаснет
      const er = document.getElementById(e.target.name === 'newcat' ? 'newcat-e' : e.target.id + '-e');
      if (er) er.textContent = '';
      e.target.removeAttribute('aria-invalid');
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      if (busy) return;
      form.querySelectorAll('.err').forEach((x) => { x.textContent = ''; });
      form.querySelectorAll('[aria-invalid]').forEach((x) => { x.removeAttribute('aria-invalid'); delete x.dataset.first; });
      let ok = true;
      const no = (id, text) => { ok = false; fail(id + '-e', text); };
      t.fields.forEach((f) => {
        const el = form.elements[f.k], id = 'f-' + COLS[key].indexOf(f.k);
        if (f.type === 'places') { if (form.querySelector('[name="place"]')) { const was = mine(r).map((b) => b['филиал_ru']).join(', '), now = [...form.querySelectorAll('[name="place"]:checked')].map((x) => x.value).join(', '); if (was !== now) r[f.k] = now; } return; }
        if (!el || f.type === 'photo') return;
        let v = el.value.replace(/\s+/g, ' ').trim();
        if (f.req && !v) return no(id, f.req);
        if (f.type === 'cat' && v === '+') { v = low(form.elements.newcat.value).replace(/\s+/g, ' '); if (!v) return no('newcat', 'Впишите название раздела'); }
        if (f.type === 'price') { v = v.replace(/\D/g, '').slice(0, 9); if (!v) return no(id, 'Впишите цену цифрами'); v = String(+v); }
        if (f.type === 'num' && v) { v = v.replace(/\D/g, ''); if (!v || +v > 70) return no(id, 'Впишите число лет, например 9'); v = String(+v); }
        if (f.type === 'date' && v) v = v.split('-').reverse().join('.');
        if (f.type === 'tel' && v && !/^(7|8)\d{10}$|^\d{10}$/.test(v.replace(/\D/g, ''))) return no(id, 'В номере должно быть 11 цифр: +7 7xx xxx xx xx');
        if (f.type === 'point' && v && !D.parsePoint(v)) return no(id, 'Нужны два числа, например 51.1250, 71.4920');
        if (f.type === 'gis' && v && !D.gisLink(v)) return no(id, 'Нужна ссылка на филиал вида 2gis.kz/astana/firm/…');
        r[f.k] = v;
      });
      if (!ok) return;
      if (key === 'branches') {
        if (S.branches.some((b) => b._id !== r._id && low(b['филиал_ru']) === low(r['филиал_ru']) && low(b['город_ru']) === low(r['город_ru']))) return fail('f-2-e', 'Такой филиал уже есть');
        // переименовали филиал — у врачей меняем тоже
        if (row && row['филиал_ru'] !== r['филиал_ru']) S.doctors.forEach((doc) => { if (mine(doc).includes(row)) doc['филиал_ru'] = doc['филиал_ru'].split(/[,;\n]/).map((p) => ([low(row['филиал_ru']), low(row['филиал_kk'])].includes(low(p)) ? r['филиал_ru'] : p.trim())).join(', '); });
      }
      if (row) Object.assign(row, r); else S[key].push(r);
      find = ''; sheet.close(); draw();
      const back = $(`[data-edit="${r._id}"]`); if (back) back.focus({ preventScroll: true });
      if (isNew) { const el = $(`[data-edit="${r._id}"]`); if (el) el.scrollIntoView({ block: 'center' }); }
    };
  };

  // фото: квадрат 480×480, лицо обычно в верхней части — вертикальный снимок режем ближе к верху
  const shrink = (file) => new Promise((done, bad) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('image')); };
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h), c = document.createElement('canvas');
      c.width = c.height = 480;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 480, 480);
      x.drawImage(img, (w - s) / 2, h > w ? (h - s) * 0.2 : 0, s, s, 0, 0, 480, 480);
      URL.revokeObjectURL(url); done(c.toDataURL('image/jpeg', 0.84));
    };
    img.src = url;
  });

  const bulk = () => {
    const cats = [...new Set(S.services.map((s) => s['категория']))];
    openSheet(`<form novalidate><h2 id="sheetTitle">Изменить цены на процент</h2>
      <div class="two two--stack"><label class="field"><span>На сколько процентов</span><input id="pc" type="text" inputmode="text" value="10" maxlength="4" aria-describedby="pc-e" /><small>Чтобы снизить, поставьте минус: -10</small></label>
      <label class="field"><span>Где</span><select id="pcCat"><option value="">Во всех разделах</option>${cats.map((c) => `<option value="${esc(c)}">${esc(cap(c))}</option>`).join('')}</select></label></div>
      <p class="err" id="pc-e" role="alert"></p><p class="preview" id="pcView"></p>${foot('Применить')}</form>`);
    const pc = $('#pc'), pick = () => S.services.filter((s) => +s['цена_от'] > 0 && (!$('#pcCat').value || s['категория'] === $('#pcCat').value));
    const val = () => { const n = Number(pc.value.replace(',', '.').replace(/[–—−]/, '-').replace('%', '').trim()); return n && n >= -90 && n <= 200 ? n : null; };
    const next = (s, p) => String(Math.max(100, Math.round(+s['цена_от'] * (1 + p / 100) / 100) * 100));
    const view = () => { const p = val(), l = pick(); $('#pc-e').textContent = ''; $('#pcView').textContent = p === null || !l.length ? 'Впишите процент от -90 до 200' : `${TABS.services.name(l[0])}: ${fmt(l[0]['цена_от'])} → ${fmt(next(l[0], p))} ₸. Всего ${l.length} ${plural(l.length, 'цена', 'цены', 'цен')}, округлим до сотен.`; };
    pc.oninput = view; $('#pcCat').onchange = view; view();
    $('form', sheet).onsubmit = (e) => {
      e.preventDefault();
      const p = val();
      if (p === null) { $('#pc-e').textContent = 'Впишите процент числом, например 10'; pc.focus(); return; }
      pick().forEach((s) => { s['цена_от'] = next(s, p); });
      sheet.close(); draw(); toast('Проверьте цены и нажмите «Сохранить»');
    };
  };

  /* ---------- Сохранить / отменить ---------- */
  $('#undoBtn').onclick = () => ask('Отменить все правки?', 'Вернётся то, что было сохранено в последний раз.', 'Отменить правки', () => {
    KEYS.forEach((k) => { S[k] = base[k].map((r) => ({ ...r })); });
    draw();
  });
  $('#saveBtn').onclick = async () => {
    const bad = S.services.find((r) => r['цена_от'] === '');
    if (bad) { if (tab !== 'services' || find) setTab('services'); $(`[data-price="${bad._id}"]`).focus(); toast(`Впишите цену: ${esc(TABS.services.name(bad))}`); return; }
    const empty = KEYS.find((k) => TABS[k].last && !S[k].some(on));
    if (empty) { if (tab !== empty) setTab(empty); toast(TABS[empty].last); return; }
    const btn = $('#saveBtn'), lock = (v) => { btn.disabled = v; btn.textContent = v ? 'Сохраняем…' : 'Сохранить'; $('#undoBtn').disabled = v; panel.inert = v; $('#tabs').inert = v; };
    lock(true);
    try {
      for (const k of KEYS.filter(changes)) {
        if (API) {
          const d = await api({ action: 'save', sheet: k, rev: rev[k], rows: S[k].map(({ _id, ...r }) => r) });
          rev[k] = d.rev; setBase(k, d.rows);
        } else {
          store.set(draftKey(k), D.toCSV(COLS[k], S[k]));
          base[k] = S[k].map((r) => ({ ...r }));
        }
      }
      toast(API ? 'Сохранено. На сайте появится примерно через 5 минут' : `Сохранено, на сайте уже видно<a href="${site.href}" target="_blank" rel="noopener">Посмотреть</a>`, 7000);
    } catch (e) {
      toast(API ? errText(e) : 'Не хватило места в браузере. Уберите часть фото и сохраните ещё раз', 12000);
      if (e.message === 'changed') {
        $('#toast').insertAdjacentHTML('beforeend', '<button type="button">Загрузить</button>');
        $('#toast button').onclick = () => { $('#toast').classList.remove('is-on'); load().catch((x) => toast(errText(x))); };
      }
    }
    lock(false); draw();
  };
  $('#resetBtn').onclick = () => ask('Вернуть сайт как было?', 'Все правки, сделанные в режиме показа, сотрутся.', 'Вернуть', () => { KEYS.forEach((k) => store.del(draftKey(k))); KEYS.forEach((k) => { base[k] = S[k]; }); location.reload(); });
  window.addEventListener('beforeunload', (e) => { if (S.branches && total()) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Вход ---------- */
  const login = $('#login');
  const enter = async (fromForm) => {
    try { await load(); login.hidden = true; if (API) store.set(PASS, pass); } catch (e) {
      if (e.message === 'key' || fromForm) {
        store.del(PASS); stateEl.hidden = true; login.hidden = false;
        $('#keyErr').textContent = fromForm ? errText(e) : ''; $('#keyInput').focus();
      } else {
        stateEl.innerHTML = `${errText(e)}<br /><button class="btn btn--line" type="button">Попробовать ещё раз</button>`;
        $('button', stateEl).onclick = () => enter();
      }
    }
  };
  login.onsubmit = async (e) => {
    e.preventDefault();
    pass = $('#keyInput').value.trim();
    if (!pass) { $('#keyErr').textContent = 'Впишите кодовое слово'; return; }
    const b = $('#loginBtn'); b.disabled = true; b.textContent = 'Проверяем…'; $('#keyErr').textContent = '';
    await enter(true);
    b.disabled = false; b.textContent = 'Войти';
  };
  $('#exitBtn').onclick = () => { store.del(PASS); location.reload(); };
  pass = API ? store.get(PASS) || '' : '';
  if (API && !pass) { stateEl.hidden = true; login.hidden = false; } else enter();
})();
