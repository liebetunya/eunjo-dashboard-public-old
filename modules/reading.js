/* 지금 읽는 책 — data/reading.json 의 책을 모두 보여요. 고친 내용은 이 브라우저에만 저장돼요. */
(function () {
  var OLD_TITLE = '부자아빠의 비즈니스 스쿨';
  var cache = null, failed = false, job = null, migrating = false;
  function loadFile() {
    if (cache) return Promise.resolve(cache);
    if (failed) return Promise.reject(new Error('reading'));
    if (!job) job = fetch('data/reading.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('reading');
      return r.json();
    }).then(function (j) { cache = j; return j; }).catch(function (e) { failed = true; job = null; throw e; });
    return job;
  }
  loadFile().catch(function () {});
  function stripEx(s) { return String(s == null ? '' : s).replace(/\s*\(예시\)\s*/g, '').trim(); }
  function fileBooks() { return (cache && cache.books) ? JSON.parse(JSON.stringify(cache.books)) : null; }
  function isLegacy(d) {
    if (!d) return false;
    if (JSON.stringify(d).indexOf('(예시)') !== -1) return true;
    if (d.books && d.books.length) return false;
    var title = stripEx(d.title || '');
    var note = String(d.note || '').trim();
    if (!d.title && !d.books) return true;
    return title === OLD_TITLE && !note;
  }
  function migrate(d) {
    if (!d || d.mode === 'custom') return false;
    if (!cache) return false;
    var books = fileBooks();
    if (d.mode === 'file' || isLegacy(d)) {
      d.mode = 'file';
      delete d.title;
      delete d.note;
      if (JSON.stringify(d.books || []) !== JSON.stringify(books)) { d.books = books; return true; }
      return !d.books;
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
  function shownBooks(d) {
    if (d.mode === 'custom' && d.books && d.books.length) return d.books;
    if (d.mode === 'custom' && d.title) return [{ title: d.title, author: '', note: d.note || '', status: '' }];
    return d.books || fileBooks() || [];
  }

  Dashboard.registerModule({
    id: 'reading',
    title: '지금 읽는 책',
    icon: 'note',
    size: 'half',
    description: '지금 읽는 책을 모두 보여 줘요. 한 줄은 이 브라우저에만 저장돼요.',
    defaults: function () { return { mode: 'file', books: [] }; },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      ensure(d, ctx);
      if (d.mode !== 'custom' && !cache) {
        el.innerHTML = '<p class="muted small">' + (failed ? '책 파일(data/reading.json)을 찾지 못했어요.' : '책을 불러오고 있어요…') + '</p>';
        if (!failed) loadFile().then(function () { ctx.rerender(); }).catch(function () { ctx.rerender(); });
        return;
      }
      var books = shownBooks(d);
      var timer;
      el.innerHTML = books.map(function (b, i) {
        return '<article class="reading-book" data-book="' + i + '"><p class="quote"><span class="mini-ico">' + ctx.icon('book') + '</span>『' + h(b.title || '') + '』</p>' +
          '<p class="small muted">' + h([b.author, b.status].filter(Boolean).join(' · ')) + '</p>' +
          '<label class="small">한 줄<input type="text" data-note="' + i + '" maxlength="200" value="' + h(b.note || '') + '" aria-label="' + h(b.title || '책') + ' 한 줄"></label></article>';
      }).join('') + '<p class="data-note" data-st>적는 대로 이 브라우저에만 저장돼요</p>';
      var st = el.querySelector('[data-st]');
      el.addEventListener('input', function (e) {
        var input = e.target.closest('[data-note]');
        if (!input) return;
        clearTimeout(timer);
        st.textContent = '저장 중…';
        timer = setTimeout(function () {
          if (d.mode !== 'custom') { d.books = JSON.parse(JSON.stringify(shownBooks(d))); d.mode = 'custom'; delete d.title; delete d.note; }
          var i = Number(input.dataset.note);
          if (d.books[i]) d.books[i].note = input.value;
          ctx.saveQuiet(d);
          st.textContent = '저장했어요';
        }, 400);
      });
    }
  });
})();
