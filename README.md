# 은조님 대시보드

평택 동삭동 **날씨**, 하루 **루틴**, 한국 **뉴스**, 지금 읽는 책, 캘린더·할 일·**이번달 점수**·봇 진행·구독을 한 화면에 모은 개인 대시보드예요. 카드 맨 위는 **이번달 점수**이고, 그 위 막대에는 **다음 일정**이 떠요.
설치할 것 없이 HTML·CSS·JavaScript 파일만으로 돌아가고, GitHub Pages로 열려요.

- 화면: https://liebetunya.github.io/eunjo-dashboard/
- 루틴은 **2026.11.28 하루일과**, 뉴스는 그날 아침 **합본 브리핑**이에요. 브리핑 묶음은 제목만 접혀 있고, 누르면 펼쳐져요. 캘린더, 지금 읽는 책, 할 일, 봇 진행, 구독, 메모는 은조님 기록이에요. 직접 고친 내용은 **이 브라우저(localStorage)에만** 저장돼요. 감사일기·회의 노트 카드는 화면에서 뺐고, `data/gratitude.json`·`data/meetings.json` 파일은 그대로 있어요.
- 날씨·뉴스는 키 없이 공개 자료를 써요. 이 저장소에는 비밀 키, 전화번호, 집 주소를 넣지 마세요.

## 들어 있는 모듈

| 모듈 | 파일 | 하는 일 |
|---|---|---|
| 날씨 | `modules/weather.js` | 지금 기온·8시간·3일 예보·미세먼지·옷차림 한마디 (Open-Meteo). 기본 평택 동삭동, 한국 시간 |
| 나의 하루 루틴 | `modules/routine.js` | 2026.11.28 하루일과(`data/routine.json`). 평일에는 요일별 일정, 주말은 아침·저녁·꼭 할 일·수면. 체크는 브라우저에만 |
| 아침 브리핑 | `modules/news.js` | 기본은 `data/briefing.json` 아침 합본 브리핑. 언론사 RSS는 카드 아래 접힘 |
| 감사일기 | `modules/gratitude.js` | 화면에서는 뺐어요. `data/gratitude.json` 은 그대로 두고, 스크립트는 불러오지 않아요 |
| 지금 읽는 책 | `modules/reading.js` | 지금 읽는 책 목록(`data/reading.json`). 고친 한 줄은 이 브라우저에만 |
| 캘린더 | `modules/calendar.js` | **월간 달력**(오늘 강조, 이전·다음 달). 구글 캘린더 삽입도 월간 보기. 오늘 일정 + `.ics` 가져오기 |
| 할 일 | `modules/todo.js` | 추가·체크·삭제·필터·중요 표시 |
| 회의·미팅 노트 | `modules/meetings.js` | 화면과 왼쪽 메뉴에서 뺐어요. `data/meetings.json` 은 그대로 두고, 스크립트는 불러오지 않아요 |
| 매출·KPI | `modules/kpi.js` | 월별 매출 막대, 목표 대비 %, 전월 대비, **검산** (사업자용) |
| 이번달 점수 | `modules/pv.js` | 그룹 PV 목표, 스마트 오더·장스오 회차, 다음 혜택. 카드 목록 **맨 위**. `data/pv.enc.json` 암호문을 휴대폰에서 한 번 열면 이 브라우저에만 저장해요. 매출·KPI 카드는 꺼져 있어요 |
| 봇 진행상황 | `modules/projects.js` | `data/bots/<slug>.json` 을 봇마다 읽어요. 진행 막대, 상태, 다음 단계. 완료는 접혀 있어요. 직접 적은 프로젝트(`data/projects.json`)는 카드 아래 접힘 |
| 구독관리 | `modules/subscriptions.js` | `data/subscriptions.json`. 통화별 한 달 합계, 다음 결제일 D-day, 상태. 금액은 이 저장소에서 지어내지 않아요 |
| 즐겨찾기 / 메모 | `links.js` / `memo.js` | 자주 가는 사이트, 자동 저장 메모 |
| 시계·지출 요약·집중 타이머 | `clock.js` / `expenses.js` / `pomodoro.js` | 기본은 꺼져 있어요 (`config.js`에서 켜기) |

## 고치는 법

이 저장소가 은조님 대시보드예요. `main`에 올리면 GitHub Actions가 뉴스 JSON을 받아 GitHub Pages에 배포해요.

