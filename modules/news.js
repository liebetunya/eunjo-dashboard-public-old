/* 뉴스 — 기본 화면은 그날 아침 합본 브리핑(data/briefing.json)이에요.
 * 스키마: date, dow, title, spokenAt, note, order[], sections[].id/title/items[].title/text/links[].label/url
 * title 이 비어 있으면 본문만 보여요. 본문이 "짧은 표지. 이어지는 문장"이면 그 표지만 제목으로 꺼내요.
 * 예전 파일처럼 title 이 있으면 그 제목을 그대로 써요.
 * 항목이 있는 섹션만 order 순서로 보여요. 비어 있거나 없는 섹션(예: 기업마당)은 자리를 만들지 않아요.
 * 언론사 RSS 헤드라인은 아래쪽 접힘에만 있어요. 브리핑 파일이 없으면 RSS를 브리핑인 것처럼 보여주지 않아요.
 *
 * RSS: GitHub Actions가 data/news/<피드>.json 으로 저장하고, 이 모듈은 그 JSON만 읽어요.
 */
(function () {
  var CATS = [{ id: 'general', name: '종합' }, { id: 'economy', name: '경제' }, { id: 'it', name: 'IT·과학' }];
  var BASE = 'data/news/';
  var BRIEFING_URL = 'data/briefing.json';
  var DEFAULT_ORDER = ['world', 'realestate', 'stocks', 'invest', 'amway', 'gossip', 'insurance', 'bizinfo'];
  var index = null, indexJob = null, cache = {};

  function getIndex() {
    if (index) return Promise.resolve(index);
    if (!indexJob) indexJob = fetch(BASE + 'index.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { index = j; return j; });
    return indexJob;
  }
  function getFeed(id, force) {
    if (cache[id] && !force && Date.now() - cache[id].at < 5 * 60 * 1000) return Promise.resolve(cache[id].json);
    return fetch(BASE + encodeURIComponent(id) + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { cache[id] = { at: Date.now(), json: j }; return j; });
  }
  function ago(iso) {
    if (!iso) return ''; var t = new Date(iso).getTime(); if (isNaN(t)) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return '방금'; if (m < 60) return m + '분 전'; if (m < 1440) return Math.floor(m / 60) + '시간 전';
    var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function stamp(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    var g = Dashboard.seoulParts(d);
    return Number(g.month) + '/' + Number(g.day) + ' ' + g.hour + ':' + g.minute;
  }
  function spokenHM(iso) {
    if (!iso) return '';
    var d = new Date(iso); if (isNaN(d.getTime())) return '';
    var g = Dashboard.seoulParts(d);
    return g.hour + ':' + g.minute;
  }
  function leadTitle(text) {
    var t = String(text || '').trim();
    var m = t.match(/^(.{2,22}?)(?:입니다|이에요|예요)\.\s+\S/);
    if (!m) return '';
    var lead = m[1].replace(/^(?:첫째|둘째|셋째|넷째|다음으로|마지막으로)\s*[,，]?\s*/, '').trim();
    return lead.length >= 2 ? lead : '';
  }
  function previewLine(items) {
    var it = (items && items[0]) || {};
    var raw = String(it.title || '').trim();
    if (!raw) {
      var text = String(it.text || '').replace(/\s+/g, ' ').trim();
      var sentence = text.split(/[.。]/)[0];
      raw = sentence || text;
    }
    raw = raw.replace(/\s+/g, ' ').trim();
    if (raw.length > 42) raw = raw.slice(0, 42) + '…';
    return raw;
  }
  function orderedSections(doc) {
    var list = ((doc && doc.sections) || []).filter(function (s) {
      return s && Array.isArray(s.items) && s.items.some(function (it) { return it && (String(it.title || '').trim() || String(it.text || '').trim()); });
    });
    var order = (doc && Array.isArray(doc.order) && doc.order.length) ? doc.order : DEFAULT_ORDER;
    var rank = {};
    order.forEach(function (id, i) { rank[id] = i; });
    return list.slice().sort(function (a, b) {
      var ra = Object.prototype.hasOwnProperty.call(rank, a.id) ? rank[a.id] : 1000 + list.indexOf(a);
      var rb = Object.prototype.hasOwnProperty.call(rank, b.id) ? rank[b.id] : 1000 + list.indexOf(b);
      return ra - rb;
    });
  }

  Dashboard.registerModule({
    id: 'news',
    title: '아침 브리핑',
    icon: 'news',
    size: 'half',
    multiple: true,
    description: '그날 아침 들은 합본 브리핑을 보여 줘요. 언론사 RSS 헤드라인은 아래쪽에 따로 있어요.',
    settings: [
      { key: 'count', label: 'RSS 헤드라인 개수', type: 'number', default: 8, help: '언론사 헤드라인 접힘에 쓰는 개수. 3~20개' }
    ],
    render: function (el, ctx) {
      var h = ctx.h, s = ctx.settings;
      var rssOpen = s.view === 'headlines';
      el.innerHTML = '<div data-briefing><p class="muted small">아침 브리핑을 불러오고 있어요…</p></div>' +
        '<details class="fold news-rss"' + (rssOpen ? ' open' : '') + '><summary>언론사 헤드라인 (RSS, 브리핑 아님)</summary><div data-rss></div></details>';
      renderBriefing(el.querySelector('[data-briefing]'), ctx);
      renderRss(el.querySelector('[data-rss]'), ctx);
    }
  });

  function renderBriefing(box, ctx) {
    var h = ctx.h, today = ctx.today();
    fetch(BRIEFING_URL, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('missing');
      return r.json();
    }).then(function (doc) {
      if (!doc || !Array.isArray(doc.sections)) throw new Error('shape');
      var sections = orderedSections(doc);
      var when = (doc.date || '') + (doc.dow ? ' (' + doc.dow + ')' : '');
      var isToday = !!(doc.date && doc.date === today);
      var banner = isToday
        ? '오늘 ' + when + ' ' + (doc.title || '아침 합본 브리핑')
        : (when || '날짜 없음') + ' ' + (doc.title || '아침 합본 브리핑') + (doc.date ? ' · 오늘(' + today + ') 날짜가 아니에요' : '');
      var spoken = spokenHM(doc.spokenAt);
      var html = '<div class="briefing-banner ' + (isToday ? 'is-today' : 'is-stale') + '" data-briefing-date="' + h(doc.date || '') + '">' + h(banner) +
        (spoken ? '<span class="briefing-kicker">음성 ' + h(spoken) + '</span>' : '') + '</div>';
      if (!sections.length) {
        html += '<p class="empty">이 브리핑 파일에 표시할 항목이 없어요.</p>';
        box.innerHTML = html;
        return;
      }
      html += sections.map(function (sec) {
        var items = (sec.items || []).filter(function (it) { return it && (String(it.title || '').trim() || String(it.text || '').trim()); });
        var title = String(sec.title || '').trim() || '이 묶음';
        var secIcon = { world: 'sun', realestate: 'home', stocks: 'chart', invest: 'target', amway: 'flag', gossip: 'quote', insurance: 'info', bizinfo: 'news' }[sec.id] || 'news';
        var body = items.map(function (it) {
          var text = it.text == null ? '' : String(it.text);
          var itemTitle = String(it.title || '').trim() || leadTitle(text);
          var links = (it.links || []).filter(function (l) { return l && (l.label || l.url); });
          var linkHtml = links.length ? '<div class="briefing-links">' + links.map(function (l) {
            var url = ctx.safeUrl(l.url || '');
            var label = l.label || l.url || '링크';
            return url ? '<a href="' + h(url) + '" target="_blank" rel="noopener noreferrer">' + h(label) + '</a>' : '<span>' + h(label) + '</span>';
          }).join('') + '</div>' : '';
          return '<article class="briefing-item' + (itemTitle ? '' : ' text-only') + '">' + (itemTitle ? '<strong>' + h(itemTitle) + '</strong>' : '') +
            (text ? '<p>' + h(text) + '</p>' : '') + linkHtml + '</article>';
        }).join('');
        return '<details class="briefing-acc" data-section="' + h(sec.id || '') + '"><summary><span class="briefing-acc-title"><span class="mini-ico">' + ctx.icon(secIcon) + '</span>' + h(title) + '</span><span class="briefing-acc-count">' + items.length + '</span><span class="briefing-acc-preview">' + h(previewLine(items)) + '</span></summary><div class="briefing-acc-body">' + body + '</div></details>';
      }).join('');
      box.innerHTML = html;
    }).catch(function () {
      box.innerHTML = '<p class="empty">아침 브리핑 파일(data/briefing.json)을 찾지 못했어요. 아래 언론사 헤드라인은 이 브리핑이 아니에요.</p>';
    });
  }

  function renderRss(el, ctx) {
    var h = ctx.h, s = ctx.settings, count = Math.min(20, Math.max(3, Number(s.count) || 8));
    el.innerHTML = '<div class="segmented" role="group" aria-label="뉴스 분야" data-cats>' + CATS.map(function (c) { return '<button type="button" data-cat="' + c.id + '">' + c.name + '</button>'; }).join('') + '</div>' +
      '<div class="field" style="margin-top:8px"><select aria-label="언론사 고르기" data-outlet><option>불러오는 중…</option></select><button class="btn small" data-refresh title="새로 불러오기" aria-label="새로 불러오기">' + ctx.icon('refresh') + '</button></div>' +
      '<div data-list style="margin-top:8px"><p class="muted small">헤드라인을 불러오고 있어요…</p></div><p class="data-note" data-note></p>';
    var sel = el.querySelector('[data-outlet]'), list = el.querySelector('[data-list]'), note = el.querySelector('[data-note]');
    var cat = s.category || 'general';

    function feedsOf(idx, c) { return idx.feeds.filter(function (f) { return f.category === c && f.ok; }); }
    function fillOutlets(idx) {
      var feeds = feedsOf(idx, cat), cur = s.feed || 'all';
      if (cur !== 'all' && !feeds.some(function (f) { return f.id === cur; })) cur = 'all';
      sel.innerHTML = '<option value="all"' + (cur === 'all' ? ' selected' : '') + '>전체 모아보기 (' + feeds.length + '곳)</option>' + feeds.map(function (f) { return '<option value="' + h(f.id) + '"' + (f.id === cur ? ' selected' : '') + '>' + h(f.name) + '</option>'; }).join('');
      el.querySelectorAll('[data-cat]').forEach(function (b) { var on = b.dataset.cat === cat; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    }
    function show(idx, force) {
      var feeds = feedsOf(idx, cat), pick = sel.value, use = pick === 'all' ? feeds : feeds.filter(function (f) { return f.id === pick; });
      list.innerHTML = '<p class="muted small">헤드라인을 불러오고 있어요…</p>';
      Promise.all(use.map(function (f) { return getFeed(f.id, force).catch(function () { return null; }); })).then(function (all) {
        var items = [], upd = '';
        all.forEach(function (j) { if (!j) return; upd = upd < j.updatedAt ? j.updatedAt : upd; (j.items || []).slice(0, pick === 'all' ? 6 : 20).forEach(function (it) { items.push({ t: it.title, l: it.link, d: it.pubDate, o: j.name }); }); });
        items.sort(function (a, b) { return (b.d || '') < (a.d || '') ? -1 : (b.d || '') > (a.d || '') ? 1 : 0; });
        items = items.slice(0, count);
        if (!items.length) { list.innerHTML = '<p class="empty">지금은 헤드라인이 없어요.</p>'; return; }
        list.innerHTML = '<ol class="list news-list">' + items.map(function (it, i) {
          var url = ctx.safeUrl(it.l);
          return '<li><span class="news-rank">' + (i + 1) + '</span><span class="grow">' + (url ? '<a href="' + h(url) + '" target="_blank" rel="noopener noreferrer">' + h(it.t) + '</a>' : h(it.t)) + '<small>' + h(it.o) + (it.d ? ' · ' + h(ago(it.d)) : '') + '</small></span></li>';
        }).join('') + '</ol>';
        note.textContent = '출처: 각 언론사 공개 RSS · 제목과 링크만 보여 줘요 · 자동 갱신 ' + stamp(upd || idx.updatedAt) + ' (30분마다). 이 목록은 아침 브리핑이 아니에요.';
      });
    }
    getIndex().then(function (idx) {
      fillOutlets(idx); show(idx, false);
      sel.addEventListener('change', function () { ctx.settings.feed = sel.value; ctx.saveQuiet(); show(idx, false); });
      el.querySelector('[data-cats]').addEventListener('click', function (e) {
        var b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; ctx.settings.category = cat; ctx.settings.feed = 'all'; ctx.saveQuiet(); fillOutlets(idx); show(idx, false);
      });
      el.querySelector('[data-refresh]').addEventListener('click', function () { show(idx, true); });
    }).catch(function () {
      list.innerHTML = '<p class="empty">헤드라인 파일(data/news)을 찾지 못했어요. 파일로 직접 열었다면 인터넷 주소(GitHub Pages)에서 열어 보세요.</p>'; sel.innerHTML = '<option>-</option>';
    });
  }
})();
