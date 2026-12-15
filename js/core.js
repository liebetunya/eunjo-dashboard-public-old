/*
 * 은조님 대시보드 — 엔진(core)
 * 하는 일: ① 모듈 등록(registerModule) ② 화면 배치·순서 ③ 브라우저 저장(localStorage) ④ JSON 내보내기·가져오기
 * 모듈 파일은 modules/ 폴더에 있고, 각 파일이 Dashboard.registerModule({...}) 를 한 번 부릅니다.
 * 날짜·시각은 한국 시간(Asia/Seoul), 24시간제예요.
 */
(function () {
  'use strict';
  var CFG = window.DASHBOARD_CONFIG || {};
  var STORE_KEY = 'ref-dashboard:v1';
  var registry = {};
  var registryOrder = [];
  var state = null;
  var cleanups = {};
  var editing = false;

  /* ---------- 작은 도구들 ---------- */
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function uid(type) { return type + '-' + Math.random().toString(36).slice(2, 8); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var DOW_KO = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' };
  var DOW_I = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  function seoulParts(d) {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      weekday: 'short', hourCycle: 'h23'
    }).formatToParts(d || new Date());
    var g = { year: '0000', month: '01', day: '01', hour: '00', minute: '00', second: '00', weekday: 'Sun' };
    parts.forEach(function (p) { if (Object.prototype.hasOwnProperty.call(g, p.type)) g[p.type] = p.value; });
    if (g.hour === '24') g.hour = '00';
    return g;
  }
  function today(d) { var g = seoulParts(d || new Date()); return g.year + '-' + g.month + '-' + g.day; }
  function nowHM() { var g = seoulParts(new Date()); return g.hour + ':' + g.minute; }
  function addDays(n) {
    var g = seoulParts(new Date());
    var t = Date.parse(g.year + '-' + g.month + '-' + g.day + 'T12:00:00+09:00') + (Number(n) || 0) * 864e5;
    return today(new Date(t));
  }
  function safeUrl(u) { try { var x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } }
  function won(n) { return (Number(n) || 0).toLocaleString('ko-KR') + '원'; }
  var ICONS = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-1M8 9h5M8 13h5M8 16h3"/>',
    check: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h1m6 0h1m-8 3h1"/>',
    routine: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/><path d="M4 4l2 2M20 4l-2 2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    bot: '<path d="M12 3v3"/><rect x="5" y="6" width="14" height="12" rx="3"/><path d="M9 12h.01M15 12h.01M8 16h8M3 11H5M19 11h2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M16 3.5A7.5 7.5 0 1 0 20.5 15 6.2 6.2 0 0 1 16 3.5z"/>',
    book: '<path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v12.5H8A3 3 0 0 0 5 16.5z"/><path d="M5 4.5v12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    note: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    chart: '<path d="M4 3v17h17M8 15V9m5 6V5m5 10v-4"/>',
    quote: '<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>',
    settings: '<path d="m9 3 1-1h4l1 1 .5 2 2 1.2 2.1-.6 1.4 2.4-.6 1.9v2.3l.6 1.8-1.4 2.5-2.1-.5-2 1.2-.5 2-1 1h-4l-1-1-.5-2-2-1.2-2.1.5L3 13.1l.6-1.8V9L3 7.1l1.4-2.4 2.1.6 2-1.2z"/><circle cx="12" cy="10.5" r="3"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    edit: '<path d="m16 3 5 5-12 12-6 1 1-6zM13 6l5 5"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M6.1 6A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.9 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
    drag: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>',
    external: '<path d="M15 3h6v6M21 3l-9 9M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.grid) + '</svg>'; }
  function toast(msg) { var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200); }

  /* ---------- 모듈 등록 ---------- */
  function registerModule(def) {
    if (!def || !def.id || typeof def.render !== 'function') { console.error('모듈에는 id와 render()가 꼭 필요해요', def); return; }
    if (registry[def.id]) { console.warn('같은 id의 모듈이 이미 있어요: ' + def.id); return; }
    def.title = def.title || def.id;
    def.icon = def.icon || 'grid';
    def.size = def.size || 'half';
    registry[def.id] = def;
    registryOrder.push(def.id);
  }

  /* ---------- 저장 ---------- */
  // config.js 의 modules 목록(on: true 인 것만, 적힌 순서대로)이 처음 화면이에요.
  function defaultState() {
    var prof = CFG.profile || { name: '은조', role: '생활의기준' };
    var s = { version: 1, configVersion: CFG.version || 1, layout: [], data: {}, settings: {}, profile: { name: prof.name, role: prof.role } };
    (CFG.modules || []).forEach(function (m) {
      if (m.on === false || !registry[m.id]) return;
      var u = m.id; s.layout.push({ uid: u, type: m.id, size: m.size || registry[m.id].size });
      if (m.settings) s.settings[u] = JSON.parse(JSON.stringify(m.settings));
    });
    return s;
  }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && Array.isArray(s.layout)) { s = normalize(s); if ((s.configVersion || 1) !== (CFG.version || 1)) { var d = defaultState(); s.layout = d.layout; s.configVersion = d.configVersion; Object.keys(d.settings).forEach(function (k) { s.settings[k] = d.settings[k]; }); } return s; } } catch (e) {}
    return defaultState();
  }
  function normalize(s) {
    s.data = s.data || {}; s.settings = s.settings || {}; s.profile = s.profile || { name: '은조', role: '생활의기준' };
    s.layout = s.layout.filter(function (it) { return it && it.uid && it.type; });
    return s;
  }
  function persist() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { toast('저장 공간이 부족해 저장하지 못했어요'); } renderNextBar(); }

  function moduleData(item) {
    var def = registry[item.type];
    if (!(item.uid in state.data)) state.data[item.uid] = clone(typeof def.defaults === 'function' ? def.defaults() : def.defaults) || {};
    return state.data[item.uid];
  }
  function moduleSettings(item) {
    var def = registry[item.type], s = state.settings[item.uid];
    if (!s) { s = {}; (def.settings || []).forEach(function (f) { if (f.default !== undefined) s[f.key] = f.default; }); state.settings[item.uid] = s; }
    return s;
  }

  /* ---------- 모듈 실행 컨텍스트 ---------- */
  function makeCtx(item, body) {
    var ctx = {
      uid: item.uid, type: item.type, el: body, h: h, icon: icon, toast: toast, today: today, pad: pad, safeUrl: safeUrl, won: won,
      get data() { return moduleData(item); },
      get settings() { return moduleSettings(item); },
      save: function (next) { if (next !== undefined) state.data[item.uid] = next; persist(); renderCard(item); renderMetrics(); },
      saveSettings: function (next) { state.settings[item.uid] = next; persist(); renderCard(item); renderMetrics(); },
      saveQuiet: function (next) { if (next !== undefined) state.data[item.uid] = next; persist(); renderMetrics(); },
      rerender: function () { renderCard(item); },
      refreshMetrics: function () { renderMetrics(); },
      every: function (ms, fn) { var id = setInterval(fn, ms); (cleanups[item.uid] = cleanups[item.uid] || []).push(function () { clearInterval(id); }); return id; },
      onCleanup: function (fn) { (cleanups[item.uid] = cleanups[item.uid] || []).push(fn); },
      openSettings: function () { openSettings(item.uid); }
    };
    return ctx;
  }
  function runCleanups(u) { (cleanups[u] || []).forEach(function (f) { try { f(); } catch (e) {} }); delete cleanups[u]; }

  /* ---------- 화면 ---------- */
  function route() { var m = location.hash.match(/^#\/(home|m|settings)(?:\/([\w-]+))?/); return m ? { page: m[1], uid: m[2] } : { page: 'home' }; }
  function itemTitle(item) { var s = state.settings[item.uid] || {}; return s.title || registry[item.type].title; }

  function navHtml() {
    var r = route();
    var links = '<a class="nav-link ' + (r.page === 'home' ? 'active' : '') + '" href="#/home">' + icon('home') + '<span class="nav-text">대시보드 홈</span><span class="nav-badge">' + state.layout.filter(function (i) { return registry[i.type]; }).length + '</span></a>';
    links += '<div class="nav-group">내 모듈</div>';
    state.layout.forEach(function (item) {
      var def = registry[item.type]; if (!def) return;
      var on = r.page === 'm' && r.uid === item.uid;
      links += '<a class="nav-link nav-mod nav-mod-' + h(item.type) + (on ? ' active' : '') + '" href="#/m/' + h(item.uid) + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(def.icon) + '<span class="nav-text">' + h(itemTitle(item)) + '</span></a>';
    });
    return links;
  }
  function brandHtml() { return '<a class="brand" href="#/home" aria-label="' + h(CFG.siteName || '은조님 대시보드') + ' 홈"><img class="brand-logo" src="assets/logo.png" alt="생활의기준 로고"><span class="brand-name">' + h(CFG.siteName || '은조님 대시보드') + '<small>' + h(CFG.tagline || '생활의기준') + '</small></span></a>'; }


  /* ---------- 상단 '다음 일정' (캘린더 모듈의 일정 · 1분마다 갱신) ---------- */
  function collectCalendarEvents() {
    var t = today(), out = [];
    if (!state) return out;
    state.layout.forEach(function (item) {
      if (item.type !== 'calendar') return;
      var d = state.data[item.uid] || {};
      (d.events || []).forEach(function (e) { out.push({ date: e.date || t, time: e.time || '', title: e.title, uid: item.uid }); });
      (d.ics || []).forEach(function (e) { if (e.date) out.push({ date: e.date, time: e.time || '', title: e.title, uid: item.uid }); });
    });
    return out;
  }
  function eventKey(e) { return e.date + 'T' + (e.time && /^\d{2}:\d{2}$/.test(e.time) ? e.time : '23:59'); }
  function nextEvent() {
    var cur = today() + 'T' + nowHM();
    return collectCalendarEvents().filter(function (e) { return eventKey(e) >= cur; })
      .sort(function (a, b) { return eventKey(a) < eventKey(b) ? -1 : 1; })[0] || null;
  }
  function tomorrow() { var d = new Date(); d.setDate(d.getDate() + 1); return today(d); }
  function whenLabel(e) {
    var day = e.date === today() ? '오늘' : e.date === tomorrow() ? '내일' : (Number(e.date.slice(5, 7)) + '월 ' + Number(e.date.slice(8, 10)) + '일');
    return day + ' ' + (e.time || '종일');
  }
  function relLabel(e) {
    var now = new Date(), t;
    if (e.time && /^\d{2}:\d{2}$/.test(e.time)) {
      var p = e.time.split(':'); t = new Date(e.date + 'T00:00:00'); t.setHours(+p[0], +p[1], 0, 0);
    } else {
      if (e.date === today()) return '오늘 종일';
      t = new Date(e.date + 'T00:00:00');
    }
    var m = Math.round((t - now) / 60000);
    if (m < 0) return '';
    if (m < 1) return '곧 시작';
    if (m < 60) return m + '분 후';
    if (m < 24 * 60) { var hr = Math.floor(m / 60), mm = m % 60; return mm ? hr + '시간 ' + mm + '분 후' : hr + '시간 후'; }
    var days = Math.round(m / 1440);
    return days === 1 ? '내일' : days + '일 후';
  }
  function firstCalendarHref() {
    var it = state && state.layout.find(function (i) { return i.type === 'calendar' && registry[i.type]; });
    return it ? '#/m/' + it.uid : '#/home';
  }
  function nextBarHtml() {
    var ev = nextEvent();
    if (!ev) return icon('calendar') + '<span class="next-bar-label">다음 일정</span><span class="next-bar-empty">예정된 일정이 없어요. 캘린더에 일정을 추가해 보세요.</span>';
    return icon('calendar') + '<span class="next-bar-label">다음 일정</span><span class="next-bar-when">' + h(whenLabel(ev)) + '</span><strong class="next-bar-title">' + h(ev.title) + '</strong><span class="next-bar-rel">' + h(relLabel(ev)) + '</span>';
  }
  function renderNextBar() {
    var el = document.getElementById('next-bar'); if (!el) return;
    var ev = nextEvent();
    el.innerHTML = nextBarHtml();
    el.href = ev ? '#/m/' + ev.uid : firstCalendarHref();
    el.classList.toggle('is-empty', !ev);
  }

  function avatarHtml() {
    return '<img class="avatar" src="assets/profile.webp" width="34" height="34" alt="생활의기준 은조">';
  }
  function shellHtml() {
    var r = route(), p = state.profile;
    var first = function (type) { var it = state.layout.find(function (i) { return i.type === type; }); return it ? '#/m/' + it.uid : '#/home'; };
    var mob = [
      ['#/home', 'home', '홈', r.page === 'home', ''],
      [first('routine'), 'routine', '루틴', r.page === 'm' && /^routine/.test(r.uid || ''), 'routine'],
      [first('todo'), 'check', '할 일', r.page === 'm' && /^todo/.test(r.uid || ''), 'todo']
    ];
    return '<div class="shell">' +
      '<aside class="sidebar" aria-label="주 메뉴">' + brandHtml() +
        '<button class="side-search" data-action="picker">' + icon('search') + '<span>모듈 찾기·추가</span><kbd>⌘K</kbd></button>' +
        '<nav class="nav-list">' + navHtml() + '</nav>' +
        '<div class="sidebar-bottom"><a class="nav-link ' + (r.page === 'settings' ? 'active' : '') + '" href="#/settings">' + icon('settings') + '<span class="nav-text">설정·백업</span></a>' +
          '<div class="profile">' + avatarHtml() + '<div class="profile-copy"><strong>' + h(p.name) + '</strong><small>' + h(p.role) + '</small></div></div></div>' +
      '</aside>' +
      '<div class="workspace"><header class="topbar">' + brandHtml() + '<div class="topbar-right"><a class="profile-mini" href="#/settings">' + avatarHtml() + '</a><button class="icon-btn" data-action="picker" aria-label="모듈 찾기·추가">' + icon('search') + '</button><button class="icon-btn" data-action="edit" aria-label="배치 편집">' + icon('edit') + '</button></div></header>' +
        '<a class="next-bar" id="next-bar" href="#/home" aria-live="polite">' + nextBarHtml() + '</a>' +
        '<main id="main" class="main" tabindex="-1"></main></div>' +
      '<nav class="mobile-nav" aria-label="모바일 메뉴">' +
        mob.map(function (m) {
          var cls = ((m[4] ? 'nav-mod nav-mod-' + m[4] : '') + (m[3] ? ' active' : '')).trim();
          return '<a href="' + m[0] + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + icon(m[1]) + '<span>' + m[2] + '</span></a>';
        }).join('') +
        '<button data-action="picker">' + icon('plus') + '<span>모듈 추가</span></button>' +
        '<a href="#/settings" class="' + (r.page === 'settings' ? 'active' : '') + '">' + icon('settings') + '<span>설정</span></a>' +
      '</nav></div>';
  }

  function cardHtml(item, single) {
    var def = registry[item.type];
    var tools = '<span class="edit-tools">' +
      '<button class="icon-btn" data-action="move-up" data-uid="' + h(item.uid) + '" aria-label="위로" title="위로">' + icon('up') + '</button>' +
      '<button class="icon-btn" data-action="move-down" data-uid="' + h(item.uid) + '" aria-label="아래로" title="아래로">' + icon('down') + '</button>' +
      '<button class="icon-btn" data-action="size" data-uid="' + h(item.uid) + '" aria-label="크기 바꾸기" title="반 칸 / 한 줄 전체">' + icon('expand') + '</button>' +
      '<button class="icon-btn" data-action="remove" data-uid="' + h(item.uid) + '" aria-label="모듈 빼기" title="모듈 빼기">' + icon('trash') + '</button></span>' +
      (def.settings && def.settings.length ? '<button class="icon-btn" data-action="settings" data-uid="' + h(item.uid) + '" aria-label="' + h(itemTitle(item)) + ' 설정" title="설정">' + icon('settings') + '</button>' : '') +
      (single ? '' : '<a class="icon-btn" href="#/m/' + h(item.uid) + '" aria-label="크게 보기" title="크게 보기">' + icon('external') + '</a>');
    return '<section class="card pad mod size-' + (single ? 'full' : h(item.size || def.size)) + '" data-mod="' + h(item.uid) + '" aria-labelledby="t-' + h(item.uid) + '">' +
      '<div class="card-title"><h2 id="t-' + h(item.uid) + '" class="nav-mod nav-mod-' + h(item.type) + '">' + icon(def.icon) + '<span>' + h(itemTitle(item)) + '</span></h2><div class="card-tools">' + tools + '</div></div>' +
      '<div class="mod-body"></div></section>';
  }

  function renderCard(item) {
    var el = document.querySelector('[data-mod="' + item.uid + '"] .mod-body');
    if (!el) return;
    runCleanups(item.uid);
    var def = registry[item.type];
    try { def.render(el, makeCtx(item, el)); }
    catch (e) { console.error(e); el.innerHTML = '<p class="empty">이 모듈을 그리다 오류가 났어요: ' + h(e.message) + '</p>'; }
  }

  function metricsHtml() {
    var tiles = [];
    state.layout.forEach(function (item) {
      var def = registry[item.type]; if (!def || !def.metric || tiles.length >= 4) return;
      try { var m = def.metric(makeCtx(item, null)); if (m) tiles.push('<a class="metric-tile metric-' + h(item.type) + '" href="#/m/' + h(item.uid) + '"><span class="metric-label">' + h(m.label) + '<span class="muted">›</span></span><span class="metric-value">' + h(m.value) + (m.unit ? '<small>' + h(m.unit) + '</small>' : '') + '</span><span class="metric-note">' + h(m.note || '') + '</span></a>'); } catch (e) {}
    });
    return tiles.join('');
  }
  function renderMetrics() { var el = document.querySelector('.metric-strip'); if (el) el.innerHTML = metricsHtml(); }

  function homeHtml() {
    var g = seoulParts(new Date());
    var items = state.layout.filter(function (i) { return registry[i.type]; });
    return '<div class="metric-strip">' + metricsHtml() + '</div>' +
      '<div class="heading"><div><h1>오늘의 대시보드</h1><p>' + Number(g.month) + '월 ' + Number(g.day) + '일 ' + (DOW_KO[g.weekday] || '') + '요일 · 모듈 ' + items.length + '개 · 한국 시간 · 이 브라우저에 저장돼요</p></div>' +
      '<div class="heading-actions"><button class="btn ' + (editing ? 'on' : '') + '" data-action="edit">' + icon('edit') + (editing ? '편집 끝내기' : '배치 편집') + '</button><button class="btn primary" data-action="picker">' + icon('plus') + '모듈 추가</button></div></div>' +
      (editing ? '<p class="data-note" style="margin:-4px 0 12px">카드를 끌어서 옮기거나 ↑ ↓ 버튼으로 순서를 바꾸세요. ⤢ 는 반 칸/한 줄 전체, 🗑 는 빼기예요.</p>' : '') +
      (items.length ? '<div class="grid ' + (editing ? 'editing' : '') + '">' + items.map(function (i) { return cardHtml(i, false); }).join('') + '</div>' : '<div class="empty">아직 모듈이 없어요. <button class="btn primary small" data-action="picker">모듈 추가</button></div>') +
      (CFG.intro ? '<div class="intro">' + CFG.intro + '</div>' : '') +
      footerHtml();
  }
  function footerHtml() { return '<footer class="footer"><span>' + h(CFG.siteName || '은조님 대시보드') + ' · 맨 위는 이번달 점수 · 루틴은 2026.11.28 하루일과 · 뉴스는 아침 합본 브리핑 · 캘린더·책·할 일·봇 진행·구독·메모는 은조님 기록이에요</span><span>내 데이터는 이 기기 브라우저(localStorage)에만 저장 · 한국 시간(Asia/Seoul) · 24시간</span></footer>'; }

  function settingsHtml() {
    var p = state.profile;
    return '<div class="heading"><div><h1>설정·백업</h1><p>화면 배치와 모듈 데이터는 이 브라우저에만 저장돼요. 다른 기기로 옮길 때는 JSON으로 내보내세요.</p></div></div>' +
      '<div class="grid">' +
      '<section class="card pad"><div class="card-title"><h2>' + icon('settings') + '프로필</h2></div><div class="profile settings-profile">' + avatarHtml() + '<div class="profile-copy"><strong>' + h(p.name) + '</strong><small>' + h(p.role) + '</small></div></div><form class="stack" data-form="profile"><label class="small">이름<input type="text" name="name" maxlength="20" value="' + h(p.name) + '"></label><label class="small">한 줄 소개<input type="text" name="role" maxlength="30" value="' + h(p.role) + '"></label><div><button class="btn primary small">저장</button></div></form></section>' +
      '<section class="card pad"><div class="card-title"><h2>' + icon('download') + '백업</h2></div><div class="stack"><button class="btn" data-action="export">' + icon('download') + 'JSON으로 내보내기</button><label class="btn">' + icon('upload') + 'JSON 가져오기<input type="file" accept="application/json,.json" data-action="import" hidden></label><button class="btn danger" data-action="reset">' + icon('trash') + '처음 상태로 되돌리기</button></div><p class="data-note">가져오기를 하면 지금 화면 배치와 데이터가 파일 내용으로 바뀌어요.</p></section>' +
      '<section class="card pad size-full mod"><div class="card-title"><h2>' + icon('info') + '등록된 모듈</h2></div><ul class="list">' + registryOrder.map(function (id) { var d = registry[id]; return '<li>' + icon(d.icon) + '<span class="grow"><strong>' + h(d.title) + '</strong> <span class="chip gray">' + h(id) + '</span><br><span class="small muted">' + h(d.description || '') + '</span></span></li>'; }).join('') + '</ul><p class="data-note">새 모듈 만드는 법은 저장소의 README.md를 보세요.</p></section>' +
      '</div>' + footerHtml();
  }

  function render() {
    Object.keys(cleanups).forEach(runCleanups);
    var app = document.getElementById('app');
    app.innerHTML = shellHtml();
    var main = document.getElementById('main'), r = route();
    if (r.page === 'settings') { main.innerHTML = settingsHtml(); document.title = '설정·백업 · ' + (CFG.siteName || '나의 대시보드'); }
    else if (r.page === 'm') {
      var item = state.layout.find(function (i) { return i.uid === r.uid && registry[i.type]; });
      if (!item) { location.replace('#/home'); return; }
      main.innerHTML = '<div class="heading"><div><a class="text-link" href="#/home">← 대시보드 홈</a></div></div><div class="grid">' + cardHtml(item, true) + '</div>' + footerHtml();
      renderCard(item); document.title = itemTitle(item) + ' · ' + (CFG.siteName || '나의 대시보드');
    } else {
      main.innerHTML = homeHtml(); document.title = CFG.title || '나의 대시보드';
      state.layout.forEach(function (i) { if (registry[i.type]) renderCard(i); });
      bindDrag(main.querySelector('.grid.editing'), '[data-mod]', 'mod');
    }
    renderNextBar();
  }

  /* ---------- 배치 바꾸기 ---------- */
  function move(u, dir) { var i = state.layout.findIndex(function (x) { return x.uid === u; }), j = i + dir; if (i < 0 || j < 0 || j >= state.layout.length) return; var t = state.layout[i]; state.layout[i] = state.layout[j]; state.layout[j] = t; persist(); }
  function moveTo(fromUid, toUid) { var a = state.layout.findIndex(function (x) { return x.uid === fromUid; }), b = state.layout.findIndex(function (x) { return x.uid === toUid; }); if (a < 0 || b < 0 || a === b) return; var it = state.layout.splice(a, 1)[0]; state.layout.splice(b, 0, it); persist(); }
  function addModule(type) {
    var def = registry[type]; if (!def) return;
    var exists = state.layout.some(function (i) { return i.type === type; });
    if (exists && !def.multiple) { toast('이미 추가된 모듈이에요'); return; }
    var u = exists ? uid(type) : type;
    state.layout.push({ uid: u, type: type, size: def.size }); persist(); toast(def.title + ' 모듈을 추가했어요');
  }
  function removeModule(u) {
    var item = state.layout.find(function (i) { return i.uid === u; }); if (!item) return;
    if (!confirm('"' + itemTitle(item) + '" 모듈을 뺄까요? 이 모듈에 적은 내용도 같이 지워져요.')) return false;
    runCleanups(u); state.layout = state.layout.filter(function (i) { return i.uid !== u; }); delete state.data[u]; delete state.settings[u]; persist(); toast('모듈을 뺐어요'); return true;
  }
  function bindDrag(container, sel, kind) {
    if (!container) return;
    var dragUid = null;
    container.querySelectorAll(sel).forEach(function (el) {
      el.setAttribute('draggable', 'true');
      el.addEventListener('dragstart', function (e) { dragUid = el.getAttribute(kind === 'mod' ? 'data-mod' : 'data-layout'); el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragUid); } catch (x) {} });
      el.addEventListener('dragend', function () { el.classList.remove('dragging'); container.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); }); });
      el.addEventListener('dragover', function (e) { e.preventDefault(); el.classList.add('drop-target'); });
      el.addEventListener('dragleave', function () { el.classList.remove('drop-target'); });
      el.addEventListener('drop', function (e) { e.preventDefault(); var to = el.getAttribute(kind === 'mod' ? 'data-mod' : 'data-layout'); if (dragUid && to) { moveTo(dragUid, to); if (kind === 'mod') render(); else { render(); openPicker(); } } });
    });
  }

  /* ---------- 모듈 추가 창 ---------- */
  function openPicker(query) {
    var dlg = document.getElementById('modal'), q = (query || '').trim().toLowerCase();
    var avail = registryOrder.map(function (id) { return registry[id]; }).filter(function (d) { return !q || (d.title + ' ' + d.id + ' ' + (d.description || '')).toLowerCase().indexOf(q) >= 0; });
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">모듈 추가·정리</h2><button class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><div class="modal-body">' +
      '<input type="text" data-picker-search placeholder="모듈 이름으로 찾기 (예: 날씨, 할 일)" value="' + h(query || '') + '" aria-label="모듈 찾기">' +
      '<h3>추가할 수 있는 모듈</h3><div class="picker-grid">' + (avail.length ? avail.map(function (d) {
        var on = state.layout.some(function (i) { return i.type === d.id; });
        return '<div class="picker-item nav-mod nav-mod-' + h(d.id) + '">' + icon(d.icon) + '<div class="grow"><strong>' + h(d.title) + '</strong><small>' + h(d.description || '') + '</small></div>' +
          (on && !d.multiple ? '<span class="chip green">추가됨</span>' : '<button class="btn small primary" data-action="add" data-type="' + h(d.id) + '">' + (on ? '하나 더' : '추가') + '</button>') + '</div>';
      }).join('') : '<p class="muted small">찾는 모듈이 없어요.</p>') + '</div>' +
      '<h3>내 화면 순서 <span class="muted small">(끌어서 옮기거나 ↑ ↓)</span></h3><ul class="list layout-list">' + state.layout.filter(function (i) { return registry[i.type]; }).map(function (i, n, arr) {
        var d = registry[i.type];
        return '<li data-layout="' + h(i.uid) + '"><span class="drag-handle">' + icon('drag') + '</span>' + icon(d.icon) + '<span class="grow">' + h(itemTitle(i)) + ' <span class="chip gray">' + ((i.size || d.size) === 'full' ? '한 줄 전체' : '반 칸') + '</span></span>' +
          '<button class="icon-btn" data-action="move-up" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="위로"' + (n === 0 ? ' disabled' : '') + '>' + icon('up') + '</button>' +
          '<button class="icon-btn" data-action="move-down" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="아래로"' + (n === arr.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' +
          '<button class="icon-btn" data-action="size" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="크기 바꾸기">' + icon('expand') + '</button>' +
          '<button class="icon-btn" data-action="remove" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="빼기">' + icon('trash') + '</button></li>';
      }).join('') + '</ul></div>';
    if (!dlg.open) dlg.showModal();
    bindDrag(dlg.querySelector('.layout-list'), '[data-layout]', 'layout');
    var s = dlg.querySelector('[data-picker-search]');
    s.addEventListener('input', function () { var v = s.value, pos = s.selectionStart; openPicker(v); var n = document.querySelector('[data-picker-search]'); n.focus(); n.setSelectionRange(pos, pos); });
  }

  /* ---------- 모듈 설정 창 ---------- */
  function openSettings(u) {
    var item = state.layout.find(function (i) { return i.uid === u; }); if (!item) return;
    var def = registry[item.type], s = moduleSettings(item), dlg = document.getElementById('modal');
    var fields = [{ key: 'title', label: '카드 이름', type: 'text', placeholder: def.title }].concat(def.settings || []);
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">' + h(itemTitle(item)) + ' 설정</h2><button class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><form class="modal-body stack" data-form="settings" data-uid="' + h(u) + '">' +
      fields.map(function (f) {
        var v = s[f.key] == null ? '' : s[f.key], input;
        if (f.type === 'select') input = '<select name="' + h(f.key) + '">' + (typeof f.options === 'function' ? f.options() : f.options).map(function (o) { return '<option value="' + h(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + h(o.label) + '</option>'; }).join('') + '</select>';
        else if (f.type === 'textarea') input = '<textarea name="' + h(f.key) + '" placeholder="' + h(f.placeholder || '') + '">' + h(v) + '</textarea>';
        else input = '<input type="' + (f.type || 'text') + '" name="' + h(f.key) + '" value="' + h(v) + '" placeholder="' + h(f.placeholder || '') + '"' + (f.step ? ' step="' + h(f.step) + '"' : '') + '>';
        return '<label class="small"><strong>' + h(f.label) + '</strong>' + input + (f.help ? '<span class="data-note" style="display:block;margin-top:4px">' + h(f.help) + '</span>' : '') + '</label>';
      }).join('') + '<div class="btn-row" style="justify-content:flex-end"><button type="button" class="btn" data-action="close">취소</button><button class="btn primary">저장</button></div></form>';
    if (!dlg.open) dlg.showModal();
  }

  /* ---------- 이벤트 ---------- */
  function onClick(e) {
    var b = e.target.closest('[data-action]'); if (!b || b.tagName === 'INPUT') return;
    var a = b.dataset.action, u = b.dataset.uid, inPicker = b.dataset.in === 'picker', dlg = document.getElementById('modal');
    if (a === 'picker') { openPicker(); }
    else if (a === 'close') { dlg.close(); }
    else if (a === 'add') { addModule(b.dataset.type); render(); openPicker(dlg.querySelector('[data-picker-search]') ? dlg.querySelector('[data-picker-search]').value : ''); }
    else if (a === 'edit') { editing = !editing; if (route().page !== 'home') location.hash = '#/home'; render(); toast(editing ? '배치 편집 중이에요' : '배치 편집을 끝냈어요'); }
    else if (a === 'move-up' || a === 'move-down') { move(u, a === 'move-up' ? -1 : 1); render(); if (inPicker) openPicker(); }
    else if (a === 'size') { var it = state.layout.find(function (i) { return i.uid === u; }); if (it) { it.size = (it.size || registry[it.type].size) === 'full' ? 'half' : 'full'; persist(); render(); if (inPicker) openPicker(); } }
    else if (a === 'remove') { if (removeModule(u)) { render(); if (inPicker) openPicker(); } }
    else if (a === 'settings') { openSettings(u); }
    else if (a === 'export') { exportJson(); }
    else if (a === 'reset') { if (confirm('모든 모듈 배치와 데이터를 처음 상태로 되돌릴까요? 되돌릴 수 없어요.')) { localStorage.removeItem(STORE_KEY); state = defaultState(); persist(); render(); toast('처음 상태로 되돌렸어요'); } }
  }
  function onSubmit(e) {
    var f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    var fd = new FormData(f), obj = {}; fd.forEach(function (v, k) { obj[k] = typeof v === 'string' ? v.trim() : v; });
    if (f.dataset.form === 'profile') { state.profile = { name: obj.name || '은조', role: obj.role || '' }; persist(); render(); toast('프로필을 저장했어요'); }
    else if (f.dataset.form === 'settings') { var u = f.dataset.uid, cur = state.settings[u] || {}; Object.keys(obj).forEach(function (k) { cur[k] = obj[k]; }); state.settings[u] = cur; persist(); document.getElementById('modal').close(); render(); toast('설정을 저장했어요'); }
  }
  function exportJson() {
    var blob = new Blob([JSON.stringify({ app: 'dashboard-reference', exportedAt: new Date().toISOString(), state: state }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'dashboard-backup-' + today().replace(/-/g, '') + '.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast('JSON 파일로 내보냈어요');
  }
  function importJson(file) {
    var r = new FileReader();
    r.onload = function () {
      try { var j = JSON.parse(r.result), s = j.state || j; if (!s || !Array.isArray(s.layout)) throw new Error('layout 없음'); if (!confirm('파일 내용으로 지금 대시보드를 바꿀까요?')) return; state = normalize(s); persist(); location.hash = '#/home'; render(); toast('가져오기를 마쳤어요'); }
      catch (e) { toast('이 파일은 대시보드 백업 파일이 아니에요'); }
    };
    r.readAsText(file);
  }

  function start() {
    state = load(); persist();
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', function (e) { if (e.target.matches('[data-action="import"]') && e.target.files[0]) importJson(e.target.files[0]); });
    document.addEventListener('keydown', function (e) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPicker(); } });
    window.addEventListener('hashchange', function () { var d = document.getElementById('modal'); if (d.open) d.close(); render(); window.scrollTo(0, 0); });
    render();
    setInterval(renderNextBar, 60 * 1000);
  }

  window.Dashboard = { registerModule: registerModule, start: start, h: h, icon: icon, toast: toast, today: today, nowHM: nowHM, addDays: addDays, seoulParts: seoulParts, seoulDow: function () { return DOW_I[seoulParts(new Date()).weekday] || 0; }, _state: function () { return state; } };
})();
