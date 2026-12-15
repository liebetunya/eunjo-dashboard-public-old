/* 하루 루틴 — 2026.11.28 하루일과 판(data/routine.json).
 * 체크는 날짜별로 이 브라우저에만 저장해요.
 * 예전에 저장된 (예시) 템플릿은 처음 열 때 이 판으로 바꿔요.
 * 예시가 없고 예전 시드와도 다른 수정본은 그대로 둡니다.
 */
(function () {
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];
  var PERIODS = ['아침', '낮', '저녁'];
  var OLD_WD = [
    ['07:00', '일어나서 물 한 잔 · 스트레칭 (예시)', 15],
    ['08:00', '감사일기 세 줄 (예시)', 10],
    ['09:00', '생활의기준 글 또는 쇼츠 (예시)', 120],
    ['12:00', '점심 · 산책 (예시)', 60],
    ['14:00', '나의기도 이쪼쪼 기록 (예시)', 30],
    ['15:30', '콘텐츠 초안 다듬기 (예시)', 90],
    ['21:30', '내일 준비 · 하루 돌아보기 (예시)', 15]
  ];
  var OLD_WE = [
    ['09:00', '느긋한 아침 · 산책 (예시)', 30],
    ['10:30', '『부자아빠의 비즈니스 스쿨』 읽기 (예시)', 40],
    ['14:00', '쇼츠 아이디어 정리 (예시)', 60],
    ['20:00', '다음 주 캘린더 정리 (예시)', 20]
  ];
  var boardCache = null, boardFailed = false, boardJob = null, migrating = false;

  function loadBoard() {
    if (boardCache) return Promise.resolve(boardCache);
    if (boardFailed) return Promise.reject(new Error('routine'));
    if (!boardJob) {
      boardJob = fetch('data/routine.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('routine');
        return r.json();
      }).then(function (j) { boardCache = j; return j; }).catch(function (e) {
        boardFailed = true; boardJob = null; throw e;
      });
    }
    return boardJob;
  }
  loadBoard().catch(function () {});

  function dow() { return Dashboard.seoulDow(); }
  function isWeekend(d) { return d === 0 || d === 6; }
  function stripEx(s) { return String(s == null ? '' : s).replace(/\s*\(예시\)\s*/g, '').trim(); }
  function itemText(x) {
    if (Array.isArray(x)) return String(x[1] == null ? '' : x[1]);
    if (x && typeof x === 'object') return String(x.text == null ? '' : x.text);
    return '';
  }
  function hasExample(templates) {
    return ['weekday', 'weekend'].some(function (k) {
      return ((templates && templates[k]) || []).some(function (x) { return itemText(x).indexOf('(예시)') !== -1; });
    });
  }
  function sameList(a, b) {
    if (!Array.isArray(a) || a.length !== b.length) return false;
    for (var i = 0; i < b.length; i++) {
      var x = a[i];
      var time = Array.isArray(x) ? String(x[0] || '') : String((x && x.time) || '');
      var mins = Array.isArray(x) ? x[2] : (x && x.mins);
      if (time !== String(b[i][0])) return false;
      if (stripEx(itemText(x)) !== stripEx(b[i][1])) return false;
      if (Number(mins) !== Number(b[i][2])) return false;
    }
    return true;
  }
  function isLegacy(templates) {
    if (!templates || typeof templates !== 'object') return false;
    if (hasExample(templates)) return true;
    return sameList(templates.weekday, OLD_WD) && sameList(templates.weekend, OLD_WE);
  }
  function migrate(d) {
    if (!d || typeof d !== 'object') return false;
    if (d.mode === 'board' || d.mode === 'custom' || d.mode === 'flat') return false;
    if (d.templates && isLegacy(d.templates)) {
      d.mode = 'board';
      delete d.templates;
      d.checks = {};
      d.editing = false;
      delete d.draft;
      return true;
    }
    if (d.templates) { d.mode = 'flat'; return true; }
    d.mode = 'board';
    return true;
  }
  function ensure(d, ctx) {
    if (migrating || !migrate(d)) return;
    if (!ctx || !ctx.saveQuiet) return;
    migrating = true;
    try { ctx.saveQuiet(d); } finally { migrating = false; }
  }
  function asItem(x) {
    var time, text, mins, must, period;
    if (Array.isArray(x)) { time = x[0]; text = x[1]; mins = x[2]; must = false; period = ''; }
    else if (x && typeof x === 'object') { time = x.time; text = x.text; mins = x.mins; must = !!x.must; period = x.period || ''; }
    else { time = ''; text = ''; mins = null; must = false; period = ''; }
    var n = (mins === null || mins === undefined || mins === '') ? null : Number(mins);
    if (n !== null && !isFinite(n)) n = null;
    return { time: time ? String(time) : '', text: text ? String(text) : '', mins: n, must: must, period: period };
  }
  function clockTime(t) { return /^\d{2}:\d{2}$/.test(t || '') ? t : ''; }
  function slotIcon(time) {
    var hm = clockTime(time);
    var hour = hm ? Number(hm.slice(0, 2)) : 12;
    if (hour < 11) return 'sun';
    if (hour < 17) return 'clock';
    return 'moon';
  }
  function dayProgress(items) {
    var mins = [];
    items.forEach(function (it) {
      var hm = clockTime(it.time);
      if (!hm) return;
      mins.push(Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)));
    });
    var g = Dashboard.seoulParts(new Date());
    var now = Number(g.hour) * 60 + Number(g.minute);
    var start = mins.length ? Math.min.apply(null, mins) : 6 * 60;
    var end = mins.length ? Math.max.apply(null, mins) : 22 * 60;
    if (end <= start) return now >= end ? 100 : 0;
    return Math.max(0, Math.min(100, Math.round((now - start) / (end - start) * 100)));
  }
  function formatItemMins(m) {
    m = Math.round(Number(m));
    if (!isFinite(m) || m < 0) return '';
    return m + '분';
  }
  function formatSum(m) {
    m = Math.round(Number(m));
    if (!isFinite(m) || m <= 0) return '';
    var hr = Math.floor(m / 60), r = m % 60;
    if (!hr) return r + '분';
    return r ? hr + '시간 ' + r + '분' : hr + '시간';
  }
  function sourceBoard(d) {
    if (!d || d.mode === 'flat') return null;
    if (d.mode === 'custom' && d.board) return d.board;
    return boardCache;
  }
  function buildFromBoard(board, day) {
    var weekend = isWeekend(day);
    var periods = weekend ? ['아침', '저녁'] : PERIODS;
    var items = [];
    periods.forEach(function (period) {
      ((board.daily && board.daily[period]) || []).forEach(function (raw) {
        if (!raw) return;
        if (raw.weekday_only && weekend) return;
        if (Array.isArray(raw.dow) && raw.dow.length && raw.dow.indexOf(day) < 0) return;
        var it = asItem(raw);
        it.period = period;
        it.must = !!raw.must;
        if (it.text) items.push(it);
      });
      if (!weekend && period === '낮') {
        ((board.week && board.week[String(day)]) || []).forEach(function (line) {
          var text = String(line == null ? '' : line);
          if (text) items.push({ period: '요일별', time: '', text: text, mins: null, must: false });
        });
      }
    });
    return items;
  }
  function dayItems(d) {
    var day = dow();
    if (d.mode === 'flat') {
      var set = isWeekend(day) ? 'weekend' : 'weekday';
      return (((d.templates && d.templates[set]) || []).map(asItem)).filter(function (it) { return it.text; });
    }
    var board = sourceBoard(d);
    if (!board) return null;
    return buildFromBoard(board, day);
  }
  function keyOf(it, mode) {
    if (mode === 'flat') return String(it._i);
    return it.period + '|' + it.text;
  }
  function withIndex(items) {
    return items.map(function (it, i) { var c = { period: it.period, time: it.time, text: it.text, mins: it.mins, must: it.must, _i: i }; return c; });
  }
  function pruneChecks(d, date) {
    d.checks = d.checks || {};
    Object.keys(d.checks).forEach(function (k) {
      if ((new Date(date) - new Date(k)) / 864e5 > 30) delete d.checks[k];
    });
  }
  function groupItems(items) {
    var groups = [];
    items.forEach(function (it) {
      var label = it.period === '요일별' ? '요일별 일정' : (it.period || '');
      var g = groups[groups.length - 1];
      if (!g || g.label !== label) groups.push({ label: label, items: [it] });
      else g.items.push(it);
    });
    return groups;
  }
  function nextLabel(it) {
    if (!it) return '오늘 루틴 완료 🎉';
    var bits = [];
    if (clockTime(it.time)) bits.push(it.time);
    if (it.must) bits.push('★');
    bits.push(it.text);
    return bits.join(' ');
  }

  Dashboard.registerModule({
    id: 'routine',
    title: '나의 하루 루틴',
    icon: 'routine',
    size: 'half',
    description: '2026.11.28 하루일과를 아침·낮·저녁으로 체크해요. 체크는 날짜별로 이 브라우저에만 저장돼요.',
    defaults: function () {
      return { mode: 'board', checks: {}, editing: false, editSet: 'weekday', open: true };
    },
    metric: function (ctx) {
      var d = ctx.data;
      ensure(d, ctx);
      var items = dayItems(d);
      if (!items) {
        loadBoard().then(function () { ctx.refreshMetrics(); }).catch(function () {});
        return { label: '오늘 루틴', value: '…', note: boardFailed ? '하루일과 파일을 찾지 못했어요' : '하루일과를 불러오는 중' };
      }
      var done = (d.checks && d.checks[ctx.today()]) || {};
      var list = withIndex(items);
      var n = list.filter(function (it) { return done[keyOf(it, d.mode)]; }).length;
      return { label: '오늘 루틴', value: n + '/' + list.length, note: list.length ? Math.round(n / list.length * 100) + '% 완료' : '루틴을 적어 보세요' };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      ensure(d, ctx);
      if (d.mode !== 'flat' && !sourceBoard(d) && !(d.editing && d.draft)) {
        el.innerHTML = '<p class="muted small">' + (boardFailed ? '하루일과 파일(data/routine.json)을 찾지 못했어요.' : '하루일과를 불러오고 있어요…') + '</p>';
        if (!boardFailed) loadBoard().then(function () { ctx.rerender(); ctx.refreshMetrics(); }).catch(function () { ctx.rerender(); });
        return;
      }
      if (d.editing) return renderEdit(el, ctx);
      renderView(el, ctx);
    }
  });

  function renderView(el, ctx) {
    var h = ctx.h, d = ctx.data, date = ctx.today(), day = dow();
    var raw = dayItems(d) || [];
    var items = withIndex(raw);
    pruneChecks(d, date);
    var done = d.checks[date] || {};
    var count = items.filter(function (it) { return done[keyOf(it, d.mode)]; }).length;
    var known = items.reduce(function (a, it) { return a + (typeof it.mins === 'number' ? it.mins : 0); }, 0);
    var now = Dashboard.nowHM();
    var cur = -1;
    items.forEach(function (it, i) { if (clockTime(it.time) && it.time <= now) cur = i; });
    var next = null;
    items.some(function (it) { if (!done[keyOf(it, d.mode)]) { next = it; return true; } return false; });
    var weekend = isWeekend(day);
    var head = DAY[day] + '요일 · ' + (d.mode === 'board'
      ? (weekend ? '주말 · 아침·저녁·꼭 할 일·수면' : '평일 · 2026.11.28 하루일과')
      : '이 브라우저에서 고친 루틴');
    if (known) head += ' · 적힌 시간 ' + formatSum(known);
    var board = sourceBoard(d);
    var musts = (board && board.musts) || [];
    var sleep = board && board.sleep;
    var groups = groupItems(items);
    var listHtml = groups.map(function (g) {
      return '<section class="routine-block">' + (g.label ? '<h3 class="routine-group">' + h(g.label) + '</h3>' : '') +
        '<ul class="routine-list">' + g.items.map(function (it) {
          var i = it._i;
          var key = keyOf(it, d.mode);
          var mins = typeof it.mins === 'number' ? formatItemMins(it.mins) : '';
          return '<li' + (i === cur ? ' class="now"' : '') + '><label><input type="checkbox" data-key="' + h(key) + '"' + (done[key] ? ' checked' : '') + '>' +
            '<span class="mini-ico" aria-hidden="true">' + ctx.icon(slotIcon(it.time)) + '</span>' +
            '<span class="routine-time">' + h(clockTime(it.time)) + '</span>' +
            '<span class="routine-task">' + (it.must ? '<span class="routine-star" title="꼭 할 일">★</span> ' : '') + h(it.text) + '</span>' +
            (mins ? '<small>' + h(mins) + '</small>' : '<small></small>') +
            '</label></li>';
        }).join('') + '</ul></section>';
    }).join('');
    var chipHtml = musts.length ? '<div class="routine-musts"><span class="routine-musts-label">꼭 할 일</span>' + musts.map(function (m) { return '<span class="chip">' + h(m) + '</span>'; }).join('') + '</div>' : '';
    var sleepHtml = (sleep && (sleep.goal || sleep.lately))
      ? '<p class="routine-sleep">수면 목표 <b>' + h(sleep.goal || '') + '</b>' + (sleep.lately ? ' · 요즘은 <b>' + h(sleep.lately) + '</b>' : '') + '</p>'
      : '';
    var donePct = items.length ? Math.round(count / items.length * 100) : 0;
    var dayPct = dayProgress(items);
    el.innerHTML = '<div class="routine-head"><div><p>' + h(head) + '</p></div><strong class="routine-count" aria-live="polite">' + count + ' / ' + items.length + '</strong></div>' +
      '<div class="routine-gauges">' +
      '<div><div class="routine-gauge-label"><span><span class="mini-ico">' + ctx.icon('check') + '</span>오늘 한 일</span><b>' + count + '/' + items.length + ' · ' + donePct + '%</b></div>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + donePct + '" aria-label="오늘 루틴 완료 ' + donePct + '%"><i style="width:' + donePct + '%"></i></div></div>' +
      '<div><div class="routine-gauge-label"><span><span class="mini-ico">' + ctx.icon('clock') + '</span>하루 진행</span><b>' + dayPct + '%</b></div>' +
      '<div class="progress is-wait" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + dayPct + '" aria-label="오늘 일정 시간 대비 ' + dayPct + '%"><i style="width:' + dayPct + '%"></i></div></div></div>' +
      '<p class="routine-next">다음: <strong>' + h(nextLabel(next)) + '</strong></p>' +
      chipHtml + sleepHtml +
      '<details class="fold" ' + (d.open !== false ? 'open' : '') + ' data-fold><summary>전체 루틴 펼치기</summary>' + listHtml + '</details>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><button class="btn small" data-edit>' + ctx.icon('edit') + '루틴 고치기</button>' +
      (d.mode === 'board' ? '' : '<button class="btn small ghost" data-revert>2026.11.28 판으로</button>') +
      '<button class="btn small ghost" data-reset>오늘 체크 지우기</button></div>' +
      '<p class="data-note">' + (d.mode === 'board'
        ? '2026.11.28 하루일과 판이에요. 주말에는 요일별 일정을 만들지 않고, 시간은 판에 적힌 것만 보여요. 체크는 이 브라우저에 날짜별로 저장돼요.'
        : '이 브라우저에서 고친 루틴이에요. 체크는 이 브라우저에 날짜별로 저장돼요.') + '</p>';
    el.addEventListener('change', function (e) {
      var b = e.target.closest('[data-key]'); if (!b) return;
      var c = d.checks[date] = d.checks[date] || {};
      c[b.dataset.key] = b.checked;
      ctx.save(d);
    });
    el.querySelector('[data-fold]').addEventListener('toggle', function (e) { d.open = e.target.open; ctx.saveQuiet(d); });
    el.querySelector('[data-edit]').addEventListener('click', function () {
      if (d.mode !== 'flat') {
        var src = sourceBoard(d);
        if (!src) { ctx.toast('하루일과를 아직 못 불러왔어요'); return; }
        d.draft = JSON.parse(JSON.stringify(src));
      }
      d.editing = true;
      d.editSet = isWeekend(dow()) ? 'weekend' : 'weekday';
      ctx.save(d);
    });
    var revert = el.querySelector('[data-revert]');
    if (revert) revert.addEventListener('click', function () {
      d.mode = 'board';
      delete d.board;
      delete d.draft;
      delete d.templates;
      d.editing = false;
      d.checks = {};
      ctx.save(d);
      ctx.toast('2026.11.28 하루일과 판으로 되돌렸어요');
    });
    el.querySelector('[data-reset]').addEventListener('click', function () { delete d.checks[date]; ctx.save(d); });
    ctx.every(60000, function () { if (Dashboard.nowHM() !== now) ctx.rerender(); });
  }

  function rowMeta(raw) {
    var bits = [];
    if (raw && raw.weekday_only) bits.push('평일만');
    if (raw && Array.isArray(raw.dow) && raw.dow.length) {
      bits.push(raw.dow.map(function (n) { return (DAY[n] || '') + '요일'; }).join('·'));
    }
    return bits.join(' · ');
  }
  function readMins(v) {
    if (v == null || String(v).trim() === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function renderEdit(el, ctx) {
    if (ctx.data.mode === 'flat') return renderFlatEdit(el, ctx);
    renderBoardEdit(el, ctx);
  }

  function renderBoardEdit(el, ctx) {
    var h = ctx.h, d = ctx.data;
    if (!d.draft) {
      var src = sourceBoard(d);
      if (!src) { d.editing = false; ctx.save(d); return; }
      d.draft = JSON.parse(JSON.stringify(src));
    }
    var draft = d.draft;
    draft.daily = draft.daily || {};
    draft.week = draft.week || {};
    var dailyHtml = PERIODS.map(function (p) {
      var rows = draft.daily[p] || [];
      return '<h3 class="routine-group">' + h(p) + '</h3><ul class="list routine-edit">' + rows.map(function (raw, i) {
        var it = asItem(raw);
        var meta = rowMeta(raw);
        var dowAttr = (raw && Array.isArray(raw.dow) && raw.dow.length) ? raw.dow.join(',') : '';
        return '<li data-row="' + h(p) + '" data-must="' + (raw && raw.must ? '1' : '') + '" data-weekday-only="' + (raw && raw.weekday_only ? '1' : '') + '" data-dow="' + h(dowAttr) + '">' +
          '<input type="time" data-time value="' + h(clockTime(it.time)) + '" style="max-width:110px" aria-label="' + h(p) + ' 시간">' +
          '<input type="text" data-text value="' + h(it.text) + '" style="flex:1;min-width:140px" aria-label="할 일">' +
          '<input type="number" data-mins ' + (it.mins == null ? '' : 'value="' + h(it.mins) + '" ') + 'min="0" max="600" step="1" style="max-width:80px" placeholder="분" aria-label="분">' +
          (meta ? '<span class="chip gray">' + h(meta) + '</span>' : '') +
          '<button type="button" class="icon-btn" data-del="' + h(p) + ':' + i + '" aria-label="삭제">' + ctx.icon('trash') + '</button></li>';
      }).join('') + '</ul><button type="button" class="btn small" data-add="' + h(p) + '">' + ctx.icon('plus') + h(p) + ' 추가</button>';
    }).join('');
    var weekHtml = '<h3 class="routine-group">요일별 일정 (월~금, 한 줄에 하나)</h3><div class="routine-week">' + [1, 2, 3, 4, 5].map(function (n) {
      var lines = (draft.week[String(n)] || []).join('\n');
      return '<label>' + DAY[n] + '요일<textarea data-week="' + n + '" aria-label="' + DAY[n] + '요일 일정">' + h(lines) + '</textarea></label>';
    }).join('') + '</div>';
    var mustLines = (draft.musts || []).join('\n');
    el.innerHTML = '<p class="data-note" style="margin-top:0">빈 시간은 비워 두세요. 빈 분은 비워 두세요. 저장하면 이 브라우저에만 남아요.</p>' +
      '<form data-routine-form>' + dailyHtml + weekHtml +
      '<h3 class="routine-group">꼭 할 일 · 수면</h3>' +
      '<label class="small">꼭 할 일 (한 줄에 하나)<textarea data-musts style="min-height:88px">' + h(mustLines) + '</textarea></label>' +
      '<div class="field" style="margin-top:8px"><input type="text" data-sleep-goal value="' + h((draft.sleep && draft.sleep.goal) || '') + '" aria-label="수면 목표" placeholder="수면 목표"><input type="text" data-sleep-lately value="' + h((draft.sleep && draft.sleep.lately) || '') + '" aria-label="요즘 수면" placeholder="요즘은"></div>' +
      '<div class="btn-row" style="justify-content:space-between;margin-top:8px"><button type="button" class="btn small ghost" data-revert>2026.11.28 판으로</button><span><button type="button" class="btn small ghost" data-cancel>취소</button> <button class="btn small primary">저장</button></span></div></form>';
    function applyForm() {
      PERIODS.forEach(function (p) {
        draft.daily[p] = Array.prototype.map.call(el.querySelectorAll('[data-row="' + p + '"]'), function (row) {
          var text = row.querySelector('[data-text]').value;
          var dowRaw = row.getAttribute('data-dow') || '';
          var item = {
            time: row.querySelector('[data-time]').value || '',
            text: text,
            mins: readMins(row.querySelector('[data-mins]').value),
            must: row.getAttribute('data-must') === '1'
          };
          if (!item.time) item.time = '';
          if (row.getAttribute('data-weekday-only') === '1') item.weekday_only = true;
          if (dowRaw) item.dow = dowRaw.split(',').map(function (n) { return Number(n); }).filter(function (n) { return !isNaN(n); });
          return item;
        }).filter(function (it) { return String(it.text || '').trim(); });
      });
      [1, 2, 3, 4, 5].forEach(function (n) {
        var ta = el.querySelector('[data-week="' + n + '"]');
        draft.week[String(n)] = ta.value.split('\n').map(function (line) { return line.replace(/[ \t]+$/, ''); }).filter(function (line) { return line.trim(); });
      });
      var mt = el.querySelector('[data-musts]');
      draft.musts = mt.value.split('\n').map(function (line) { return line.trim(); }).filter(Boolean);
      draft.sleep = { goal: el.querySelector('[data-sleep-goal]').value.trim(), lately: el.querySelector('[data-sleep-lately]').value.trim() };
      d.draft = draft;
    }
    el.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-del]'))) {
        applyForm();
        var parts = b.dataset.del.split(':');
        var arr = draft.daily[parts[0]] || [];
        arr.splice(Number(parts[1]), 1);
        draft.daily[parts[0]] = arr;
        ctx.save(d);
      } else if ((b = e.target.closest('[data-add]'))) {
        applyForm();
        draft.daily[b.dataset.add] = draft.daily[b.dataset.add] || [];
        draft.daily[b.dataset.add].push({ time: '', text: '', mins: null, must: false });
        ctx.save(d);
      } else if (e.target.closest('[data-cancel]')) {
        d.editing = false;
        delete d.draft;
        ctx.save(d);
      } else if (e.target.closest('[data-revert]')) {
        d.mode = 'board';
        d.editing = false;
        delete d.board;
        delete d.draft;
        delete d.templates;
        d.checks = {};
        ctx.save(d);
        ctx.toast('2026.11.28 하루일과 판으로 되돌렸어요');
      }
    });
    el.querySelector('[data-routine-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      applyForm();
      d.board = JSON.parse(JSON.stringify(draft));
      d.mode = 'custom';
      d.editing = false;
      delete d.draft;
      d.checks = {};
      ctx.save(d);
      ctx.toast('루틴을 이 브라우저에 저장했어요 (오늘 체크는 새로 시작해요)');
    });
  }

  function renderFlatEdit(el, ctx) {
    var h = ctx.h, d = ctx.data;
    d.templates = d.templates || { weekday: [], weekend: [] };
    var s = d.editSet || 'weekday';
    var items = (d.templates[s] || []).map(asItem);
    el.innerHTML = '<div class="segmented" role="group" aria-label="루틴 종류">' + [['weekday', '평일 (월~금)'], ['weekend', '주말 (토·일)']].map(function (x) {
      return '<button type="button" data-set="' + x[0] + '" class="' + (s === x[0] ? 'active' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
      '<p class="data-note">시간을 비워 두면 시계를 만들지 않아요. 분을 비워 두면 분을 붙이지 않아요.</p>' +
      '<form data-routine-form><ul class="list">' + items.map(function (x, i) {
        return '<li style="flex-wrap:wrap"><input type="time" name="t' + i + '" value="' + h(clockTime(x.time)) + '" style="max-width:110px" aria-label="시간"><input type="text" name="k' + i + '" value="' + h(x.text) + '" style="flex:1;min-width:140px" aria-label="할 일"><input type="number" name="m' + i + '" ' + (x.mins == null ? '' : 'value="' + h(x.mins) + '" ') + 'min="0" max="600" step="1" style="max-width:80px" placeholder="분" aria-label="분"><button type="button" class="icon-btn" data-del="' + i + '" aria-label="삭제">' + ctx.icon('trash') + '</button></li>';
      }).join('') + '</ul><div class="btn-row" style="justify-content:space-between;margin-top:8px"><button type="button" class="btn small" data-addrow>' + ctx.icon('plus') + '블록 추가</button><span><button type="button" class="btn small ghost" data-revert>2026.11.28 판으로</button> <button type="button" class="btn small ghost" data-cancel>취소</button> <button class="btn small primary">저장</button></span></div></form>';
    function collect() {
      var f = el.querySelector('[data-routine-form]');
      return items.map(function (_, i) {
        return { time: (f['t' + i].value || ''), text: f['k' + i].value, mins: readMins(f['m' + i].value) };
      }).filter(function (x) { return String(x.text || '').trim(); });
    }
    el.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-set]'))) { d.templates[s] = collect(); d.editSet = b.dataset.set; ctx.save(d); }
      else if ((b = e.target.closest('[data-del]'))) { var c = collect(); c.splice(Number(b.dataset.del), 1); d.templates[s] = c; ctx.save(d); }
      else if (e.target.closest('[data-addrow]')) { var c2 = collect(); c2.push({ time: '', text: '', mins: null }); d.templates[s] = c2; ctx.save(d); }
      else if (e.target.closest('[data-cancel]')) { d.editing = false; ctx.save(d); }
      else if (e.target.closest('[data-revert]')) {
        d.mode = 'board'; delete d.templates; delete d.board; delete d.draft; d.editing = false; d.checks = {}; ctx.save(d);
        ctx.toast('2026.11.28 하루일과 판으로 되돌렸어요');
      }
    });
    el.querySelector('[data-routine-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      d.templates[s] = collect();
      d.mode = 'flat';
      d.editing = false;
      d.checks = {};
      ctx.save(d);
      ctx.toast('루틴을 저장했어요 (오늘 체크는 새로 시작해요)');
    });
  }
})();
