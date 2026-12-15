#!/usr/bin/env node
/* 봇 진행·구독 카드의 계산과 화면 문구. 가짜 숫자만 써요. 저장소 JSON에는 금액을 넣지 않아요. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function pad(n) { return (n < 10 ? '0' : '') + n; }
globalThis.Dashboard = {
  registerModule: function () {},
  seoulParts: function (d) {
    var t = new Date(d.getTime() + 9 * 3600 * 1000);
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return {
      year: String(t.getUTCFullYear()),
      month: pad(t.getUTCMonth() + 1),
      day: pad(t.getUTCDate()),
      hour: pad(t.getUTCHours()),
      minute: pad(t.getUTCMinutes()),
      second: pad(t.getUTCSeconds()),
      weekday: days[t.getUTCDay()]
    };
  }
};

const subs = require(join(root, 'modules/subscriptions.js'));
const bots = require(join(root, 'modules/projects.js'));

function h(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

const today = '2026-12-15';
assert.equal(subs.daysUntil('2026-12-15', today), 0);
assert.equal(subs.daysUntil('2026-12-22', today), 7);
assert.equal(subs.daysUntil('2026-12-23', today), 8);
assert.equal(subs.daysUntil('2026-12-14', today), -1);
assert.equal(subs.daysUntil('', today), null);
assert.equal(subs.daysUntil('2026-12', today), null);

const file = subs.normalizeFile({
  updated: '2026-12-15T00:00:00+09:00',
  items: [
    { name: '월간', amount: 12000, currency: 'krw', cycle: '월', next: '2026-12-18', status: '유지', memo: '' },
    { name: '연간', amount: 120000, currency: 'KRW', cycle: '년', next: '2026-12-30', status: '유지', memo: '' },
    { name: '달러', amount: 20, currency: 'USD', cycle: '월', next: '2026-12-16', status: '해지 예정', memo: '메모' },
    { name: '끝난것', amount: 9000, currency: 'KRW', cycle: '월', next: '2026-12-20', status: '해지됨', memo: '' },
    { name: '날짜없음', amount: 5000, currency: 'KRW', cycle: '월', next: '', status: '유지', memo: '' },
    { name: '', amount: 99999, currency: 'KRW', cycle: '월', status: '유지' },
    { name: '날짜형식', amount: 1000, currency: 'KRW', cycle: '월', next: '2026-12', status: '유지', memo: '<b>' }
  ]
});
assert.equal(file.items.length, 6);
assert.equal(file.items[5].next, '');
assert.equal(subs.monthlyOf(file.items[0]), 12000);
assert.equal(subs.monthlyOf(file.items[1]), 10000);
assert.equal(subs.monthlyOf(file.items[3]), 0);
const sums = subs.totals(file.items);
assert.deepEqual(sums.map(function (row) { return row.currency; }), ['KRW', 'USD']);
assert.equal(Math.round(sums[0].amount), 28000);
assert.equal(sums[1].amount, 20);

const html = subs.renderSubs(file, today, h);
assert.ok(html.includes('28,000원'));
assert.ok(html.includes('US$20'));
assert.equal(html.split('is-soon').length - 1, 2);
assert.ok(html.includes('곧 결제'));
assert.ok(html.includes('해지 예정'));
assert.ok(html.includes('해지됨'));
assert.ok(html.includes('&lt;b&gt;'));
assert.ok(!html.includes('99,999'));
assert.ok(!html.includes('ChatGPT'));

const empty = subs.renderSubs(subs.normalizeFile({ updated: '', items: [] }), today, h);
assert.ok(empty.includes('등록된 구독이 없어요'));
assert.equal(subs.normalizeFile([1, 2]), null);
assert.equal(subs.normalizeFile(null), null);

const unknown = subs.normalizeFile({
  updated: '',
  items: [
    { name: '미확인', amount: null, currency: 'KRW', cycle: '월', next: '', status: '유지', memo: '메모' },
    { name: '날짜만없음', amount: 29000, currency: 'KRW', cycle: '월', next: '', status: '유지', memo: '' }
  ]
});
assert.equal(unknown.items[0].amount, null);
assert.equal(unknown.items[0].next, '');
assert.equal(unknown.items[1].next, '');
assert.equal(subs.monthlyOf(unknown.items[0]), 0);
assert.equal(subs.monthlyOf(unknown.items[1]), 29000);
const unknownHtml = subs.renderSubs(unknown, today, h);
assert.ok(unknownHtml.includes('금액 미확인'));
assert.ok(unknownHtml.includes('미확인'));
assert.ok(unknownHtml.includes('29,000원'));
assert.ok(!unknownHtml.includes('곧 결제'));
assert.ok(!unknownHtml.includes('D-day'));
assert.equal(subs.totals(unknown.items).length, 1);
assert.equal(Math.round(subs.totals(unknown.items)[0].amount), 29000);

const committed = subs.normalizeFile(JSON.parse(readFileSync(join(root, 'data/subscriptions.json'), 'utf8')));
assert.equal(committed.items.length, 6);
function articleOf(html, name) {
  var i = html.indexOf(h(name));
  assert.ok(i >= 0, name);
  return html.slice(i, html.indexOf('</article>', i));
}
const committedHtml = subs.renderSubs(committed, today, h);
const gemini = articleOf(committedHtml, 'Gemini (Google AI)');
assert.ok(gemini.includes('금액 미확인'));
assert.ok(!gemini.includes('곧 결제') && !gemini.includes('D-day') && !/D[+-]\d/.test(gemini));
const plus = articleOf(committedHtml, 'ChatGPT Plus');
assert.ok(plus.includes('29,000원'));
assert.ok(!plus.includes('곧 결제') && !plus.includes('D-day') && !/D[+-]\d/.test(plus));
assert.ok(committedHtml.includes('한 달 합계'));

const sample = JSON.parse(readFileSync(join(root, 'data/bots/ruru.json'), 'utf8'));
const ruru = bots.normalizeBot(sample, '루루');
assert.equal(ruru.name, '루루');
assert.equal(ruru.tasks.length, 5);
assert.equal(ruru.tasks[2].asked, '2026-12');
assert.equal(ruru.tasks[2].progress, 70);
assert.equal(bots.clampProgress(150), 100);
assert.equal(bots.clampProgress('x'), 0);
assert.equal(bots.normalizeBot(null, '루루'), null);
assert.equal(bots.normalizeBot([], '루루'), null);

const view = bots.botsHtml([
  ruru,
  bots.normalizeBot({
    bot: '테스트',
    updated: '2026-12-01T09:00:00+09:00',
    tasks: [
      { title: '끝낸 일', asked: '2026-12-01', progress: 100, status: '완료', next: '없음' },
      { title: '확인 부탁', asked: '2026-12-02', progress: 40, status: '은조님 확인 필요', next: '봐 주세요' },
      { title: '진행 일', asked: '2026-12-03', progress: 10, status: '진행중', next: '이어서' },
      { title: '기다리는 일', asked: '2026-12-04', progress: 0, status: '대기', next: '' }
    ]
  }, '테스트')
], h);
assert.ok(view.includes('루루'));
assert.ok(view.includes('2026.12.15 10:50'));
assert.ok(view.includes('width:70%'));
assert.ok(view.includes('은조님 확인 필요'));
assert.ok(view.includes('chip attention'));
assert.ok(view.includes('요청 2026-12'));
assert.ok(!view.includes('에센_아메'));
assert.ok(!view.includes('김숏츠'));
const testBlock = view.split('<section class="bot-block">')[2];
const active = testBlock.split('<details')[0];
assert.ok(active.indexOf('확인 부탁') < active.indexOf('진행 일'));
assert.ok(active.indexOf('진행 일') < active.indexOf('기다리는 일'));
assert.ok(!active.includes('끝낸 일'));
assert.ok(testBlock.includes('완료 1건'));
assert.ok(testBlock.includes('끝낸 일'));

const calls = [];
global.fetch = function (url) {
  calls.push(url);
  if (String(url).indexOf('ruru') >= 0) {
    return Promise.resolve({ ok: true, json: function () { return Promise.resolve(sample); } });
  }
  if (String(url).indexOf('giro') >= 0) {
    return Promise.resolve({ ok: true, json: function () { return Promise.reject(new Error('bad json')); } });
  }
  return Promise.resolve({ ok: false, status: 404, json: function () { return Promise.resolve({}); } });
};
bots.resetBots();
const loaded = await bots.loadBots();
assert.equal(loaded.length, 1);
assert.equal(loaded[0].name, '루루');
assert.equal(calls.length, 5);
assert.ok(calls.some(function (url) { return String(url).indexOf('essen-ame') >= 0; }));
assert.ok(calls.some(function (url) { return String(url).indexOf('essen-personal') >= 0; }));
assert.ok(calls.some(function (url) { return String(url).indexOf('kim-shorts') >= 0; }));

console.log('dashboard-cards.test.mjs ok');
