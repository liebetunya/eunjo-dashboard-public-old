/* 날씨 — Open-Meteo(무료, API 키 없음)로 지금 날씨 · 8시간 예보 · 3일 예보 · 미세먼지를 보여 줘요.
 * 기본 지역: 평택 동삭동. 지역을 바꾸려면 config.js 의 settings.place 를 바꾸거나, 카드의 ⚙ 설정에서 고르세요.
 * 동삭동 좌표는 동네 중심(위도 37.0152, 경도 127.0999)이에요. 번지 주소는 적지 않아요.
 * 지역을 더 추가하려면 아래 PLACES 목록에 한 줄 더 적으면 돼요 (위도 lat, 경도 lon). */
(function () {
  var PLACES = [
    { value: 'dongsak', label: '평택 동삭동', lat: 37.0152, lon: 127.0999 },
    { value: 'dongtan', label: '화성 동탄', lat: 37.2005, lon: 127.0727 },
    { value: 'seoul', label: '서울', lat: 37.5665, lon: 126.978 },
    { value: 'suwon', label: '수원', lat: 37.2636, lon: 127.0286 },
    { value: 'pangyo', label: '성남 판교', lat: 37.3947, lon: 127.1112 },
    { value: 'incheon', label: '인천', lat: 37.4563, lon: 126.7052 },
    { value: 'daejeon', label: '대전', lat: 36.3504, lon: 127.3845 },
    { value: 'daegu', label: '대구', lat: 35.8714, lon: 128.6014 },
    { value: 'gwangju', label: '광주', lat: 35.1595, lon: 126.8526 },
    { value: 'busan', label: '부산', lat: 35.1796, lon: 129.0756 },
    { value: 'jeju', label: '제주', lat: 33.4996, lon: 126.5312 }
  ];
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function code(c) {
    if (c === 0) return ['☀️', '맑음']; if (c <= 2) return ['🌤️', '구름 조금']; if (c === 3) return ['☁️', '흐림'];
    if (c === 45 || c === 48) return ['🌫️', '안개']; if (c >= 51 && c <= 57) return ['🌦️', '이슬비']; if (c >= 61 && c <= 67) return ['🌧️', '비'];
    if (c >= 71 && c <= 77) return ['🌨️', '눈']; if (c >= 80 && c <= 82) return ['🌧️', '소나기']; if (c >= 85 && c <= 86) return ['🌨️', '눈 소나기'];
    if (c >= 95) return ['⛈️', '뇌우']; return ['🌡️', '알 수 없음'];
  }
  function wxKind(c) {
    if (c === 0) return 'sun';
    if (c <= 2) return 'partly';
    if (c === 3) return 'cloud';
    if (c === 45 || c === 48) return 'fog';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return 'snow';
    if (c >= 95) return 'storm';
    return 'cloud';
  }
  function wxIcon(kind) {
    var paths = {
      sun: '<circle cx="12" cy="12" r="3.2" fill="currentColor"/><g stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3.2v2M12 18.8v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M3.2 12h2M18.8 12h2M4.6 19.4l1.4-1.4M18 6l1.4-1.4"/></g>',
      partly: '<circle cx="8.5" cy="9" r="2.6" fill="currentColor"/><path d="M9 16.5h7.2a2.6 2.6 0 0 0 .2-5.2 3.6 3.6 0 0 0-6.8 1A2.6 2.6 0 0 0 9 16.5z" fill="currentColor"/>',
      cloud: '<path d="M7.2 17h9.2a3 3 0 0 0 .3-6 4.2 4.2 0 0 0-8 1.2A3 3 0 0 0 7.2 17z" fill="currentColor"/>',
      fog: '<g stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 8.5h14M4 12h16M6 15.5h12"/></g>',
      rain: '<path d="M7.5 13.2h8.6a2.8 2.8 0 0 0 .2-5.6 3.8 3.8 0 0 0-7.2 1.1 2.8 2.8 0 0 0-1.6 4.5z" fill="currentColor"/><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M9 16.2l-.8 2.6M12.5 16.2l-.8 2.6M16 16.2l-.8 2.6"/></g>',
      snow: '<path d="M7.5 12.4h8.6a2.8 2.8 0 0 0 .2-5.6 3.8 3.8 0 0 0-7.2 1.1 2.8 2.8 0 0 0-1.6 4.5z" fill="currentColor"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M9 15.4v2.6M8 16.7h2M12.6 15.4v2.6M11.6 16.7h2M16.2 15.4v2.6M15.2 16.7h2"/></g>',
      storm: '<path d="M7.5 12.2h8.6a2.8 2.8 0 0 0 .2-5.6 3.8 3.8 0 0 0-7.2 1.1 2.8 2.8 0 0 0-1.6 4.5z" fill="currentColor"/><path d="M13 12.2 11 16h2l-1.4 3.6 3.6-4.4h-2z" fill="currentColor"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (paths[kind] || paths.cloud) + '</svg>';
  }
  function dayLabel(iso, i) {
    if (i === 0) return '오늘';
    if (i === 1) return '내일';
    var g = Dashboard.seoulParts(new Date(iso + 'T12:00:00+09:00'));
    var map = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' };
    return (map[g.weekday] || '') + '요일';
  }
  var floatOpen = false;
  function renderFloat(place, current, daily) {
    var root = document.getElementById('wx-float');
    if (!root) {
      root = document.createElement('div');
      root.id = 'wx-float';
      root.className = 'wx-float';
      document.body.appendChild(root);
    }
    var kind = wxKind(current.weather_code);
    var label = code(current.weather_code)[1];
    var rows = '';
    var n = Math.min(7, (daily.time || []).length);
    for (var i = 0; i < n; i++) {
      var k = wxKind(daily.weather_code[i]);
      rows += '<li class="wx-day"><span class="wx-ico ' + k + '">' + wxIcon(k) + '</span><span class="wx-day-name">' + dayLabel(daily.time[i], i) + '</span><span class="wx-day-temp">' + Math.round(daily.temperature_2m_min[i]) + '° / ' + Math.round(daily.temperature_2m_max[i]) + '°</span><span class="wx-day-pop">' + (daily.precipitation_probability_max[i] || 0) + '%</span></li>';
    }
    root.className = 'wx-float' + (floatOpen ? ' is-open' : '');
    root.innerHTML = '<div class="wx-panel" id="wx-panel" role="dialog" aria-label="' + place.label + ' 7일 예보"><div class="wx-panel-head"><strong>' + place.label + ' · 7일</strong><button type="button" class="wx-x" data-wx-toggle aria-label="7일 예보 접기">×</button></div><ul class="wx-days">' + rows + '</ul><p class="wx-note">Open-Meteo · 평택 동삭동</p></div>' +
      '<button type="button" class="wx-fab" data-wx-toggle aria-expanded="' + (floatOpen ? 'true' : 'false') + '" aria-controls="wx-panel"><span class="wx-ico ' + kind + '">' + wxIcon(kind) + '</span><span class="wx-fab-copy"><b>' + Math.round(current.temperature_2m) + '°</b><small>' + label + '</small></span></button>';
    root.querySelectorAll('[data-wx-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        floatOpen = !floatOpen;
        root.classList.toggle('is-open', floatOpen);
        var fab = root.querySelector('.wx-fab');
        if (fab) fab.setAttribute('aria-expanded', floatOpen ? 'true' : 'false');
      });
    });
  }
  // 한국 환경부 기준(㎍/㎥): 미세먼지 PM10, 초미세먼지 PM2.5
  function grade(v, kind) {
    var t = kind === 'pm10' ? [30, 80, 150] : [15, 35, 75], n = ['좋음', '보통', '나쁨', '매우 나쁨'], c = ['green', '', 'amber', 'red'];
    var i = v <= t[0] ? 0 : v <= t[1] ? 1 : v <= t[2] ? 2 : 3; return { n: n[i], c: c[i] };
  }
  function advice(cur, daily, pm25) {
    var tips = [];
    if ((daily.precipitation_probability_max[0] || 0) >= 50) tips.push('☂️ 우산을 챙기세요');
    if (cur.apparent_temperature <= 5) tips.push('🧥 두꺼운 겉옷이 필요해요'); else if (cur.apparent_temperature >= 28) tips.push('💧 더워요, 물을 자주 드세요');
    if (pm25 != null && pm25 > 35) tips.push('😷 초미세먼지 나쁨, 마스크를 권해요');
    if (daily.temperature_2m_max[0] - daily.temperature_2m_min[0] >= 10) tips.push('🌗 일교차가 커요');
    return tips.length ? tips.join(' · ') : '👍 무난한 날씨예요';
  }
  var cache = {};
  function getJson(url, key) {
    var c = cache[key]; if (c && Date.now() - c.at < 10 * 60 * 1000) return Promise.resolve(c.j);
    return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { cache[key] = { at: Date.now(), j: j }; return j; });
  }
  Dashboard.registerModule({
    id: 'weather',
    title: '날씨',
    icon: 'sun',
    size: 'full',
    description: '지금 기온 · 8시간 예보 · 3일 예보 · 미세먼지 (Open-Meteo, 키 없이 무료). 기본 평택 동삭동. 한국 시간.',
    settings: [{ key: 'place', label: '지역', type: 'select', default: 'dongsak', options: PLACES }],
    metric: function (ctx) { var c = cache[ctx.settings.place || 'dongsak']; return c ? { label: '현재 기온', value: Math.round(c.j.current.temperature_2m) + '°', note: (PLACES.find(function (p) { return p.value === (ctx.settings.place || 'dongsak'); }) || PLACES[0]).label + ' · ' + code(c.j.current.weather_code)[1] } : null; },
    render: function (el, ctx) {
      var h = ctx.h, p = PLACES.find(function (x) { return x.value === ctx.settings.place; }) || PLACES[0];
      el.innerHTML = '<p class="muted small">' + h(p.label) + ' 날씨를 불러오고 있어요…</p>';
      var w = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=7';
      var a = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + p.lat + '&longitude=' + p.lon + '&current=pm10,pm2_5&timezone=Asia%2FSeoul';
      Promise.all([getJson(w, p.value), getJson(a, p.value + ':air').catch(function () { return null; })]).then(function (r) {
        var j = r[0], air = r[1], cur = j.current, wc = code(cur.weather_code), hr = j.hourly, d = j.daily, now = cur.time.slice(0, 13);
        var start = Math.max(0, hr.time.findIndex(function (t) { return t.slice(0, 13) === now; }));
        var next = [1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { var i = start + k; return i < hr.time.length ? '<div><span class="muted">' + hr.time[i].slice(11, 13) + '시</span><b>' + code(hr.weather_code[i])[0] + '</b>' + Math.round(hr.temperature_2m[i]) + '°<br><span class="muted">' + (hr.precipitation_probability[i] || 0) + '%</span></div>' : ''; }).join('');
        var days = [0, 1, 2].map(function (i) { var dt = new Date(d.time[i] + 'T00:00:00'); return '<div class="day"><b>' + (i === 0 ? '오늘' : i === 1 ? '내일' : DOW[dt.getDay()] + '요일') + '</b><span class="weather-emoji-s">' + code(d.weather_code[i])[0] + '</span>' + Math.round(d.temperature_2m_min[i]) + '° / ' + Math.round(d.temperature_2m_max[i]) + '°<span class="muted">☔ ' + (d.precipitation_probability_max[i] || 0) + '%</span></div>'; }).join('');
        var pm10 = air && air.current ? air.current.pm10 : null, pm25 = air && air.current ? air.current.pm2_5 : null, g10 = pm10 != null ? grade(pm10, 'pm10') : null, g25 = pm25 != null ? grade(pm25, 'pm25') : null;
        ctx.refreshMetrics();
        el.innerHTML = '<div class="weather-wrap"><div><div class="weather-now"><span class="weather-emoji" aria-hidden="true">' + wc[0] + '</span><div><div class="weather-temp">' + Math.round(cur.temperature_2m) + '°</div><div class="small muted">' + h(p.label) + ' · ' + wc[1] + '</div></div></div>' +
          '<p class="small" style="margin-top:10px;line-height:1.7">체감 ' + Math.round(cur.apparent_temperature) + '° · 습도 ' + cur.relative_humidity_2m + '% · 바람 ' + Math.round(cur.wind_speed_10m) + 'km/h<br>' +
          (g10 ? '미세먼지 <span class="chip ' + g10.c + '">' + g10.n + ' ' + Math.round(pm10) + '</span> ' : '') + (g25 ? '초미세먼지 <span class="chip ' + g25.c + '">' + g25.n + ' ' + Math.round(pm25) + '</span>' : '') + '</p>' +
          '<p class="weather-tip">' + h(advice(cur, d, pm25)) + '</p></div>' +
          '<div><div class="hours hours8" aria-label="8시간 예보">' + next + '</div><div class="days">' + days + '</div></div></div>' +
          '<p class="data-note">날씨·대기질 자료: Open-Meteo · ' + cur.time.slice(11, 16) + ' 기준 · 7일 예보는 화면 가장자리 단추 · 지역은 ⚙ 설정에서 바꿔요</p>';
        renderFloat(p, cur, d);
      }).catch(function () { el.innerHTML = '<p class="empty">날씨를 불러오지 못했어요. 잠시 뒤 다시 열어 보세요.</p>'; });
    }
  });
})();
