/* 할 일 — 추가·체크·삭제·필터(전체/남은 일/끝낸 일). 처음 목록은 data/todo.json */
(function () {
  var OLD = ['생활의기준 블로그 글감 적기', '생활의기준 쇼츠 한 편', '『부자아빠의 비즈니스 스쿨』 읽기', '감사일기 세 줄 쓰기'];
  var cache = null, failed = false, job = null, migrating = false;
  function loadFile() {
    if (cache) return Promise.resolve(cache);
    if (failed) return Promise.reject(new Error('todo'));
    if (!job) job = fetch('data/todo.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('todo'); return r.json(); }).then(function (j) { cache = j; return j; }).catch(function (e) { failed = true; job = null; throw e; });
    return job;
  }
  loadFile().catch(function () {});
  function stripEx(s) { return String(s == null ? '' : s).replace(/\s*\(예시\)\s*/g, '').trim(); }
  function fileItems() { return (cache && cache.items) ? JSON.parse(JSON.stringify(cache.items)) : null; }
  function isLegacy(items) {
    if (!items || !items.length) return false;
    if (JSON.stringify(items).indexOf('(예시)') !== -1) return true;
    if (items.length !== OLD.length) return false;
    for (var i = 0; i < OLD.length; i++) if (stripEx(items[i].text) !== OLD[i]) return false;
    return true;
  }
  function migrate(d) {
    if (!d || d.mode === 'custom') return false;
    if (!cache) return false;
    var next = fileItems();
    if (d.mode === 'file' || isLegacy(d.items)) {
      d.mode = 'file';
      if (JSON.stringify(d.items || []) !== JSON.stringify(next)) { d.items = next; return true; }
      return false;
    }
    d.mode = 'custom';
    return true;
  }
  function ensure(d, ctx) {
    if (migrating || !migrate(d)) return;
    if (!ctx || !ctx.saveQuiet) return;
    migrating = true;
    try { ctx.saveQuiet(d); } finally { migrating = false; }
  }
  function touch(d) { if (d.mode !== 'custom') { d.items = JSON.parse(JSON.stringify(d.items || [])); d.mode = 'custom'; } }
  Dashboard.registerModule({
    id: 'todo',
    title: '할 일',
    icon: 'check',
    size: 'half',
    description: '할 일을 적고 끝나면 체크해요. 남은 일만 골라 볼 수 있어요.',
    defaults: function () { return { mode: 'file', filter: 'all', items: [] }; },
    metric: function (ctx) {
      var d = ctx.data;
      ensure(d, ctx);
      if (d.mode !== 'custom' && !cache) { loadFile().then(function () { ctx.refreshMetrics(); }).catch(function () {}); return { label: '남은 할 일', value: '…', note: '불러오는 중' }; }
      var items = d.items || [], left = items.filter(function (i) { return !i.done; }).length;
      return { label: '남은 할 일', value: left, unit: '개', note: '전체 ' + items.length + '개 중 ' + (items.length - left) + '개 끝냄' };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      ensure(d, ctx);
      if (d.mode !== 'custom' && !cache) {
        el.innerHTML = '<p class="muted small">' + (failed ? '할 일 파일(data/todo.json)을 찾지 못했어요.' : '할 일을 불러오고 있어요…') + '</p>';
        if (!failed) loadFile().then(function () { ctx.rerender(); ctx.refreshMetrics(); }).catch(function () { ctx.rerender(); });
        return;
      }
      var f = d.filter || 'all';
      var shown = d.items.filter(function (i) { return f === 'all' || (f === 'open' ? !i.done : i.done); });
      var left = d.items.filter(function (i) { return !i.done; }).length;
      el.innerHTML = '<form class="field" data-add><input type="text" name="text" maxlength="120" placeholder="할 일을 적고 Enter" aria-label="새 할 일"><button class="btn primary small">추가</button></form>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin:10px 0 2px;gap:8px;flex-wrap:wrap"><div class="segmented" role="group" aria-label="필터">' +
        [['all', '전체'], ['open', '남은 일'], ['done', '끝낸 일']].map(function (x) { return '<button type="button" data-filter="' + x[0] + '" class="' + (f === x[0] ? 'active' : '') + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') +
        '</div><span class="small muted">남은 일 ' + left + '개</span></div>' +
        (shown.length ? '<ul class="list">' + shown.map(function (i) {
          return '<li><span class="mini-ico" aria-hidden="true">' + ctx.icon(i.important ? 'flag' : 'check') + '</span><input type="checkbox" data-toggle="' + i.id + '"' + (i.done ? ' checked' : '') + ' aria-label="' + h(i.text) + ' 완료"><span class="grow ' + (i.done ? 'done-text' : '') + '">' + h(i.text) + '</span>' +
            '<button class="icon-btn" data-star="' + i.id + '" aria-label="중요 표시" title="중요" style="color:' + (i.important ? '#E8A400' : '#C3CAD3') + '">★</button>' +
            '<button class="icon-btn" data-del="' + i.id + '" aria-label="삭제" title="삭제">' + ctx.icon('trash') + '</button></li>';
        }).join('') + '</ul>' : '<p class="empty" style="margin-top:8px">' + (f === 'done' ? '아직 끝낸 일이 없어요.' : '할 일이 없어요. 위에 적어 보세요.') + '</p>') +
        (d.items.some(function (i) { return i.done; }) ? '<button class="btn small ghost" data-clear style="margin-top:6px">끝낸 일 모두 지우기</button>' : '');
      el.querySelector('[data-add]').addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation(); var t = e.target.text.value.trim(); if (!t) return;
        touch(d); d.items.unshift({ id: Date.now(), text: t, done: false, important: false }); ctx.save(d);
        var inp = el.querySelector('input[name=text]'); if (inp) inp.focus();
      });
      el.addEventListener('click', function (e) {
        var b;
        if ((b = e.target.closest('[data-filter]'))) { d.filter = b.dataset.filter; ctx.save(d); }
        else if ((b = e.target.closest('[data-del]'))) { touch(d); d.items = d.items.filter(function (i) { return String(i.id) !== b.dataset.del; }); ctx.save(d); }
        else if ((b = e.target.closest('[data-star]'))) { touch(d); d.items.forEach(function (i) { if (String(i.id) === b.dataset.star) i.important = !i.important; }); ctx.save(d); }
        else if (e.target.closest('[data-clear]')) { touch(d); d.items = d.items.filter(function (i) { return !i.done; }); ctx.save(d); }
      });
      el.addEventListener('change', function (e) { var b = e.target.closest('[data-toggle]'); if (!b) return; touch(d); d.items.forEach(function (i) { if (String(i.id) === b.dataset.toggle) i.done = b.checked; }); ctx.save(d); });
    }
  });
})();
