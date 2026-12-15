/* 구글 캘린더 · 월간 달력
 *  - 내장 월간 격자: 직접 적은 일정 + 가져온 .ics 일정을 날짜에 점으로 표시해요. 오늘은 파란 동그라미.
 *  - 구글 캘린더를 연결하면 삽입 화면도 월간 보기(mode=MONTH)로 열려요. (로그인 연동 없음)
 * 상단의 '다음 일정' 막대는 이 모듈의 일정 데이터를 씁니다.
 */
(function () {
  var viewYM = null; // { y, m }  보고 있는 해·달 (0부터)
  var selectedDay = null;
  var WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

  function forceMonth(url) {
    if (/[?&]mode=/i.test(url)) url = url.replace(/([?&])mode=[^&]*/i, '$1mode=MONTH');
    else url += (url.indexOf('?') >= 0 ? '&' : '?') + 'mode=MONTH';
    if (!/[?&]ctz=/.test(url)) url += '&ctz=Asia%2FSeoul';
    if (!/[?&]hl=/.test(url)) url += '&hl=ko';
    return url;
  }
  // 붙여 넣은 값(삽입 주소, <iframe> 코드, iCal 주소, 캘린더 ID)을 구글 월간 삽입 주소로 바꿔요.
  function toEmbed(raw) {
    raw = String(raw || '').trim(); if (!raw) return '';
    var m = raw.match(/src=["']([^"']+)["']/); if (m && /<iframe/i.test(raw)) raw = m[1];
    raw = raw.replace(/&amp;/g, '&');
    var id = null;
    if (/^https:\/\/calendar\.google\.com\/calendar\/(u\/\d+\/)?embed\?/.test(raw)) return forceMonth(raw);
    var ical = raw.match(/^https:\/\/calendar\.google\.com\/calendar\/ical\/([^/]+)\/(public|private-[^/]+)\/basic\.ics/);
    if (ical) id = decodeURIComponent(ical[1]);
    else if (/^[^\s@<>"'\/]+@([\w-]+\.)+[a-z]{2,}$/i.test(raw)) id = raw;
    if (!id) return '';
    return forceMonth('https://calendar.google.com/calendar/embed?src=' + encodeURIComponent(id) + '&showTitle=0&showPrint=0');
  }

  // .ics 텍스트에서 일정(제목·날짜·시간)만 뽑아요. 한 줄이 길어 접힌 부분(공백으로 시작)도 합쳐요.
  function parseIcs(txt) {
    var lines = txt.replace(/\r/g, '').replace(/\n[ \t]/g, '').split('\n'), out = [], cur = null;
    lines.forEach(function (ln) {
      if (ln === 'BEGIN:VEVENT') cur = {};
      else if (ln === 'END:VEVENT') { if (cur && cur.date && cur.title) out.push(cur); cur = null; }
      else if (cur) {
        var k = ln.split(':')[0], v = ln.slice(ln.indexOf(':') + 1);
        if (/^SUMMARY/.test(k)) cur.title = v.replace(/\\,/g, ',').replace(/\\n/g, ' ').trim();
        else if (/^DTSTART/.test(k)) {
          var m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?/); if (!m) return;
          var date = m[1] + '-' + m[2] + '-' + m[3], time = m[4] ? m[4] + ':' + m[5] : '';
          if (m[7] && m[4]) { var dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); date = Dashboard.today(dt); time = ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2); }
          cur.date = date; cur.time = time;
        }
      }
    });
    return out;
  }

  var OLD_EVENTS = [
    ['10:00', '생활의기준 글쓰기'],
    ['14:00', '쇼츠 촬영'],
    ['21:00', '감사일기'],
    ['09:30', '주간 계획 정리'],
    ['15:00', '콘텐츠 일정 점검']
  ];
  var calCache = null, calFailed = false, calJob = null, migrating = false;
  function loadCal() {
    if (calCache) return Promise.resolve(calCache);
    if (calFailed) return Promise.reject(new Error('calendar'));
    if (!calJob) calJob = fetch('data/calendar.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('calendar');
      return r.json();
    }).then(function (j) { calCache = j; return j; }).catch(function (e) { calFailed = true; calJob = null; throw e; });
    return calJob;
  }
  loadCal().catch(function () {});
  function stripEx(s) { return String(s == null ? '' : s).replace(/\s*\(예시\)\s*/g, '').trim(); }
  function isLegacyEvents(events) {
    if (!events || !events.length) return false;
    if (JSON.stringify(events).indexOf('(예시)') !== -1) return true;
    if (events.length !== OLD_EVENTS.length) return false;
    for (var i = 0; i < OLD_EVENTS.length; i++) {
      if ((events[i].time || '') !== OLD_EVENTS[i][0]) return false;
      if (stripEx(events[i].title) !== OLD_EVENTS[i][1]) return false;
    }
    return true;
  }
  function fileEvents() { return (calCache && calCache.events) ? JSON.parse(JSON.stringify(calCache.events)) : null; }
  function migrate(d) {
    if (!d || d.mode === 'custom') return false;
    if (!calCache) return false;
    var next = fileEvents();
    if (d.mode === 'file' || isLegacyEvents(d.events)) {
      d.mode = 'file';
      d.ics = d.ics || [];
      if (JSON.stringify(d.events || []) !== JSON.stringify(next)) { d.events = next; return true; }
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
  function ownEvents(d) {
    if (d.mode === 'custom') return d.events || [];
    if (d.mode === 'file' && d.events && d.events.length) return d.events;
    return fileEvents() || [];
  }
  function allEvents(d, today) {
    var out = [];
    (d.events || []).forEach(function (e) { out.push({ id: e.id, date: e.date || today, time: e.time || '', title: e.title, src: 'manual' }); });
    (d.ics || []).forEach(function (e, i) { out.push({ id: 'ics-' + i, date: e.date, time: e.time || '', title: e.title, src: 'ics' }); });
    return out;
  }
  function monthCells(y, m) {
    var first = new Date(y, m, 1), startDow = (first.getDay() + 6) % 7; // 월요일 시작
    var start = new Date(y, m, 1 - startDow), days = [], i, d;
    for (i = 0; i < 42; i++) { d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); days.push(Dashboard.today(d)); }
    if (days.slice(35).every(function (dt) { return +dt.slice(5, 7) !== m + 1; })) days = days.slice(0, 35);
    return days;
  }
  function ymKey(y, m) { return y + '-' + ('0' + (m + 1)).slice(-2); }

  var HELP = '<details class="help"><summary aria-label="삽입 주소 얻는 법">' + Dashboard.icon('info') + '</summary><div class="help-pop"><strong>구글 캘린더 삽입 주소 얻는 법 (PC)</strong><ol>' +
    '<li>calendar.google.com 접속 → 오른쪽 위 ⚙ <b>설정</b></li>' +
    '<li>왼쪽 <b>내 캘린더의 설정</b>에서 보여 줄 캘린더 선택</li>' +
    '<li><b>캘린더 통합</b> → <b>삽입 코드</b>의 &lt;iframe …&gt; 전체를 복사</li>' +
    '<li>이 카드의 입력칸에 붙여 넣고 <b>연결</b></li></ol>' +
    '<p style="margin-top:8px">삽입 화면은 <b>월간 보기</b>로 열려요.<br>· 캘린더 ID나 <b>공개 주소(iCal)</b>를 넣어도 돼요.<br>· <b>공개로 설정한 캘린더</b>는 누구에게나 보여요. 공개하지 않은 캘린더는 그 구글 계정으로 로그인한 브라우저에서만 보일 수 있어요.<br>· <b>비밀 주소(iCal)</b>는 비밀번호와 같아요. 다른 사람에게 보여 주지 마세요.</p></div></details>';

  Dashboard.registerModule({
    id: 'calendar',
    title: '캘린더',
    icon: 'calendar',
    size: 'full',
    description: '월간 달력에 일정을 표시해요. 구글 캘린더 삽입(월간 보기)과 .ics 파일 가져오기도 할 수 있어요.',
    settings: [
      { key: 'embed', label: '구글 캘린더 삽입 주소', type: 'text', placeholder: 'https://calendar.google.com/calendar/embed?src=…', help: '삽입 코드(<iframe>) 전체, embed 주소, 캘린더 ID, 공개 iCal 주소 중 하나를 넣으세요. 화면은 월간 보기로 열려요.' }
    ],
    defaults: function () { return { mode: 'file', ics: [], events: [] }; },
    metric: function (ctx) {
      var d = ctx.data;
      ensure(d, ctx);
      if (d.mode !== 'custom' && !calCache) {
        loadCal().then(function () { ctx.refreshMetrics(); }).catch(function () {});
        return { label: '오늘 일정', value: '…', note: calFailed ? '일정 파일을 찾지 못했어요' : '일정을 불러오는 중' };
      }
      var today = ctx.today(), ev = allEvents(d, today);
      var cur = today + 'T' + Dashboard.nowHM();
      var todayN = ev.filter(function (e) { return e.date === today; }).length;
      var next = ev.filter(function (e) { return (e.date + 'T' + (e.time || '23:59')) >= cur; }).sort(function (a, b) { return (a.date + a.time) < (b.date + b.time) ? -1 : 1; })[0];
      return { label: '오늘 일정', value: todayN, unit: '개', note: next ? '다음 ' + (next.date === today ? next.time || '종일' : next.date.slice(5).replace('-', '/') + ' ' + (next.time || '')) + ' ' + next.title : '남은 일정 없음' };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      ensure(d, ctx);
      if (d.mode !== 'custom' && !calCache) {
        el.innerHTML = '<p class="muted small">' + (calFailed ? '일정 파일(data/calendar.json)을 찾지 못했어요.' : '일정을 불러오고 있어요…') + '</p>';
        if (!calFailed) loadCal().then(function () { ctx.rerender(); ctx.refreshMetrics(); }).catch(function () { ctx.rerender(); });
        return;
      }
      var today = ctx.today(), src = toEmbed(ctx.settings.embed);
      var seoulNow = Dashboard.seoulParts(new Date());
      if (!viewYM) viewYM = { y: Number(seoulNow.year), m: Number(seoulNow.month) - 1 };
      var cells = monthCells(viewYM.y, viewYM.m), evs = allEvents(d, today);
      var byDay = {}; evs.forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
      Object.keys(byDay).forEach(function (k) { byDay[k].sort(function (a, b) { return (a.time || '99') < (b.time || '99') ? -1 : 1; }); });
      var title = viewYM.y + '년 ' + (viewYM.m + 1) + '월';
      var monthKey = ymKey(viewYM.y, viewYM.m);
      var picked = selectedDay && byDay && /^\d{4}-\d{2}-\d{2}$/.test(selectedDay) ? selectedDay : today;
      function dayTitle(date) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
        return m ? Number(m[2]) + '월 ' + Number(m[3]) + '일' : (date || '');
      }
      function agendaInner(date) {
        var list = byDay[date] || [];
        var head = '<h3 class="cal-h">' + h(dayTitle(date)) + ' 일정</h3>';
        if (!list.length) return head + '<p class="small muted">이 날 일정이 없어요.</p>';
        return head + '<ul class="list">' + list.map(function (e) {
          return '<li><span class="routine-time">' + h(e.time || '종일') + '</span><span class="grow">' + h(e.title) + '</span></li>';
        }).join('') + '</ul>';
      }

      el.innerHTML =
        '<div class="cal-toolbar"><div class="cal-nav"><button type="button" class="btn small" data-cal="today">오늘</button>' +
        '<button type="button" class="icon-btn" data-cal="prev" aria-label="이전 달">' + ctx.icon('left') + '</button>' +
        '<button type="button" class="icon-btn" data-cal="next" aria-label="다음 달">' + ctx.icon('right') + '</button>' +
        '<strong class="cal-title" aria-live="polite">' + h(title) + '</strong></div></div>' +
        '<div class="cal-wrap"><section class="cal-month" aria-label="' + h(title) + ' 월간 달력">' +
        WEEKDAYS.map(function (w, i) { return '<div class="cal-weekday' + (i === 6 ? ' sun' : '') + '">' + w + '</div>'; }).join('') +
        cells.map(function (date) {
          var inMonth = date.slice(0, 7) === monthKey, isToday = date === today, list = byDay[date] || [];
          var more = list.length > 3;
          return '<div class="cal-day' + (isToday ? ' today' : '') + (date === picked ? ' selected' : '') + (inMonth ? '' : ' outside') + '" data-day="' + h(date) + '">' +
            '<div class="cal-day-head"><span class="cal-date">' + (date.slice(-2) === '01' ? (Number(date.slice(5, 7)) + '월 ') : '') + Number(date.slice(8, 10)) + '</span>' +
            (list.length ? '<span class="cal-count">' + list.length + '</span>' : '') + '</div>' +
            list.slice(0, 3).map(function (e) {
              return '<div class="cal-event ' + (e.src === 'ics' ? 'ics' : '') + '" title="' + h((e.time || '종일') + ' ' + e.title) + '"><span class="cal-event-dot"></span><span>' + (e.time ? h(e.time) + ' ' : '') + h(e.title) + '</span></div>';
            }).join('') +
            (more ? '<div class="cal-more">+' + (list.length - 3) + '</div>' : '') +
            '</div>';
        }).join('') +         '</section></div>' +
        '<div class="cal-agenda" data-agenda>' + agendaInner(picked) + '</div>' +
        '<p class="data-note">파란 동그라미는 오늘, 점은 그 날의 일정이에요. 날짜를 누르면 아래 일정 추가의 날짜가 바뀌고, 휴대폰에서는 그날 목록이 달력 아래에 열려요. 화면 위쪽의 <b>다음 일정</b>은 이 달력의 가장 가까운 일정을 보여 줘요.</p>' +

        '<h3 class="cal-h">일정 추가</h3>' +
        '<form class="field" data-add><input type="date" name="date" value="' + today + '" aria-label="날짜"><input type="time" name="time" value="" style="max-width:120px" aria-label="시간"><input type="text" name="title" maxlength="80" placeholder="일정 이름" aria-label="일정 이름"><button class="btn small primary">추가</button></form>' +
        (function () {
          var todayList = evs.filter(function (e) { return e.date === today && e.src === 'manual'; }).sort(function (a, b) { return (a.time || '') < (b.time || '') ? -1 : 1; });
          return '<h3 class="cal-h">오늘 일정 <span class="chip gray">직접 적는 목록</span></h3>' +
            (todayList.length ? '<ul class="list">' + todayList.map(function (e) { return '<li><span class="routine-time" style="width:48px">' + h(e.time || '종일') + '</span><span class="grow">' + h(e.title) + '</span><button class="icon-btn" data-del="' + e.id + '" aria-label="일정 삭제">' + ctx.icon('trash') + '</button></li>'; }).join('') + '</ul>' : '<p class="empty">오늘 직접 적은 일정이 없어요.</p>');
        })() +

        (src
          ? '<h3 class="cal-h">구글 캘린더 <span class="chip gray">월간 보기</span></h3><iframe class="cal-frame cal-frame-month" src="' + h(src) + '" title="구글 캘린더 월간 보기" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe><div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span class="small muted">구글 캘린더 삽입 화면 · 월간 보기</span><span>' + HELP + '</span></div>'
          : '<form class="stack" data-connect style="padding:12px;border:1px dashed var(--line);border-radius:10px;background:#FAFCFF;margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:center"><strong class="small">구글 캘린더 연결 (월간 보기)</strong>' + HELP + '</div><div class="field"><input type="text" name="embed" placeholder="삽입 코드나 캘린더 주소를 붙여 넣기" aria-label="구글 캘린더 삽입 주소"><button class="btn primary small">연결</button></div><p class="small muted">로그인 연동 없이, 캘린더의 \'삽입 코드\'만 있으면 돼요. 화면은 월간 보기로 열려요.</p></form>') +

        (function () {
          var up = (d.ics || []).filter(function (e) { return e.date >= today; }).sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; }).slice(0, 8);
          return '<h3 class="cal-h">ICS 파일 <span class="chip gray">가져오기</span></h3>' +
            (up.length ? '<ul class="list">' + up.map(function (e) { return '<li><span class="small muted" style="width:44px">' + h(e.date.slice(5).replace('-', '/')) + '</span><span class="routine-time" style="width:44px">' + h(e.time || '종일') + '</span><span class="grow small">' + h(e.title) + '</span></li>'; }).join('') + '</ul>' : '<p class="small muted">구글 캘린더에서 내려받은 .ics 파일을 가져오면 월간 달력과 상단 다음 일정에도 반영돼요. (반복 일정은 첫 일정만 읽어요)</p>') +
            '<label class="btn small" style="margin-top:6px">' + ctx.icon('upload') + 'ICS 파일 가져오기<input type="file" accept=".ics,text/calendar" hidden></label>' + (d.ics && d.ics.length ? ' <button type="button" class="btn small ghost" data-clear-ics>지우기</button>' : '');
        })();

      el.querySelector('[data-cal="prev"]').addEventListener('click', function () { viewYM.m--; if (viewYM.m < 0) { viewYM.m = 11; viewYM.y--; } ctx.rerender(); });
      el.querySelector('[data-cal="next"]').addEventListener('click', function () { viewYM.m++; if (viewYM.m > 11) { viewYM.m = 0; viewYM.y++; } ctx.rerender(); });
      el.querySelector('[data-cal="today"]').addEventListener('click', function () { var g = Dashboard.seoulParts(new Date()); viewYM = { y: Number(g.year), m: Number(g.month) - 1 }; ctx.rerender(); });
      el.querySelectorAll('.cal-day[data-day]').forEach(function (dayEl) {
        dayEl.addEventListener('click', function () {
          selectedDay = dayEl.dataset.day;
          var inp = el.querySelector('[data-add] [name=date]'); if (inp) { inp.value = selectedDay; inp.focus(); }
          el.querySelectorAll('.cal-day').forEach(function (x) { x.classList.toggle('selected', x === dayEl); });
          var agenda = el.querySelector('[data-agenda]'); if (agenda) agenda.innerHTML = agendaInner(selectedDay);
        });
      });
      var c = el.querySelector('[data-connect]');
      if (c) c.addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation(); var v = e.target.embed.value.trim();
        if (!toEmbed(v)) { ctx.toast('구글 캘린더 주소가 아니에요. ⓘ 안내를 확인해 주세요'); return; }
        var s = ctx.settings; s.embed = v; ctx.saveSettings(s); ctx.toast('캘린더를 연결했어요 · 월간 보기로 열려요');
      });
      el.querySelector('[data-add]').addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation();
        var t = e.target.elements.namedItem('title').value.trim(); if (!t) return;
        if (d.mode !== 'custom') { d.events = JSON.parse(JSON.stringify(ownEvents(d))); d.mode = 'custom'; }
        d.events.push({ id: Date.now(), date: e.target.elements.namedItem('date').value || today, time: e.target.elements.namedItem('time').value || '', title: t });
        ctx.save(d);
      });
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-del]');
        if (b) { if (d.mode !== 'custom') { d.events = JSON.parse(JSON.stringify(ownEvents(d))); d.mode = 'custom'; } d.events = d.events.filter(function (x) { return String(x.id) !== b.dataset.del; }); ctx.save(d); }
        else if (e.target.closest('[data-clear-ics]')) { d.ics = []; ctx.save(d); }
      });
      var file = el.querySelector('input[type=file]');
      if (file) file.addEventListener('change', function (e) {
        var f = e.target.files[0]; if (!f) return; var r = new FileReader();
        r.onload = function () { var ev = parseIcs(String(r.result)); if (!ev.length) { ctx.toast('일정을 찾지 못했어요. .ics 파일이 맞나요?'); return; } d.ics = ev.slice(0, 300); ctx.save(d); ctx.toast(ev.length + '개 일정을 가져왔어요'); };
        r.readAsText(f);
      });
    }
  });
})();