### GitHub Pages
사이트가 열려면 저장소 주인이 Pages를 한 번 켜야 해요. (앱 계정은 이 설정을 바꿀 수 없어요.)

1. https://github.com/liebetunya/eunjo-dashboard/settings/pages 에서 **Build and deployment → Source** 를 **GitHub Actions** 로 바꿔요.
2. https://github.com/liebetunya/eunjo-dashboard/actions/runs/46819851581 를 **Re-run** 하거나, Actions 탭의 **사이트 배포 + 뉴스 갱신** 을 **Run workflow** 로 실행해요.
3. 1~2분 뒤 https://liebetunya.github.io/eunjo-dashboard/ 에서 열려요.
   - 뉴스 헤드라인은 이 Actions가 30분마다 새로 받아 와요. 한국경제 RSS는 403이라 빠져 있고, 기본 언론사는 연합뉴스예요.

### `config.js` 고치기
GitHub에서 `config.js` 파일을 열고 연필(✎) 버튼으로 바로 고칠 수 있어요.

- 모듈 켜고 끄기: `on: true` ↔ `on: false`
- 순서 바꾸기: 줄을 위아래로 옮기기
- 크기: `size: 'half'`(반 칸) / `'full'`(한 줄 전체)
- 날씨 지역: `settings: { place: 'dongsak' }` → `'seoul'`, `'suwon'`, `'busan'` … (`dongsak` 은 평택 동삭동)
- 프로필 이름: `profile: { name: '내 이름', ... }`
- 다 고쳤으면 `version` 숫자를 1 올려요 (이미 열어 본 브라우저에도 새 배치가 적용돼요).
- 아래쪽 **Commit changes** 를 누르면 1~2분 뒤 사이트에 반영돼요.

화면에서도 바꿀 수 있어요: **모듈 추가** 버튼 → 추가·빼기·순서 바꾸기 (그 브라우저에만 저장).
설정·백업 화면에서 내 데이터를 JSON 파일로 내보내고 가져올 수 있어요.

### 내 내용으로 바꾸기
- **루틴**: 기본은 2026.11.28 하루일과예요. 카드의 "루틴 고치기"에서 이 브라우저에만 고쳐요. 예전에 저장해 둔 (예시) 루틴은 다시 열면 이 판으로 바뀌어요.
- **캘린더**: 월간 달력에서 날짜를 누르고 일정을 추가해요. 구글 캘린더를 연결하면 **월간 보기**로 열려요(카드의 ⓘ 안내).
  구글 캘린더 → 설정 → 가져오기·내보내기 → 내보내기로 받은 `.ics` 파일도 가져올 수 있어요.
  화면 **맨 위**에는 가장 가까운 다음 일정과 남은 시간이 보여요. 시각은 한국 시간, 24시간제예요. 기본 일정은 `data/calendar.json` 이에요.
- **뉴스**: 카드에 먼저 보이는 것은 `data/briefing.json` 아침 합본 브리핑이에요. 항목이 있는 섹션만 `order` 순서로 나와요. 그 날짜에 없는 섹션(예: 기업마당)은 빈칸으로 알리지 않아요. 언론사 RSS는 카드 맨 아래 「언론사 헤드라인」을 펼치면 돼요. 언론사를 더하려면 `scripts/fetch_news.py`의 `FEEDS` 목록에 한 줄 추가해요. 한국경제 RSS는 접속이 막혀 있어(403) 넣지 않았고, 경제 면은 연합뉴스 경제·매일경제·머니투데이·서울경제를 써요.
- **회의 노트**: 카드는 화면에서 뺐어요. `data/meetings.json` 은 그대로 두세요. **고객 이름·전화번호는 공개 저장소에 올리지 마세요.**
- **매출·KPI**: 기본으로 꺼져 있어요. **실제 매출은 공개 저장소에 올리지 마세요.**
  (브라우저에 적은 내용은 저장소에 올라가지 않아요. 파일에 직접 적으면 공개돼요.)
