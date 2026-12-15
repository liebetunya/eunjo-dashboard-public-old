/* 봇 진행상황 — data/bots/<slug>.json 을 봇마다 읽어요. 없는 파일은 건너뛰어요.
 * 직접 적은 프로젝트는 아래에 접어 두고, 처음 목록은 data/projects.json 이에요. 체크와 추가는 이 브라우저에만 저장돼요. */
(function () {
  var BOTS = [
    { slug: 'ruru', name: '루루' },
    { slug: 'essen-ame', name: '에센_아메' },
    { slug: 'essen-personal', name: '에센_개인' },
    { slug: 'kim-shorts', name: '김숏츠' },
    { slug: 'giro', name: '기로기' }
  ];
  var STATUS_RANK = { '은조님 확인 필요': 0, '진행중': 1, '대기': 2 };
  var botState = { phase: 'idle', list: [] };
  var botJob = null;

  function clean(v) { return String(v == null ? '' : v).trim(); }
  function clampProgress(n) {
    var x = Number(n);
    if (!isFinite(x)) return 0;
    if (x < 0) return 0;
    if (x > 100) return 100;
    return Math.round(x);
  }
  function isDone(t) { return clean(t && t.status) === '완료'; }
  function needsYou(t) { return clean(t && t.status) === '은조님 확인 필요'; }
  function normalizeTask(raw) {
    raw = raw || {};
    return {
      title: clean(raw.title) || '제목 없음',
      asked: clean(raw.asked),
      progress: clampProgress(raw.progress),
      status: clean(raw.status) || '진행중',
      next: clean(raw.next)
    };
  }
  function normalizeBot(raw, fallbackName) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var tasks = [];
    (Array.isArray(raw.tasks) ? raw.tasks : []).forEach(function (row) {
      if (row && typeof row === 'object') tasks.push(normalizeTask(row));
    });
    return { name: clean(raw.bot) || fallbackName || '봇', updated: clean(raw.updated), tasks: tasks };
  }
  function sortActive(tasks) {
    return (tasks || []).slice().sort(function (a, b) {
      var ra = STATUS_RANK[a.status]; if (ra == null) ra = 3;
      var rb = STATUS_RANK[b.status]; if (rb == null) rb = 3;
      if (ra !== rb) return ra - rb;
      if ((a.asked || '') !== (b.asked || '')) return (a.asked || '') < (b.asked || '') ? -1 : 1;
      return 0;
    });
  }
  function formatWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime()) || !Dashboard.seoulParts) return iso;
    var g = Dashboard.seoulParts(d);
    return Number(g.year) + '.' + g.month + '.' + g.day + ' ' + g.hour + ':' + g.minute;
  }
  function askedLabel(asked) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(asked || '');
    if (!m) return asked || '';
    return Number(m[2]) + '월 ' + Number(m[3]) + '일';
  }
  function statusChip(status, h) {
    if (status === '은조님 확인 필요') return '<span class="chip attention">' + h(status) + '</span>';
    if (status === '완료') return '<span class="chip green">' + h(status) + '</span>';
    if (status === '대기') return '<span class="chip gray">' + h(status) + '</span>';
    if (status === '진행중') return '<span class="chip">' + h(status) + '</span>';
    return '<span class="chip gray">' + h(status) + '</span>';
  }
  function taskHtml(t, h, iconFn) {
    var pct = t.progress;
    var cls = 'bot-task' + (needsYou(t) ? ' needs-you' : isDone(t) ? ' is-done' : '');
    var bar = needsYou(t) ? ' is-attention' : isDone(t) ? ' is-done' : t.status === '대기' ? ' is-wait' : '';
    var lead = iconFn ? '<span class="mini-ico">' + iconFn('bot') + '</span>' : '';
    return '<article class="' + cls + '"><div class="bot-task-top"><strong>' + lead + h(t.title) + '</strong>' + statusChip(t.status, h) + '</div>' +
      '<div class="progress' + bar + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="' + h(t.title) + ' ' + pct + '%"><i style="width:' + pct + '%"></i></div>' +
      '<p class="bot-task-meta"><span>' + pct + '%</span>' +
      (t.asked ? '<span>요청 ' + h(askedLabel(t.asked)) + '</span>' : '') +
      (t.next ? '<span>다음 ' + h(t.next) + '</span>' : '') + '</p></article>';
  }
  function botsHtml(list, h, iconFn) {
    if (!list || !list.length) return '<p class="empty">아직 올라온 봇 진행이 없어요.</p>';
    return list.map(function (b) {
      var active = sortActive(b.tasks.filter(function (t) { return !isDone(t); }));
      var done = b.tasks.filter(isDone);
      var need = active.filter(needsYou).length;
      var when = formatWhen(b.updated);
      return '<section class="bot-block"><div class="bot-head"><strong>' + h(b.name) + '</strong>' +
        (when ? '<time class="small muted" datetime="' + h(b.updated) + '">' + h(when) + '</time>' : '') +
        (need ? '<span class="chip attention">확인 ' + need + '</span>' : '') + '</div>' +
        (active.length ? active.map(function (t) { return taskHtml(t, h, iconFn); }).join('') : '<p class="small muted">진행 중인 일이 없어요.</p>') +
        (done.length ? '<details class="fold"><summary>완료 ' + done.length + '건</summary>' + done.map(function (t) { return taskHtml(t, h, iconFn); }).join('') + '</details>' : '') +
        '</section>';
    }).join('');
  }
  function loadBots() {
    if (botState.phase === 'ready') return Promise.resolve(botState.list);
    if (!botJob) {
      botState.phase = 'loading';
      botJob = Promise.all(BOTS.map(function (b) {
        return fetch('data/bots/' + encodeURIComponent(b.slug) + '.json', { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) return null;
          return r.json().then(function (j) { return normalizeBot(j, b.name); }, function () { return null; });
        }, function () { return null; });
      })).then(function (rows) {
        botState.list = rows.filter(Boolean);
        botState.phase = 'ready';
        return botState.list;
      }).catch(function () {
        botState.list = [];
        botState.phase = 'ready';
        return botState.list;
      });
    }
    return botJob;
  }

  function dday(due, today) { if (!due) return ''; var n = Math.round((Date.parse(due + 'T12:00:00+09:00') - Date.parse(today + 'T12:00:00+09:00')) / 864e5); return n === 0 ? 'D-day' : n > 0 ? 'D-' + n : 'D+' + (-n); }
  var OLD = [
    { name: '생활의기준 블로그', ms: ['이번 주 글감 정하기', '초안 쓰기', '발행하기'] },
    { name: '나의기도 이쪼쪼', ms: ['오늘 한 줄 남기기', '이번 주 기록 모으기'] },
    { name: '생활의기준 쇼츠', ms: ['주제 하나 정하기', '촬영·편집', '올리기'] }
  ];
  var cache = null, failed = false, job = null, migrating = false;
  function loadFile() {
    if (cache) return Promise.resolve(cache);
    if (failed) return Promise.reject(new Error('projects'));
    if (!job) job = fetch('data/projects.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('projects'); return r.json(); }).then(function (j) { cache = j; return j; }).catch(function (e) { failed = true; job = null; throw e; });
    return job;
  }
  function stripEx(s) { return String(s == null ? '' : s).replace(/\s*\(예시\)\s*/g, '').trim(); }
  function fileProjects() { return (cache && cache.projects) ? JSON.parse(JSON.stringify(cache.projects)) : null; }
  function isLegacy(list) {
    if (!list || !list.length) return false;
    if (JSON.stringify(list).indexOf('(예시)') !== -1) return true;
    if (list.length !== OLD.length) return false;
    for (var i = 0; i < OLD.length; i++) {
      if (stripEx(list[i].name) !== OLD[i].name) return false;
      var ms = (list[i].ms || []).map(function (m) { return stripEx(m.title); });
      if (JSON.stringify(ms) !== JSON.stringify(OLD[i].ms)) return false;
    }
    return true;
  }
  function migrate(d) {
    if (!d || d.mode === 'custom') return false;
    if (!cache) return false;
    var next = fileProjects();
    if (d.mode === 'file' || isLegacy(d.projects)) {
      d.mode = 'file';
      if (JSON.stringify(d.projects || []) !== JSON.stringify(next)) { d.projects = next; return true; }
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
  function touch(d) { if (d.mode !== 'custom') { d.projects = JSON.parse(JSON.stringify(d.projects || [])); d.mode = 'custom'; } }
  function projectsBody(d, ctx) {
    var h = ctx.h;
    if (d.mode !== 'custom' && !cache) {
      return '<p class="muted small">' + (failed ? '프로젝트 파일(data/projects.json)을 찾지 못했어요.' : '프로젝트를 불러오고 있어요…') + '</p>';
    }
    d.projects = d.projects || [];
    var t = ctx.today();
    return (d.projects.length ? d.projects.map(function (p) {
      var n = p.ms.filter(function (m) { return m.done; }).length, pct = p.ms.length ? Math.round(n / p.ms.length * 100) : 0;
      var dd = dday(p.due, t), late = p.due && p.due < t && pct < 100;
      var nextMs = p.ms.filter(function (m) { return !m.done; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; })[0];
      return '<div class="proj"><div class="proj-head"><strong>' + h(p.name) + '</strong><span class="proj-meta">' + (pct === 100 ? '<span class="chip green">완료</span>' : late ? '<span class="chip red">마감 지남 ' + dd + '</span>' : dd ? '<span class="chip ' + (/^D-([0-6])$|D-day/.test(dd) ? 'amber' : '') + '">' + dd + '</span>' : '') +
        '<span class="small muted">' + n + '/' + p.ms.length + ' · ' + pct + '%</span></span></div><div class="progress"><i style="width:' + pct + '%"></i></div>' +
        '<p class="small muted" style="margin-top:6px">마감 ' + h(p.due || '없음') + (nextMs ? ' · 다음 단계: ' + h(nextMs.title) : '') + '</p>' +
        '<details class="fold" data-proj="' + p.id + '"' + (p.open ? ' open' : '') + '><summary>마일스톤 ' + p.ms.length + '개</summary><ul class="list ms-list">' + p.ms.map(function (m) {
          return '<li><input type="checkbox" data-ms="' + p.id + ':' + m.id + '"' + (m.done ? ' checked' : '') + ' aria-label="' + h(m.title) + ' 완료"><span class="grow ' + (m.done ? 'done-text' : '') + '">' + h(m.title) + '</span><span class="small muted">' + h(m.due ? m.due.slice(5).replace('-', '/') : '') + '</span><button class="icon-btn" data-delms="' + p.id + ':' + m.id + '" aria-label="마일스톤 삭제">' + ctx.icon('trash') + '</button></li>';
        }).join('') + '</ul><form class="field" data-addms="' + p.id + '"><input type="text" name="title" maxlength="80" placeholder="마일스톤 추가" aria-label="마일스톤 이름"><input type="date" name="due" aria-label="마감일"><button class="btn small">추가</button></form>' +
        '<button class="btn small ghost danger" data-delp="' + p.id + '">이 프로젝트 지우기</button></details></div>';
    }).join('') : '<p class="empty">프로젝트가 없어요. 아래에서 추가해 보세요.</p>') +
      '<form class="field proj-add" data-addp><input type="text" name="name" maxlength="60" placeholder="새 프로젝트 이름" aria-label="새 프로젝트 이름"><input type="date" name="due" aria-label="프로젝트 마감일"><button class="btn primary small">프로젝트 추가</button></form>';
  }

  Dashboard.registerModule({
    id: 'projects',
    title: '봇 진행상황',
    icon: 'bot',
    size: 'full',
    description: '봇에게 시킨 일과 진행률. 없는 봇 파일은 건너뛰고, 직접 적은 프로젝트는 아래에 접어 둬요.',
    defaults: function () { return { mode: 'file', projects: [] }; },
    metric: function (ctx) {
      var d = ctx.data;
      ensure(d, ctx);
      if (botState.phase !== 'ready') {
        loadBots().then(function () { ctx.refreshMetrics(); }).catch(function () {});
        return null;
      }
      var need = 0, open = 0;
      botState.list.forEach(function (b) {
        (b.tasks || []).forEach(function (t) {
          if (isDone(t)) return;
          open++;
          if (needsYou(t)) need++;
        });
      });
      if (!open) return null;
      return { label: '봇 확인 필요', value: String(need), unit: '건', note: '진행 중인 부탁 ' + open + '건' };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      ensure(d, ctx);
      var botPart;
      if (botState.phase !== 'ready') {
        botPart = '<p class="muted small">봇 진행을 불러오고 있어요…</p>';
        loadBots().then(function () { ctx.rerender(); ctx.refreshMetrics(); }).catch(function () { ctx.rerender(); });
      } else botPart = botsHtml(botState.list, h, ctx.icon);
      if (d.mode !== 'custom' && !cache && !failed) loadFile().then(function () { ctx.rerender(); }).catch(function () { ctx.rerender(); });
      var count = (d.mode === 'custom' || cache) && d.projects ? d.projects.length : 0;
      var summary = '직접 적은 프로젝트' + ((d.mode === 'custom' || cache) ? ' ' + count + '개' : '');
      el.innerHTML = botPart + '<details class="fold own-projects"' + (d.showOwn ? ' open' : '') + '><summary>' + summary + '</summary>' + projectsBody(d, ctx) + '</details>';

      function find(id) { return (d.projects || []).find(function (p) { return String(p.id) === String(id); }); }
      function onChange(e) {
        var b = e.target.closest('[data-ms]'); if (!b) return;
        touch(d);
        var k = b.dataset.ms.split(':'), p = find(k[0]);
        if (!p) return;
        p.ms.forEach(function (m) { if (String(m.id) === k[1]) m.done = b.checked; });
        d.showOwn = true;
        ctx.save(d);
      }
      function onClick(e) {
        var b;
        if ((b = e.target.closest('[data-delms]'))) {
          touch(d);
          var k = b.dataset.delms.split(':'), p = find(k[0]);
          if (!p) return;
          p.ms = p.ms.filter(function (m) { return String(m.id) !== k[1]; });
          d.showOwn = true;
          ctx.save(d);
        } else if ((b = e.target.closest('[data-delp]'))) {
          if (confirm('이 프로젝트를 지울까요?')) {
            touch(d);
            d.projects = d.projects.filter(function (p) { return String(p.id) !== b.dataset.delp; });
            d.showOwn = true;
            ctx.save(d);
          }
        }
      }
      function onToggleProj(e) {
        if (e.target !== e.currentTarget) return;
        e.stopPropagation();
        var id = e.currentTarget.dataset.proj;
        var p = find(id);
        if (!p || !!p.open === !!e.currentTarget.open) return;
        touch(d);
        p = find(id);
        if (p) { p.open = e.currentTarget.open; ctx.saveQuiet(d); }
      }
      function onToggleOwn(e) {
        if (e.target !== e.currentTarget) return;
        var open = !!e.currentTarget.open;
        if (!!d.showOwn === open) return;
        d.showOwn = open;
        ctx.saveQuiet(d);
      }
      function onSubmit(e) {
        var f = e.target; if (!f || !f.getAttribute) return;
        if (!f.hasAttribute('data-addms') && !f.hasAttribute('data-addp')) return;
        e.preventDefault(); e.stopPropagation();
        if (f.hasAttribute('data-addms')) {
          var title = f.elements.namedItem('title').value.trim(); if (!title) return;
          touch(d);
          var p = find(f.getAttribute('data-addms')); if (!p) return;
          p.ms.push({ id: Date.now(), title: title, due: f.due.value, done: false });
          p.open = true;
          d.showOwn = true;
          ctx.save(d);
        } else if (f.hasAttribute('data-addp')) {
          var nm = f.elements.namedItem('name').value.trim(); if (!nm) return;
          touch(d);
          d.projects.push({ id: Date.now(), name: nm, due: f.due.value, open: true, ms: [] });
          d.showOwn = true;
          ctx.save(d);
        }
      }
      el.addEventListener('change', onChange);
      el.addEventListener('click', onClick);
      el.addEventListener('submit', onSubmit);
      el.querySelectorAll('[data-proj]').forEach(function (x) { x.addEventListener('toggle', onToggleProj); });
      var own = el.querySelector('.own-projects');
      if (own) own.addEventListener('toggle', onToggleOwn);
      ctx.onCleanup(function () {
        el.removeEventListener('change', onChange);
        el.removeEventListener('click', onClick);
        el.removeEventListener('submit', onSubmit);
      });
    }
  });

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    loadFile().catch(function () {});
    loadBots().catch(function () {});
  }

  function resetBots() { botState.phase = 'idle'; botState.list = []; botJob = null; }
  var api = {
    normalizeBot: normalizeBot,
    normalizeTask: normalizeTask,
    sortActive: sortActive,
    botsHtml: botsHtml,
    isDone: isDone,
    needsYou: needsYou,
    clampProgress: clampProgress,
    loadBots: loadBots,
    resetBots: resetBots,
    formatWhen: formatWhen
  };
  if (typeof module !== 'undefined' && module.exports && typeof window === 'undefined') module.exports = api;
})();
