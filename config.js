/*
 * ★ 여기가 은조님 대시보드의 설정 파일이에요.
 *
 * 1) modules 목록: 위에서부터 화면에 나오는 순서예요.
 *      on: true  → 보여요 / on: false → 숨겨요
 *      size: 'half' → 반 칸 / 'full' → 한 줄 전체
 *    줄을 위아래로 옮기면 순서가 바뀌어요.
 * 2) settings: 모듈마다 처음 값을 정할 수 있어요 (예: 날씨 지역).
 * 3) 고친 뒤에는 version 숫자를 1 올리세요. 그래야 이미 열어 본 브라우저에도 새 배치가 적용돼요.
 *
 * 화면에서 직접 하는 방법도 있어요: [모듈 추가] 버튼 → 추가·빼기·순서 바꾸기 (내 브라우저에만 저장).
 * 시각은 한국 시간(Asia/Seoul), 24시간제예요.
 */
window.DASHBOARD_CONFIG = {
  version: 10,

  // 브라우저 탭 제목
  title: '은조님 대시보드',
  siteName: '은조님 대시보드',
  tagline: '생활의기준',

  // 왼쪽 아래 프로필
  profile: { name: '은조', role: '생활의기준' },

  // 홈 화면 맨 위 안내 (짧은 개인 메모)
  intro: '은조님의 하루를 한눈에 모아 둔 화면이에요. 맨 위는 <b>이번달 점수</b>와 목표예요. 루틴은 <b>2026.11.28 하루일과</b>이고, 뉴스는 그날 아침 <b>합본 브리핑</b>이에요. 캘린더, 지금 읽는 책, 할 일, 회의 노트, 봇 진행, 구독, 메모는 은조님 기록이에요. 직접 고친 내용은 <b>이 브라우저에만</b> 저장돼요.',

  modules: [
    // ── 맨 위: 이번달 점수·목표 ──
    { id: 'pv',        on: true,  size: 'full' },   // 이번 달 사업 PV·목표. data/pv.enc.json 을 암호로 열면 이 브라우저에만 저장

    // ── 날씨 · 루틴 · 뉴스 ──
    { id: 'weather',   on: true,  size: 'full', settings: { place: 'dongsak' } },   // 평택 동삭동
    { id: 'routine',   on: true,  size: 'half' },
    { id: 'news',      on: true,  size: 'half', settings: { view: 'briefing', category: 'general', feed: 'yna', count: 8 } },  // 기본은 data/briefing.json. RSS는 카드 아래 접힘. category: general | economy | it

    // ── 일정·기록 ──
    { id: 'calendar',  on: true,  size: 'full' },
    { id: 'reading',   on: true,  size: 'half' },   // 지금 읽는 책
    { id: 'todo',      on: true,  size: 'half' },
    { id: 'meetings',  on: true,  size: 'half' },
    { id: 'subscriptions', on: true, size: 'half' }, // data/subscriptions.json. 금액은 다른 작업이 채워요
    { id: 'kpi',       on: false, size: 'half', settings: { goal: 0, unit: '만원' } },  // 매출 카드는 꺼 둠
    { id: 'projects',  on: true,  size: 'full' },   // 봇 진행상황. data/bots/<slug>.json

    // ── 도구 ──
    { id: 'links',     on: false, size: 'half' },
    { id: 'memo',      on: true,  size: 'full' },
    { id: 'clock',     on: false, size: 'half' },
    { id: 'expenses',  on: false, size: 'half' },
    { id: 'pomodoro',  on: false, size: 'half' }
  ]
};