- **이번달 점수**: 화면을 열면 `data/pv.enc.json` 을 받아서, 이 기기에 기억된 암호로 풀어요. 처음이면 카드에 암호를 한 번만 넣어요. 틀린 암호는 다시 넣을 수 있고, 파일을 못 열면 이 브라우저에 있던 숫자를 그대로 보여요. **암호 지우기**는 그 기억만 지우고 숫자는 남겨요. JSON 가져오기도 그대로 있어요. 화면의 단위는 PV이고, 고객 이름은 성+초성만 보여요. 고객 이름·번호·금액이 든 원본 JSON은 저장소에 올리지 마세요. 이 카드가 목록 맨 위예요.
- **봇 진행**: `data/bots/ruru.json`, `essen-ame.json`, `essen-personal.json`, `kim-shorts.json`, `giro.json` 을 각각 읽어요. 없는 파일은 카드를 깨지 않고 건너뛰어요. 형식은 `bot`, `updated`, `tasks[]` 의 `title`, `asked`, `progress`(0–100), `status`(`진행중` · `은조님 확인 필요` · `대기` · `완료`), `next` 예요.
- **구독**: `data/subscriptions.json` 의 `items[]` 를 읽어요. `name`, `amount`, `currency`(`KRW` 또는 `USD`), `cycle`(`월` 또는 `년`), `next`, `status`(`유지` · `해지 예정` · `해지됨`), `memo`. 비어 있으면 빈 카드만 보여요.

### 이번달 점수 올리기

원본 JSON은 `.gitignore` 에 있어요 (`*PV-*.json`, `*pv-*.json`, `amway-pv-*.json`, `pv-*.json`). 저장소에 올리는 파일은 암호문 `data/pv.enc.json` 하나예요. 지금 들어 있는 파일은 **가짜 예시**(`placeholder: true`, 암호 `sample-only`)이고, 아래 명령으로 덮어써요. 암호는 환경 변수로만 넣어요.

```bash
PV_PASSPHRASE='암호' node tools/encrypt-pv.mjs ./원본.json data/pv.enc.json
```

저장 전에 브라우저와 같은 코드로 다시 열어 확인해요. 확인만 할 때:

```bash
PV_PASSPHRASE='암호' node tools/encrypt-pv.mjs --check data/pv.enc.json
```

암호문에는 형식만 보여요. `v` 1, `alg` AES-256-GCM, `kdf` PBKDF2-SHA256, `iter` 600000, `salt` 16바이트, `iv` 12바이트, `ct` 는 암호문 뒤에 인증 태그가 붙은 것. 이름·금액·날짜는 없어요.

## 새 모듈 만들기 — 3단계

1. `modules/` 폴더에 새 파일을 만들어요. 예: `modules/water.js`

```js
(function () {
  Dashboard.registerModule({
    id: 'water',                 // 영어 소문자, 다른 모듈과 겹치지 않게
    title: '물 마시기',           // 카드 제목
    icon: 'check',               // 아이콘 이름 (js/core.js 의 ICONS 참고)
    size: 'half',                // 'half' 반 칸 / 'full' 한 줄 전체
    description: '오늘 마신 물을 컵 단위로 세요.',
    defaults: { cups: {} },      // 처음 데이터
    render: function (el, ctx) { // 카드 안을 그리는 함수
      var n = ctx.data.cups[ctx.today()] || 0;
      el.innerHTML = '<p style="font-size:32px;font-weight:800">' + n + '컵 / 8컵</p>' +
                     '<button class="btn primary" data-plus>한 컵 마셨어요</button>';
      el.querySelector('[data-plus]').addEventListener('click', function () {
        ctx.data.cups[ctx.today()] = n + 1;
        ctx.save(ctx.data);      // 저장하면 카드가 다시 그려져요
      });
    }
  });
})();
```

2. `index.html`의 모듈 목록(`<!-- 3) 모듈 목록 -->`)에 한 줄 추가: `<script src="modules/water.js"></script>`
3. `config.js`의 `modules` 목록에 `{ id: 'water', on: true, size: 'half' },` 추가 (그리고 `version` 올리기)

`ctx` 사용법: `ctx.data`(저장된 데이터) · `ctx.save(data)`(저장+다시 그리기) · `ctx.saveQuiet(data)`(저장만) · `ctx.settings`(⚙ 설정 값) ·
`ctx.h(text)`(글자를 안전하게 넣기, **꼭 감싸세요**) · `ctx.every(ms, fn)`(주기 실행) · `ctx.today()`(오늘 `YYYY-MM-DD`) · `ctx.toast('메시지')`.
`multiple: true` 를 넣으면 같은 모듈을 여러 개 추가할 수 있어요.

