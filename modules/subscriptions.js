/* 구독관리 — data/subscriptions.json 을 읽어요. 다른 작업이 금액을 채워요.
 * 이 파일은 항목을 지어내지 않아요. 고친 내용은 저장소가 아니라 그 JSON에만 있어요. */
(function () {
  var fileState = { phase: 'idle', failed: false, data: null };
  var fileJob = null;

  function clean(v) { return String(v == null ? '' : v).trim(); }
  function currencyKey(c) {
    var u = clean(c).toUpperCase();
    if (u === 'KRW' || u === '원' || u === 'WON') return 'KRW';
    if (u === 'USD' || u === 'US$' || u === '$') return 'USD';
    return u || 'KRW';
  }
  function amountOf(v) {
    if (v == null || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function normalizeItem(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var name = clean(raw.name);
    if (!name) return null;
    var next = clean(raw.next);
    return {
      name: name,
      amount: amountOf(raw.amount),
      currency: currencyKey(raw.currency),
      cycle: clean(raw.cycle),
      next: /^\d{4}-\d{2}-\d{2}$/.test(next) ? next : '',
      status: clean(raw.status) || '유지',
      memo: clean(raw.memo)
    };
  }
  function normalizeFile(j) {
    if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
    var items = [];
    (Array.isArray(j.items) ? j.items : []).forEach(function (raw) {
      var item = normalizeItem(raw);
      if (item) items.push(item);
    });
    return { updated: clean(j.updated), items: items };
  }
  function monthlyOf(item) {
    if (!item || item.status === '해지됨' || item.amount == null) return 0;
    var n = item.amount;
    if (n < 0) n = 0;
    if (item.cycle === '년') return n / 12;
    return n;
  }
  function daysUntil(next, today) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next || '') || !/^\d{4}-\d{2}-\d{2}$/.test(today || '')) return null;
    var a = Date.parse(next + 'T12:00:00+09:00');
    var b = Date.parse(today + 'T12:00:00+09:00');
    if (!isFinite(a) || !isFinite(b)) return null;
    return Math.round((a - b) / 864e5);
  }
  function isSoon(item, today) {
    if (!item || item.status === '해지됨') return false;
    var days = daysUntil(item.next, today);
    return days != null && days >= 0 && days <= 7;
  }
  function totals(items) {
    var map = {};
    (items || []).forEach(function (item) {
      var add = monthlyOf(item);
      if (!add) return;
      var key = item.currency || 'KRW';
      map[key] = (map[key] || 0) + add;
    });
    var order = [];
    if (map.KRW) order.push('KRW');
    if (map.USD) order.push('USD');
    Object.keys(map).sort().forEach(function (key) {
      if (key !== 'KRW' && key !== 'USD') order.push(key);
    });
    return order.map(function (key) { return { currency: key, amount: map[key] }; });
  }
  function formatMoney(amount, currency) {
    var n = amount == null ? 0 : amount;
    if (currency === 'USD') {
      var cents = Math.round(n * 100) / 100;
      var text = cents.toLocaleString('en-US', { minimumFractionDigits: cents % 1 ? 2 : 0, maximumFractionDigits: 2 });
      return 'US$' + text;
    }
    if (currency === 'KRW') return Math.round(n).toLocaleString('ko-KR') + '원';
    var rounded = Math.round(n * 100) / 100;
    return rounded.toLocaleString('ko-KR') + (currency ? ' ' + currency : '');
  }
  function formatTotal(sum, currency) {
    if (currency === 'KRW') return formatMoney(Math.round(sum), 'KRW');
    if (currency === 'USD') return formatMoney(Math.round(sum * 100) / 100, 'USD');
    return formatMoney(Math.round(sum * 100) / 100, currency);
  }
  function cycleLabel(cycle) {
    if (cycle === '월') return '매월';
    if (cycle === '년') return '매년';
    return cycle;
  }
  function statusChip(status, h) {
    if (status === '유지') return '<span class="chip green">' + h(status) + '</span>';
    if (status === '해지 예정') return '<span class="chip attention">' + h(status) + '</span>';
    if (status === '해지됨') return '<span class="chip gray">' + h(status) + '</span>';
    return '<span class="chip gray">' + h(status) + '</span>';
  }
  function ddayChip(item, today, h) {
    var days = daysUntil(item.next, today);
    if (days == null) return '';
    var label = days === 0 ? 'D-day' : days > 0 ? 'D-' + days : 'D+' + (-days);
    if (item.status === '해지됨') return '<span class="chip gray">' + h(label) + '</span>';
    if (days >= 0 && days <= 7) return '<span class="chip attention">곧 결제 ' + h(label) + '</span>';
    if (days < 0) return '<span class="chip red">결제 지남 ' + h(label) + '</span>';
    return '<span class="chip gray">' + h(label) + '</span>';
  }
  function sortItems(items, today) {
    return (items || []).slice().sort(function (a, b) {
      var ac = a.status === '해지됨' ? 1 : 0;
      var bc = b.status === '해지됨' ? 1 : 0;
      if (ac !== bc) return ac - bc;
      var ad = daysUntil(a.next, today);
      var bd = daysUntil(b.next, today);
      if (ad == null && bd == null) return 0;
      if (ad == null) return 1;
      if (bd == null) return -1;
      return ad - bd;
    });
  }
  function whenLabel(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime()) || !Dashboard.seoulParts) return '';
    var g = Dashboard.seoulParts(d);
    return Number(g.year) + '.' + g.month + '.' + g.day + ' ' + g.hour + ':' + g.minute;
  }
  var SUB_LOGOS = [
    { re: /grok/i, src: 'assets/subs/grok.png' },
    { re: /쿠팡|coupang/i, src: 'assets/subs/coupang.png' },
    { re: /youtube/i, src: 'assets/subs/youtube.svg' },
    { re: /gemini/i, src: 'assets/subs/gemini.svg' },
    { re: /chatgpt|openai/i, src: 'assets/subs/openai.svg' }
  ];
  function subLogo(name, h) {
    var i, hit = null;
    for (i = 0; i < SUB_LOGOS.length; i++) if (SUB_LOGOS[i].re.test(name || '')) { hit = SUB_LOGOS[i]; break; }
    if (hit) return '<img class="sub-logo" src="' + hit.src + '" alt="" width="28" height="28">';
    var letter = String(name || '?').trim().charAt(0) || '?';
    return '<span class="sub-letter" aria-hidden="true">' + h(letter) + '</span>';
  }
  function renderSubs(data, today, h) {
    data = data || { updated: '', items: [] };
    var items = data.items || [];
    if (!items.length) return '<p class="empty">등록된 구독이 없어요.</p>';
    var sums = totals(items);
    var sumHtml = sums.length
      ? sums.map(function (row) {
        return '<div><span>한 달 합계</span><b>' + h(formatTotal(row.amount, row.currency)) + '</b></div>';
      }).join('')
      : '<div><span>한 달 합계</span><b>' + h(formatMoney(0, 'KRW')) + '</b></div>';
    var note = '매년 구독은 12로 나눈 금액이에요. 해지된 항목과 금액이 비어 있는 항목은 합계에서 빼요.';
    var updated = whenLabel(data.updated);
    var rows = sortItems(items, today).map(function (item) {
      var soon = isSoon(item, today);
      var late = item.status !== '해지됨' && daysUntil(item.next, today) != null && daysUntil(item.next, today) < 0;
      var cls = 'sub-item' + (soon ? ' is-soon' : late ? ' is-late' : '');
      var pay = '<b>' + h(item.amount == null ? '금액 미확인' : formatMoney(item.amount, item.currency)) + '</b>';
      var cycle = cycleLabel(item.cycle);
      return '<article class="' + cls + '"><div class="sub-top"><div class="sub-name">' + subLogo(item.name, h) + '<strong>' + h(item.name) + '</strong></div>' + statusChip(item.status, h) + '</div>' +
        '<p class="sub-pay">' + pay + (cycle ? '<span>' + h(cycle) + '</span>' : '') + ddayChip(item, today, h) + '</p>' +
        (item.memo ? '<p class="sub-memo">' + h(item.memo) + '</p>' : '') + '</article>';
    }).join('');
    return '<div class="sub-total" aria-label="한 달 구독 합계">' + sumHtml + '</div>' +
      '<p class="sub-note">' + h(note) + (updated ? ' · ' + h(updated) + ' 기준' : '') + '</p>' + rows;
  }
  function loadFile() {
    if (fileState.phase === 'ready' || fileState.phase === 'loading') return fileJob;
    fileState.phase = 'loading';
    fileJob = fetch('data/subscriptions.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('subscriptions');
      return r.json();
    }).then(function (j) {
      var data = normalizeFile(j);
      if (!data) throw new Error('shape');
      fileState.data = data;
      fileState.failed = false;
      fileState.phase = 'ready';
      return data;
    }).catch(function () {
      fileState.failed = true;
      fileState.phase = 'ready';
      fileState.data = null;
      return null;
    });
    return fileJob;
  }

  Dashboard.registerModule({
    id: 'subscriptions',
    title: '구독관리',
    icon: 'wallet',
    size: 'half',
    description: '구독 이름, 금액, 다음 결제일, 유지·해지 상태. data/subscriptions.json 을 읽어요.',
    defaults: function () { return {}; },
    metric: function (ctx) {
      if (fileState.phase !== 'ready') {
        loadFile().then(function () { ctx.refreshMetrics(); });
        return null;
      }
      if (fileState.failed || !fileState.data) return null;
      var items = fileState.data.items || [];
      var active = items.filter(function (item) { return item.status !== '해지됨'; }).length;
      var sums = totals(items);
      if (!items.length) return { label: '구독', value: '0', unit: '건', note: '등록된 구독이 없어요' };
      return {
        label: '한 달 구독',
        value: sums.length ? formatTotal(sums[0].amount, sums[0].currency) : '0',
        note: '내는 구독 ' + active + '건' + (sums.length > 1 ? ' · ' + formatTotal(sums[1].amount, sums[1].currency) : '')
      };
    },
    render: function (el, ctx) {
      if (fileState.phase !== 'ready') {
        el.innerHTML = '<p class="muted small">구독을 불러오고 있어요…</p>';
        loadFile().then(function () { ctx.rerender(); ctx.refreshMetrics(); });
        return;
      }
      if (fileState.failed || !fileState.data) {
        el.innerHTML = '<p class="empty">구독 파일(data/subscriptions.json)을 찾지 못했어요.</p>';
        return;
      }
      el.innerHTML = renderSubs(fileState.data, ctx.today(), ctx.h);
    }
  });

  if (typeof window !== 'undefined' && typeof fetch === 'function') loadFile();

  var api = {
    normalizeFile: normalizeFile,
    monthlyOf: monthlyOf,
    daysUntil: daysUntil,
    isSoon: isSoon,
    totals: totals,
    formatMoney: formatMoney,
    formatTotal: formatTotal,
    renderSubs: renderSubs
  };
  if (typeof module !== 'undefined' && module.exports && typeof window === 'undefined') module.exports = api;
})();
