/* =====================================================================
   ОБЩЕЕ ДЛЯ САЙТА И АДМИНКИ: чтение таблицы (CSV) и нарисованные портреты.
   Подключается до script.js и до admin.js.
   ===================================================================== */
window.DENTAL = (() => {
  // Заголовки в таблице написаны по-человечески («Цена от, ₸»), а коду нужны короткие имена.
  // Старые имена (услуга_ru, цена_от…) тоже понимаем.
  const colKey = (h) => {
    const s = h.trim().toLowerCase();
    const l = /каз|kk|kz|қаз/.test(s) ? '_kk' : '_ru';
    if (/^категор/.test(s)) return 'категория';
    if (/^услуг/.test(s)) return 'услуга' + l;
    if (/^цена/.test(s)) return 'цена_от';
    if (/^показ/.test(s)) return 'показывать';
    if (/^имя/.test(s)) return 'имя';
    if (/^специальн/.test(s)) return 'специальность' + l;
    if (/^стаж/.test(s)) return 'стаж_лет';
    if (/^фото/.test(s)) return 'фото';
    if (/^текст/.test(s)) return 'текст' + l;
    if (/^(до|действует)/.test(s)) return 'до';
    if (/^город/.test(s)) return 'город' + l;
    if (/^филиал/.test(s)) return 'филиал' + l;
    if (/^адрес/.test(s)) return 'адрес' + l;
    if (/^часы/.test(s)) return 'часы' + l;
    if (/^телефон/.test(s)) return 'телефон';
    if (/^(whats|ватс)/.test(s)) return 'whatsapp';
    if (/^(точка|карта|координат)/.test(s)) return 'точка';
    if (/^2\s*(гис|gis)|^(отзыв|пікір)/.test(s)) return '2гис';
    if (/^(раздел|бөлім)/.test(s)) return 'раздел';
    if (/^(после|кейін)/.test(s)) return 'после';
    if (/^(подпис|жазу)/.test(s)) return 'подпись' + l;
    return s;
  };
  const parseCSV = (text) => {
    const rows = [];
    let row = [], cell = '', q = false;
    text = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const clean = rows.filter((r) => r.some((x) => x.trim() !== ''));
    if (clean.length < 2) return [];
    const head = clean[0].map(colKey);
    return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  };
  // пустая клетка = показывать; прятать только явным «нет»
  const isShown = (v) => !/^(false|нет|жоқ|no|0)$/i.test(String(v || '').trim());
  // «18 000», «18,000», «18 000,00 ₸», «от 18000», «25 000 – 30 000» (берём первое), «бесплатно»
  const toNum = (v) => {
    const t = String(v || '').replace(/[\s\u00a0\u202f]/g, '');
    const m = t.match(/\d[\d.,]*/);
    if (!m) return /бесплат|тегін/i.test(t) ? 0 : null;
    return Number(m[0].replace(/[.,]+$/, '').replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''));
  };
  const parseDate = (v) => {
    const s = String(v || '').trim();
    let m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], 23, 59, 59);
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59);
    return null;
  };

  // Фото врача: art-1…4, img/…, ссылка на картинку или обычная ссылка «Поделиться» из Google Диска.
  // Ссылка Диска ведёт на страницу, а не на картинку, поэтому достаём номер файла и просим уменьшенную копию.
  const driveId = (v) => {
    const m = /^https?:\/\/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/.exec(v);
    return m ? m[1] : '';
  };
  const photoSrc = (v, w = 400) => {
    const s = String(v || '').trim();
    const id = driveId(s);
    if (id) return `https://lh3.googleusercontent.com/d/${id}=w${w}`;
    // data:image — фото, выбранное в админке в режиме показа
    return /^https?:\/\/|^img\/|^art-[\w-]+$|^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(s) ? s : '';
  };

  // Точка на карте: «51.0966, 71.4262» (так копирует Google Карта) или ссылка 2ГИС (там сначала долгота).
  const parsePoint = (v) => {
    let s = String(v || '').trim();
    try { s = decodeURIComponent(s); } catch (e) {}
    const link = /^https?:/.test(s);
    const m = link ? (s.match(/[?&]m=(\d+\.\d+),(\d+\.\d+)/) || s.match(/(\d+\.\d+),(\d+\.\d+)/)) : s.match(/(\d+\.\d+)[\s,;]+(\d+\.\d+)/);
    if (!m) return null;
    let [lat, lon] = link ? [+m[2], +m[1]] : [+m[1], +m[2]];
    if (lat > 56 && lon < 56) [lat, lon] = [lon, lat];   // широта Казахстана — от 40 до 56
    return { lat, lon };
  };
  // Ссылка на карточку в 2ГИС (или просто её номер) → адрес карточки без лишнего, напр. https://2gis.kz/astana/firm/700…
  const gisLink = (v, slug) => {
    const s = String(v || '').trim();
    const m = s.match(/^https?:\/\/(?:www\.)?(2gis\.[a-z]+)\/(?:kk\/|ru\/)?(?:[a-z_-]+\/)*?([a-z_-]+)\/(?:gallery\/)?firm\/(\d{6,})/i);
    if (m) return `https://${m[1]}/${m[2]}/firm/${m[3]}`;
    const id = s.match(/^(\d{6,})$/);
    return id ? `https://2gis.kz/${slug || 'astana'}/firm/${id[1]}` : '';
  };
  // таблица → текст CSV (так админка хранит правки в режиме показа)
  const toCSV = (cols, rows) => [cols, ...rows.map((r) => cols.map((c) => r[c]))]
    .map((r) => r.map((v) => { const t = String(v == null ? '' : v); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\n');
  const draftKey = (client, key) => `dental-admin:${client}:${key}`;

  /* Нарисованные портреты врачей (в таблице в колонке «фото»: art-1 … art-4).
     Это иллюстрации, а не фото: пока у клиники нет снимков, страница не
     выглядит пустой. Форма и халат берут цвет сайта, поэтому подходят к любой теме. */
  const PORTRAITS = {
    1: { skin: '#f0c4a0', hair: '#2a1c16', style: 'long' },
    2: { skin: '#e3b089', hair: '#1d1512', style: 'short', steth: true },
    3: { skin: '#f3cfb2', hair: '#221915', style: 'bob', glasses: true },
    4: { skin: '#ebbd98', hair: '#3b2a20', style: 'bun' }
  };
  const HAIR = {
    long: {
      back: 'M37 56C35 31 49 27 60 27c12 0 26 4 23 29l3 40c-9 5-43 5-52 0Z',
      front: 'M40 54c-2-17 9-24 20-24 13 0 21 7 20 22-7-8-15-12-25-11-7 1-12 6-15 13Z'
    },
    short: {
      back: '',
      front: 'M40 53c-3-17 7-25 20-25 14 0 22 8 20 24-3-7-8-11-14-12-9-1-17 1-22 5-2 2-3 5-4 8Z'
    },
    bob: {
      back: 'M37 57c-2-25 11-29 23-29s25 4 23 29l1 17c-5 4-11 3-14-1H50c-3 4-9 5-14 1Z',
      front: 'M40 51c0-14 8-21 20-21s20 7 20 21c-6-3-12-4-20-4s-14 1-20 4Z'
    },
    bun: {
      back: 'M51 25a9 9 0 1 0 18 0a9 9 0 1 0-18 0Z',
      front: 'M40 55c-2-16 8-23 20-23s22 7 20 23c-4-9-11-14-20-14s-16 5-20 14Z'
    }
  };
  const portrait = (n) => {
    const p = PORTRAITS[n] || PORTRAITS[1];
    const h = HAIR[p.style];
    return `<svg class="pt" viewBox="0 0 120 120" aria-hidden="true">
      <path class="pt-coat" d="M8 122c2-20 20-31 52-31s50 11 52 31Z"/>
      <path class="pt-scrub" d="M47 91l13 17 13-17Z"/>
      <path class="pt-lapel" d="M47 91l13 17-6 14H42Zm26 0-13 17 6 14h12Z"/>
      ${h.back ? `<path d="${h.back}" fill="${p.hair}"/>` : ''}
      <path d="M52 72h16v20c-4 4-12 4-16 0Z" fill="${p.skin}"/>
      <path d="M52 80c5 3 11 3 16 0v-8H52Z" fill="#000" opacity=".09"/>
      <circle cx="40.5" cy="59" r="4.5" fill="${p.skin}"/>
      <circle cx="79.5" cy="59" r="4.5" fill="${p.skin}"/>
      <ellipse cx="60" cy="56" rx="19.5" ry="22.5" fill="${p.skin}"/>
      <path d="${h.front}" fill="${p.hair}"/>
      <g class="pt-eyes" fill="#2a211c"><circle cx="53" cy="59" r="2"/><circle cx="67" cy="59" r="2"/></g>
      <path d="M49 53.5q4-2 7 0M64 53.5q3-2 7 0" stroke="${p.hair}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="48.5" cy="66" r="3.4" fill="#e8787a" opacity=".22"/>
      <circle cx="71.5" cy="66" r="3.4" fill="#e8787a" opacity=".22"/>
      <path d="M55 68q5 4.5 10 0" stroke="#9a4e3e" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${p.glasses ? '<g stroke="#2a211c" stroke-width="1.4" fill="rgba(255,255,255,.18)"><circle cx="53" cy="59" r="5.6"/><circle cx="67" cy="59" r="5.6"/><path d="M58.6 59h2.8" fill="none"/></g>' : ''}
      ${p.steth ? '<path class="pt-steth" d="M50 92c-6 8-4 18 4 21m16-21c6 8 4 18-4 21" fill="none" stroke-width="2.2" stroke-linecap="round"/><circle class="pt-steth-end" cx="60" cy="114" r="4"/>' : ''}
    </svg>`;
  };

  return { colKey, parseCSV, toCSV, isShown, toNum, parseDate, driveId, photoSrc, parsePoint, gisLink, portrait, draftKey };
})();