### Grok Build에게 모듈 만들어 달라고 하기 — 예시 프롬프트
```
이 저장소는 모듈형 개인 대시보드야. README의 '새 모듈 만들기 3단계' 규칙을 지켜서
"환율" 모듈을 하나 추가해 줘.
- 파일: modules/exchange.js, Dashboard.registerModule 로 등록
- 기능: 원/달러, 원/엔 환율을 카드에 보여 주고, 금액을 넣으면 원화로 바꿔 계산
- API 키가 필요 없는 공개 API만 쓰고, 출처와 기준 시각을 카드 아래에 적어 줘
- 글자는 꼭 ctx.h()로 감싸고, 저장은 ctx.save()만 써
- index.html 과 config.js 에 등록하고, 다른 모듈 파일은 건드리지 마
- 끝나면 390px(휴대폰) 화면에서도 깨지지 않는지 확인해 줘
```

## 뉴스와 날씨는 어떻게 갱신되나요?

- **날씨·미세먼지**: 페이지를 열 때마다 브라우저가 [Open-Meteo](https://open-meteo.com/) 공개 API(무료·키 없음)에서 직접 받아 와요. 10분 동안은 다시 받지 않아요.
- **아침 브리핑**: `data/briefing.json` 을 카드가 그대로 읽어요. 아침 파일을 바꾸려면 그 JSON을 **main에 커밋**하면 됩니다. 코드는 스키마(`date`, `dow`, `title`, `spokenAt`, `note`, `order`, `sections[].id/title/items[].title/text/links`)가 같으면 고치지 않아도 돼요. 푸시하면 Pages 워크플로가 `data/`를 사이트에 올리고, 30분마다 도는 같은 워크플로도 **지금 main에 있는 파일**을 다시 배포해요. 이 워크플로는 브리핑 JSON을 새로 만들지 않아요.
- **뉴스 RSS**: 웹페이지는 다른 사이트의 RSS를 직접 못 읽어요(CORS). 그래서 **GitHub Actions**(`.github/workflows/pages.yml`)가
  30분마다 언론사 공개 RSS를 받아 `data/news/*.json` 으로 만들고 사이트와 함께 올려요. **제목·링크·시간만** 쓰고 기사 본문은 저장하지 않아요.
  제목을 누르면 언론사 사이트로 가요. (GitHub이 저장소를 60일 넘게 쓰지 않으면 자동 실행을 멈출 수 있어요. 그땐 Actions 탭에서 다시 켜세요.)
  이 저장소는 `aihubos/dashboard-reference`의 **포크**예요. 포크에서는 예약(`schedule`) 실행이 기본으로 꺼지고, cron을 마지막으로 고친 사람 계정으로 돌아가요. 그 문장이 원본 그대로면 예약 실행이 **0건**으로 남아요. cron을 이 저장소에서 한 번 고치면(지금 워크플로는 UTC 매시 8분·38분) 다시 등록돼요.
- 일부 언론사 RSS는 주소가 바뀌거나 막힐 수 있어요. 안 보이는 언론사는 목록에서 자동으로 빠져요.

## 폴더 구조

```
index.html        화면 틀 + 모듈 목록(<script>) + 검색용 제목·설명(<head>)
config.js         ★ 내 설정: 모듈 켜기/끄기·순서·크기
css/app.css       디자인 (사이드바·카드·모바일 하단 탭)
js/core.js        엔진: 모듈 등록·배치·저장·내보내기
js/pv-crypto.js   이번달 점수 암호 (브라우저·암호화 스크립트가 같이 씀)
modules/*.js      모듈 하나 = 파일 하나
tools/encrypt-pv.mjs   이번달 점수 JSON → data/pv.enc.json
data/routine.json       2026.11.28 하루일과
data/briefing.json      아침 합본 브리핑 (main에 올리면 사이트에 반영)
data/bots/<slug>.json   봇 진행 (없는 파일은 카드가 건너뜀)
data/subscriptions.json 구독 목록 (비어 있을 수 있음)
data/projects.json      직접 적은 프로젝트
data/gratitude.json     감사일기 원본. 화면 카드는 꺼 둠
scripts/fetch_news.py   RSS → data/news/*.json (Actions가 실행)
scripts/to_briefing_json.py   합본 음성 원고(+출처 마크다운) → data/briefing.json
.github/workflows/pages.yml   배포 + 뉴스 갱신 자동화
```

레이아웃은 왼쪽 사이드바 + 카드 격자이고, 모바일은 하단 탭이에요.
