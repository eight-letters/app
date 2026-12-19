/* 여덟 글자 앱 — 화면 (시안 B 오늘의 색)
   계산: js/saju.js, 풀이 글: js/texts.js (둘 다 사이트에서 복사), 오늘·이달 운세: js/fortune.js
   저장: 사람 목록은 이 기기의 localStorage 에만 둔다. 서버로 보내는 것은 없다. 주소(URL)에도 넣지 않는다. */
(function () {
  'use strict';
  var S = window.Saju, T = window.SajuTexts, F = window.SajuFortune, doc = document;
  var EL = ['wood', 'fire', 'earth', 'metal', 'water'];
  var EL_COLOR = [['#2f6b4a', '#e3ecdf'], ['#b04a33', '#f5e4db'], ['#94722a', '#f1e7cb'], ['#6b675f', '#e9e4da'], ['#2f5a78', '#dfe8ec']];
  var K_PEOPLE = 'eight-app-people', K_CUR = 'eight-app-current', K_LANG = 'eight-lang';
  var SITE = 'https://eight-letters.github.io/eight-letters/';

  // ---------- 작은 도구 ----------
  function $(id) { return doc.getElementById(id); }
  function lang() { return doc.documentElement.getAttribute('data-lang') === 'en' ? 'en' : 'ko'; }
  function tr(ko, en) { return lang() === 'en' ? en : ko; }
  function N() { return T.names[lang()]; }
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val);
    } catch (e) { /* 저장을 막아 둔 브라우저에서는 저장 없이 동작한다 */ }
    return null;
  }
  // h('div', { class: 'x', text: '글' }, 자식...) — 글은 textContent 로만 넣는다.
  function h(tag, attrs) {
    var el = doc.createElement(tag), k;
    for (k in attrs || {}) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  // 화면을 다시 그리면 누른 단추가 지워져 키보드 초점이 맨 앞으로 간다. 다시 그린 뒤 같은 순서의 칸으로 초점을 돌려준다.
  // 고른 날의 풀이처럼 data-say 가 붙은 글이 바뀌면 화면 낭독기에 읽어 준다 (다시 그리면 aria-live 칸도 새로 생겨 읽히지 않으므로).
  var FOCUSABLE = 'button, input, select, a[href]';
  function keepFocus(box, redraw) {
    var els = box.querySelectorAll(FOCUSABLE), at = Array.prototype.indexOf.call(els, doc.activeElement), before = sayText(box);
    redraw();
    if (at < 0) return false;
    els = box.querySelectorAll(FOCUSABLE);
    if (els.length) els[Math.min(at, els.length - 1)].focus();
    var now = sayText(box);
    if (now && now !== before) say(now);
    return true;
  }
  function sayText(box) { var el = box.querySelector('[data-say]'); return el ? (el.innerText || el.textContent).replace(/\s+/g, ' ').trim() : ''; }
  var live = null;
  function say(t) {
    if (!live) { live = h('div', { class: 'sr', 'aria-live': 'polite' }); doc.body.appendChild(live); }
    live.textContent = '';
    setTimeout(function () { live.textContent = t; }, 60);
  }
  function pad(n) { return ('0' + n).slice(-2); }
  function hasBatchim(word) {
    var c = word.charCodeAt(word.length - 1);
    return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  }
  function stemLabel(s) { var e = S.STEM_ELEMENT[s]; return S.STEMS[s] + N().elementHan[e] + ' ' + N().stems[s] + (lang() === 'en' ? ' ' : '') + N().elementSound[e]; }
  function elLabel(e) { return N().elements[e] + ' ' + N().elementHan[e]; }
  function pillarName(p) { return N().stems[p.s] + (lang() === 'en' ? '-' : '') + N().branches[p.b].toLowerCase(); }
  function pillarNameKo(p) { return lang() === 'en' ? N().stems[p.s] + '-' + N().branches[p.b].toLowerCase() : N().stems[p.s] + N().branches[p.b]; }

  // ---------- 상태 ----------
  var state = { tab: 'today', view: null, editId: null, open: null, cal: null, find: null, match: { a: null, b: null } };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var people = loadPeople();
  var curId = store(K_CUR);
  if (!find(curId)) curId = people[0] ? people[0].id : null;

  function clean(p) {
    if (!p || typeof p !== 'object') return null;
    var o = {
      id: String(p.id || ''), name: String(p.name || '').slice(0, 20),
      calendar: p.calendar === 'lunar' ? 'lunar' : 'solar', year: +p.year, month: +p.month, day: +p.day,
      leap: !!p.leap, unknownTime: !!p.unknownTime, hour: +p.hour || 0, minute: +p.minute || 0,
      place: S.placeById(p.place).id, trueSolar: !!p.trueSolar && !p.unknownTime,
      gender: p.gender === 'm' || p.gender === 'f' ? p.gender : null, // 대운 칸에서 고른 성별. 고르지 않았으면 null
    };
    return o.id && o.name ? o : null;
  }
  function loadPeople() {
    var list = [];
    try { list = JSON.parse(store(K_PEOPLE) || '[]'); } catch (e) { list = []; }
    return (Array.isArray(list) ? list : []).map(clean).filter(Boolean);
  }
  function savePeople() { store(K_PEOPLE, JSON.stringify(people)); store(K_CUR, curId); }
  function find(id) { for (var i = 0; i < people.length; i++) if (people[i].id === id) return people[i]; return null; }
  function cur() { return find(curId); }
  function calc(p) { return S.compute(p); }
  function birthLine(p) {
    var t = p.unknownTime ? tr('시간 모름', 'time unknown') : pad(p.hour) + ':' + pad(p.minute);
    var cal = p.calendar === 'lunar' ? tr('음력', 'Lunar') : tr('양력', 'Solar');
    var pl = S.placeById(p.place);
    return cal + ' ' + p.year + '.' + (p.calendar === 'lunar' && p.leap ? tr('윤', 'leap ') : '') + p.month + '.' + p.day + ' · ' + t + (pl.id !== 'seoul' ? ' · ' + tr(pl.ko, pl.en) : '');
  }

  // ---------- 그리기 ----------
  var scr = $('scr'), tabs = $('tabs'), sheet = $('sheet');
  var TABS = [['today', '日', '오늘', 'Today'], ['cal', '曆', '달력', 'Calendar'], ['chart', '八', '사주', 'Chart'], ['match', '合', '궁합', 'Match'], ['people', '人', '사람들', 'People']];

  function go(tab) { state.tab = tab; state.view = null; state.open = null; state.cal = null; render(true); }
  function render(toTop) {
    // 같은 화면 안에서 고친 것이면 초점을 제자리에 두고, 다른 화면으로 넘어가면 새 화면의 제목으로 옮긴다
    var inTabs = tabs.contains(doc.activeElement);
    if (toTop || inTabs) { drawAll(toTop); focusTitle(); }
    else keepFocus(scr, function () { drawAll(toTop); });
  }
  function focusTitle() {
    var hd = scr.querySelector('h1, h2') || scr;
    if (hd !== scr) hd.setAttribute('tabindex', '-1');
    try { hd.focus({ preventScroll: true }); } catch (e) { hd.focus(); }
  }
  function drawAll(toTop) {
    doc.title = tr('여덟 글자', 'Eight Letters');
    clear(scr);
    var first = !people.length;
    tabs.hidden = first || !!state.view;
    if (first) add(scr, formView(null, true));
    else if (state.view === 'form') add(scr, formView(find(state.editId), false));
    else if (state.view === 'about') add(scr, aboutView());
    else if (state.view === 'install') add(scr, installView());
    else add(scr, { today: todayView, cal: calView, chart: chartView, match: matchView, people: peopleView }[state.tab]());
    clear(tabs);
    add(tabs, TABS.map(function (t) {
      return h('button', { type: 'button', 'aria-current': state.tab === t[0] ? 'page' : null, onclick: function () { go(t[0]); } },
        h('i', { 'aria-hidden': 'true', lang: 'zh-Hant', text: t[1] }), tr(t[2], t[3]));
    }));
    if (toTop) { window.scrollTo(0, 0); }
  }

  function whoButton(r) {
    var p = cur();
    return h('button', { type: 'button', class: 'who ' + EL[S.STEM_ELEMENT[r.dayMaster]], 'aria-label': tr('사람 바꾸기: ', 'Change person: ') + p.name, onclick: pickPerson },
      h('i', { 'aria-hidden': 'true', lang: 'zh-Hant', text: S.STEMS[r.dayMaster] }), h('span', { text: p.name }), ' ▾');
  }
  function pickPerson() {
    openSheet(tr('누구의 사주를 볼까요', 'Whose chart?'), [
      h('div', { class: 'card list' }, people.map(function (p) {
        var r = calc(p);
        return h('div', { class: 'item' },
          h('span', { class: 'av ' + EL[S.STEM_ELEMENT[r.dayMaster]], lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[r.dayMaster] }),
          h('button', { type: 'button', class: 'pick', onclick: function () { curId = p.id; savePeople(); closeSheet(); render(); } },
            h('b', { text: p.name }), h('small', { text: birthLine(p) })),
          p.id === curId ? h('span', { class: 'on', text: tr('보는 중', 'Viewing') }) : null);
      })),
      h('button', { type: 'button', class: 'btn ghost', onclick: closeSheet, text: tr('닫기', 'Close') }),
    ]);
  }

  // ----- 대운 -----
  // 대운: 10년마다 바뀌는 흐름. 방향을 정하려면 성별이 필요해서 이 칸에서만 묻는다. getG, setG 로 읽고 적는다.
  function luckCard(r, getG, setG) {
    var box = h('div', { class: 'card luck' }), sel = null;
    function draw() { keepFocus(box, drawNow); }
    function drawNow() {
      var gt = T.grannyTexts && T.grannyTexts[lang()], lt = (gt && gt.luck) || T.luckTexts[lang()], L = S.luckCycles(r, getG());
      clear(box);
      if (!L) {
        add(box, [
          h('span', { class: 'badge', text: tr('대운 · 10년의 흐름', 'Daeun · ten-year cycles') }),
          h('p', { text: lt.ask }),
          h('div', { class: 'luckask' }, [['m', tr('남성', 'Male')], ['f', tr('여성', 'Female')]].map(function (x) {
            return h('button', { type: 'button', onclick: function () { setG(x[0]); sel = null; draw(); }, text: x[1] });
          })),
          h('p', { class: 'small', text: tr('고른 내용은 이 기기 밖으로 나가지 않습니다.', 'Your choice never leaves this device.') }),
        ]);
        return;
      }
      var nowI = S.luckIndexAt(r, L, Date.now());
      if (sel === null) sel = nowI < 0 ? 0 : nowI;
      var c = L.cycles[sel], e = S.STEM_ELEMENT[c.s], rel = lt.relation[S.relation(S.STEM_ELEMENT[r.dayMaster], e)];
      add(box, [
        h('span', { class: 'badge', text: tr('대운 · 10년의 흐름', 'Daeun · ten-year cycles') + ' · ' + (L.forward ? tr('순행', 'forward') : tr('역행', 'backward')) }),
        h('div', { class: 'luckrow' }, L.cycles.map(function (x, i) {
          var age = Math.round(x.fromAge);
          return h('button', { type: 'button', class: EL[S.STEM_ELEMENT[x.s]] + (i === nowI ? ' now' : ''), 'aria-pressed': i === sel ? 'true' : 'false',
            'aria-label': tr(age + '세부터 ', 'From age ' + age + ' ') + pillarNameKo(x) + (i === nowI ? tr(' (지금)', ' (now)') : ''),
            onclick: function () { sel = i; draw(); } },
            h('small', { text: tr(age + '세~', 'Age ' + age) }), h('i', { lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[x.s] + S.BRANCHES[x.b] }), h('small', { text: String(x.fromYear) }));
        })),
        h('div', { class: 'luckday ' + EL[e], 'data-say': '' },
          h('span', { class: 'badge ' + EL[e], text: c.fromYear + '~' + c.toYear + ' · ' + S.STEMS[c.s] + S.BRANCHES[c.b] + ' ' + pillarNameKo(c) + tr(' 대운', ' cycle') + (sel === nowI ? tr(' · 지금', ' · now') : '') }),
          h('h3', { text: rel.title }), h('p', { text: rel.body })),
        h('p', { class: 'small', text: lt.note + (L.approx ? ' ' + lt.approx : '') }),
        h('button', { type: 'button', class: 'linkbtn', onclick: function () { setG(null); sel = null; draw(); }, text: tr('성별 다시 고르기', 'Choose gender again') }),
      ]);
    }
    draw();
    return box;
  }

  // ----- 달력 -----
  // 달마다 날짜와 그날의 일진을 보여 주고, 누른 날의 운세를 아래에 보여 준다. 일진은 그날 낮 12시로 구한다.
  // 좋은 날과 나쁜 날을 가르지 않는다. 색은 그날 천간의 오행일 뿐이다.
  function calView() {
    var p = cur(), r = calc(p), t = new Date(), c = state.cal;
    if (!c) c = state.cal = { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
    var isNow = c.y === t.getFullYear() && c.m === t.getMonth() + 1;
    var days = new Date(c.y, c.m, 0).getDate(), lead = new Date(c.y, c.m - 1, 1).getDay();
    function move(n) {
      var y = c.y, m = c.m + n;
      if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
      if (y < S.MIN_YEAR || y > S.MAX_YEAR) return;
      state.cal = { y: y, m: m, d: y === t.getFullYear() && m === t.getMonth() + 1 ? t.getDate() : null }; render();
    }
    var cells = [], hits = [], i, fi = fillInfo(r);
    for (i = 0; i < lead; i++) cells.push(h('span', { 'aria-hidden': 'true' }));
    for (i = 1; i <= days; i++) (function (day) {
      var at = F.at(S, new Date(c.y, c.m - 1, day, 12, 0));
      if (!at) { cells.push(h('span', { class: 'off', text: String(day) })); return; }
      var e = S.STEM_ELEMENT[at.day.s];
      // 길일 찾기: 고른 일과 어울리는 관계의 날만 또렷하게 둔다
      var fillDay = !!fi && e === fi.e;
      var hit = state.find && S.relation(S.STEM_ELEMENT[r.dayMaster], e) === state.find;
      if (hit) hits.push(day);
      cells.push(h('button', { type: 'button', class: EL[e] + (isNow && day === t.getDate() ? ' now' : '') + (fillDay ? ' fill' : '') + (state.find && !hit ? ' dim' : ''), 'aria-pressed': c.d === day ? 'true' : 'false',
        'aria-label': tr(c.m + '월 ' + day + '일 ', MONTHS[c.m - 1] + ' ' + day + ' ') + pillarNameKo(at.day) + (isNow && day === t.getDate() ? tr(' (오늘)', ' (today)') : '') + (fillDay ? ' (채움 날)' : ''),
        onclick: function () { state.cal.d = day; render(); } },
        h('span', { text: String(day) }), h('i', { lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[at.day.s] + S.BRANCHES[at.day.b] }), fillDay ? h('b', { class: 'filldot', 'aria-hidden': 'true' }) : null));
    })(i);
    var detail;
    if (c.d) {
      var at = F.at(S, new Date(c.y, c.m - 1, c.d, 12, 0)), d = F.daily(S, r.dayMaster, at, lang());
      var today = isNow && c.d === t.getDate();
      // 운세 글의 첫 줄은 "오늘은 …"으로 시작하므로, 다른 날에는 "이날은 …"으로 바꾼다
      var mood = today ? d.mood : d.mood.replace(/^오늘은/, '이날은').replace(/^Today is/, 'This is');
      detail = h('div', { class: 'card ' + EL[d.element], 'data-say': '' },
        h('span', { class: 'badge', text: dateLabel(at) + ' · ' + S.STEMS[d.pillar.s] + S.BRANCHES[d.pillar.b] + ' ' + pillarNameKo(d.pillar) + tr('일', ' day') + (today ? tr(' · 오늘', ' · today') : '') }),
        h('h3', { text: d.title }), h('p', { text: mood + ' ' + d.body }), fillDayNote(r, at, today), luckLine(r, c.y, c.m, c.d, today));
    } else detail = h('div', { class: 'card', 'data-say': '' }, h('p', { style: 'margin:0', text: tr('날짜를 누르면 그날의 운세를 읽어 주마.', 'Tap a date to read that day.') }));
    return [
      h('div', { class: 'top' }, h('h1', { text: tr('달력', 'Calendar') }), whoButton(r)),
      h('div', { class: 'card cal' },
        h('div', { class: 'calnav' },
          h('button', { type: 'button', 'aria-label': tr('앞 달', 'Previous month'), onclick: function () { move(-1); }, text: '‹' }),
          h('b', { 'aria-live': 'polite', text: tr(c.y + '년 ' + c.m + '월', MONTHS[c.m - 1] + ' ' + c.y) }),
          h('button', { type: 'button', 'aria-label': tr('다음 달', 'Next month'), onclick: function () { move(1); }, text: '›' })),
        h('div', { class: 'calfind' },
          h('b', { text: tr('나의 길일 찾기', 'Find my days') }),
          h('p', { text: tr('하려는 일을 고르면 그 일과 어울리는 날만 또렷하게 보인단다.', 'Pick what you plan to do, and the days that suit it stay bright.') }),
          h('div', { class: 'calpick' }, F.texts[lang() === 'en' ? 'en' : 'ko'].purposes.map(function (x) {
            return h('button', { type: 'button', 'aria-pressed': state.find === x.rel ? 'true' : 'false', onclick: function () { state.find = state.find === x.rel ? null : x.rel; render(); }, text: x.label });
          }))),
        h('div', { class: 'calgrid head', 'aria-hidden': 'true' }, (lang() === 'en' ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['일', '월', '화', '수', '목', '금', '토']).map(function (w) { return h('span', { text: w }); })),
        h('div', { class: 'calgrid' }, cells),
        h('div', { class: 'callegend' }, [0, 1, 2, 3, 4].map(function (e) { return h('span', { class: EL[e], text: N().elementHan[e] + ' ' + N().elementSound[e] }); })),
        fillLegend(fi),
        state.find ? h('div', { class: 'calhits' },
          h('b', { text: tr('이달의 어울리는 날', 'Days that suit it this month') }),
          h('div', {}, hits.map(function (day) { return h('button', { type: 'button', onclick: function () { state.cal.d = day; render(); }, text: tr(day + '일', String(day)) }); })),
          h('p', { text: tr('길일이라고 무조건 좋은 날은 아니란다. 네 일간과 그날 천간의 관계가 하려는 일과 어울리는 날이라는 뜻이지. 중요한 날짜는 네 사정에 맞게 정하렴.', 'A "good day" here does not mean a lucky day. It means the day\'s stem relates to your day master in a way that suits what you plan to do. Choose important dates to fit your circumstances.') })) : null,
        isNow ? null : h('button', { type: 'button', class: 'btn ghost', style: 'margin-top:10px', onclick: function () { state.cal = null; render(); }, text: tr('이번 달로', 'Back to this month') })),
      detail,
      h('p', { class: 'small', text: tr('글자 색은 그날 천간의 오행이란다. 좋은 날과 나쁜 날을 가르는 달력이 아니라, 그날의 분위기를 미리 보는 참고용이지.', 'Colours show the element of each day\'s stem. This calendar does not mark good or bad days. It is a preview of each day\'s mood, for reference.') }),
    ];
  }

  // ----- 오늘 -----
  var REL_LINE = {
    same: ['같은 오행끼리 만난 날이구나.', 'Your element meets the same element today.'],
    output: ['네 기운이 오늘의 기운을 낳는 날이구나.', 'Your element feeds today\'s element.'],
    wealth: ['네 기운이 오늘의 기운을 다스리는 날이구나.', 'Your element handles today\'s element.'],
    power: ['오늘의 기운이 네 기운을 다듬는 날이구나.', 'Today\'s element shapes yours.'],
    resource: ['오늘의 기운이 네 기운을 도와주는 날이구나.', 'Today\'s element supports yours.'],
  };
  function dateLabel(now) {
    var d = new Date(now.y, now.m - 1, now.d);
    if (lang() === 'en') return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][now.m - 1] + ' ' + now.d;
    return now.m + '월 ' + now.d + '일 ' + '일월화수목금토'.charAt(d.getDay()) + '요일';
  }
  function todayView() {
    var p = cur(), r = calc(p), now = F.at(S, new Date());
    var d = F.daily(S, r.dayMaster, now, lang()), m = F.monthly(S, r.dayMaster, now, lang());
    var ye = S.STEM_ELEMENT[now.year.s], yrel = S.relation(S.STEM_ELEMENT[r.dayMaster], ye), yt = T.yearTexts[lang()].relation[yrel];
    var myE = S.STEM_ELEMENT[r.dayMaster];
    var detail = null;
    if (state.open === 'month') detail = h('div', { class: 'card ' + EL[m.element], 'data-say': '' }, h('span', { class: 'badge', text: tr('이달 · ', 'This month · ') + S.STEMS[m.pillar.s] + S.BRANCHES[m.pillar.b] + ' ' + pillarNameKo(m.pillar) + tr('월', ' month') }), h('h3', { text: m.title }), h('p', { text: m.body }), h('p', { class: 'small', style: 'margin:8px 0 0', text: tr('사주에서 달은 절기에 바뀐단다.', 'In Saju the month changes at a solar term.') }));
    if (state.open === 'year') detail = h('div', { class: 'card ' + EL[ye], 'data-say': '' }, h('span', { class: 'badge', text: now.year && (S.yearAt(new Date()).sajuYear + ' · ' + S.STEMS[now.year.s] + S.BRANCHES[now.year.b] + ' ' + pillarNameKo(now.year) + tr('년', ' year')) }), h('h3', { text: yt.title }), h('p', { text: T.yearTexts[lang()].mood[ye] }), h('p', { text: yt.body }), h('p', { class: 'small', style: 'margin:8px 0 0', text: tr('사주에서 해는 입춘(2월 4일 무렵)에 바뀐단다.', 'In Saju the year changes at Ipchun (around Feb 4).') }));
    // 올해를 펼치면 내년(다음 입춘부터의 해)도 함께 보여 준다
    var detail2 = null;
    if (state.open === 'year') {
      var ny = S.yearAt(new Date(S.yearAt(new Date()).sajuYear + 1, 5, 15)), ne = S.STEM_ELEMENT[ny.s], nt = T.yearTexts[lang()].relation[S.relation(S.STEM_ELEMENT[r.dayMaster], ne)];
      detail2 = h('div', { class: 'card ' + EL[ne] }, h('span', { class: 'badge', text: tr('내년 · ', 'Next year · ') + ny.sajuYear + ' · ' + S.STEMS[ny.s] + S.BRANCHES[ny.b] + ' ' + pillarNameKo(ny) + tr('년', ' year') }), h('h3', { text: nt.title }), h('p', { text: T.yearTexts[lang()].moodNext[ne] }), h('p', { text: nt.body }), h('p', { class: 'small', style: 'margin:8px 0 0', text: tr('내년은 ' + ny.sajuYear + '년 입춘(2월 4일 무렵)부터란다.', 'Next year starts at Ipchun, around 4 February ' + ny.sajuYear + '.') }));
    }
    function mini(key, e, label, title) {
      return h('button', { type: 'button', class: EL[e], 'aria-expanded': state.open === key ? 'true' : 'false', onclick: function () { state.open = state.open === key ? null : key; render(); } },
        h('span', { class: 'badge', text: label }), h('b', { text: title }), h('small', { text: state.open === key ? tr('접기', 'Hide') : tr('눌러서 읽기', 'Tap to read') }));
    }
    return [
      h('section', { class: 'hero ' + EL[d.element] },
        h('div', { class: 'top', style: 'margin:0' }, whoButton(r), h('span', { class: 'date', text: dateLabel(now) })),
        h('div', { class: 'big' }, h('b', { lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[d.pillar.s] }),
          h('div', {}, h('span', { class: 'badge', text: tr('오늘 · ', 'Today · ') + S.STEMS[d.pillar.s] + S.BRANCHES[d.pillar.b] + ' ' + pillarNameKo(d.pillar) + tr('일', ' day') }), h('h2', { text: d.title }))),
        h('p', { text: d.mood + ' ' + d.body })),
      h('div', { class: 'mini' },
        mini('month', m.element, tr('이달 ', 'Month ') + S.STEMS[m.pillar.s] + S.BRANCHES[m.pillar.b], m.title),
        mini('year', ye, tr('올해 ', 'Year ') + S.STEMS[now.year.s] + S.BRANCHES[now.year.b], yt.title)),
      detail, detail2,
      (function () { var t0 = new Date(), ln = luckLine(r, t0.getFullYear(), t0.getMonth() + 1, t0.getDate(), true); return ln ? h('div', { class: 'card' }, ln) : null; })(),
      h('div', { class: 'card' },
        h('span', { class: 'badge', style: 'background:var(--soft);color:var(--muted)', text: p.name + ' ' + S.STEMS[r.dayMaster] + N().elementHan[myE] + ' × ' + tr('오늘 ', 'today ') + S.STEMS[d.pillar.s] + N().elementHan[d.element] }),
        h('p', { style: 'margin-top:6px', text: tr.apply(null, REL_LINE[d.relation]) + ' ' + tr('오늘의 운세는 네 일간과 그날 천간의 오행 관계로 골라 읽어 주는 글이란다.', 'The daily reading is chosen from how your day master relates to the day\'s stem.') })),
      h('p', { class: 'small', text: tr('풀이는 재미와 참고를 위한 것입니다. 중요한 결정의 근거로 삼지 마세요.', 'Readings are for fun and reference. Please do not base important decisions on them.') }),
    ];
  }

  // ----- 사주 -----
  function notesFor(r, who) {
    var out = [], b = r.notes.boundary;
    if (r.notes.unknownTime) out.push(tr('태어난 시간을 모른다니 시주는 비워 두었단다. 여섯 글자로 풀어 주마.', 'The hour pillar is left empty because the time of birth is unknown. The reading uses six letters.'));
    if (b === 'very-near') out.push(tr('너는 절기가 바뀌는 시각에서 1시간 안에 태어났구나. 셈의 오차 안이라 월주(또는 연주)가 바로 앞이나 뒤의 것일 수도 있단다.', 'Born within an hour of a solar term. That is within the margin of error, so the month (or year) pillar could be the one just before or after.'));
    if (b === 'near') out.push(tr('너는 절기가 바뀌는 날 근처에 태어났구나. 태어난 시간과 곳이 조금만 달라도 월주(또는 연주)가 바뀔 수 있으니 한 번 더 확인해 보렴.', 'Born close to a solar term. A small change in the time or place of birth can change the month (or year) pillar, so please double-check them.'));
    var t = r.notes.time;
    if (t && !r.notes.unknownTime) {
      var pl = S.placeById(t.place), at = pad(t.used.hh) + ':' + pad(t.used.mm);
      var day = t.used.y + '-' + t.used.m + '-' + t.used.d, dayKo = t.used.y + '년 ' + t.used.m + '월 ' + t.used.d + '일 ', atKo = t.used.hh + '시' + (t.used.mm ? ' ' + t.used.mm + '분' : ''), ro = t.used.mm ? '으로' : '로', other = day !== r.solar.y + '-' + r.solar.m + '-' + r.solar.d;
      if (t.fallback) out.push(tr('이 브라우저가 시간대 자료를 읽지 못해 한국 표준시로 셈했단다.', 'This browser could not read time zone data, so Korea Standard Time was used.'));
      if (t.abroad) out.push(tr(pl.ko + '의 그때 시간대로 셈했단다.', 'The chart uses the time zone of ' + pl.en + ' at that time.'));
      if (t.tz === 'Asia/Seoul' && t.offsetMin - t.dstMin === 510) out.push(tr('그때 한국 표준시는 지금보다 30분 늦었단다(1954~1961년). 절기는 그 시계로 맞추어 셈했지.', 'Korean standard time was 30 minutes behind the present time then (1954–1961). The solar terms were matched to that clock.'));
      if (t.gap) out.push(tr('그날은 시계를 당긴 날이라 그 시각은 시계에 없었단다. 당기기 전의 시계로 셈했지.', 'Clocks were moved ahead that day, so that time did not exist. It was read as the clock before the change.'));
      if (t.ambiguous) out.push(tr('그날은 시계를 늦춘 날이라 그 시각이 두 번 있었단다. 앞의 것(서머타임 시각)으로 셈했지.', 'Clocks were moved back that day, so that time happened twice. The earlier one (daylight saving time) was used.'));
      if (t.dstMin && !t.trueSolar && !t.gap) out.push(tr('그때는 서머타임이라 시계가 ' + (t.dstMin === 60 ? '1시간' : t.dstMin + '분') + ' 빨랐단다. 그만큼 빼서 ' + (other ? dayKo : '') + atKo + ro + ' 일주와 시주를 셈했지.', 'Daylight saving time was in effect, so clocks were ' + (t.dstMin === 60 ? 'one hour' : t.dstMin + ' minutes') + ' ahead. The day and hour pillars use ' + (other ? day + ' ' : '') + at + ' instead.'));
      if (t.trueSolar) out.push(tr('태어난 곳의 경도로 시간을 맞추어 ' + (other ? dayKo : '') + atKo + '(평균 태양시)' + ro + ' 일주와 시주를 셈했단다.', 'The day and hour pillars use ' + (other ? day + ' ' : '') + at + ', mean solar time for the longitude of the place of birth.'));
    }
    if (b === 'unknown-time') out.push(tr('너는 절기가 바뀌는 날에 태어났구나. 태어난 시간에 따라 월주(또는 연주)가 달라질 수 있어서, 낮 12시로 셈했단다.', 'Born on the day a solar term begins. The month (or year) pillar depends on the time of birth; noon was assumed.'));
    if (r.notes.lateNight) out.push(tr('너는 밤 11시대에 태어났구나. 일주는 그날 것을 쓰고 시주는 자시로 셈했단다. 다음 날로 넘겨 보는 방식도 있지.', 'Born between 11 p.m. and midnight. The day pillar stays that day and the hour is counted as Ja (子). Some schools move it to the next day instead.'));
    return out.map(function (t) { return h('p', { class: 'note', text: (who ? who + ': ' : '') + t }); });
  }
  function pillarsCard(r) {
    return h('div', { class: 'card' }, h('div', { class: 'pillars' }, ['hour', 'day', 'month', 'year'].map(function (k) {
      var p = r.pillars[k];
      function ch(han, e, read) { return h('span', { class: 'ch ' + EL[e], lang: 'zh-Hant' }, han, h('em', { lang: lang(), text: read })); }
      return h('div', { class: 'pillar' + (k === 'day' ? ' me' : '') },
        h('small', { text: N().pillars[k] + (k === 'day' ? tr(' · 나', ' · me') : '') }),
        p ? [ch(S.STEMS[p.s], S.STEM_ELEMENT[p.s], N().stems[p.s]), ch(S.BRANCHES[p.b], S.BRANCH_ELEMENT[p.b], N().branches[p.b])]
          : [h('span', { class: 'ch none', text: '?' }, h('em', { text: tr('모름', 'unknown') })), h('span', { class: 'ch none', text: '?' }, h('em', { text: tr('모름', 'unknown') }))]);
    })));
  }
  function elementsCard(r) {
    var et = T.elementTexts[lang()], max = Math.max.apply(null, r.elements), lines = [], missing = false;
    r.elements.forEach(function (n, i) { if (n >= 3) lines.push(et.many[i]); });
    r.elements.forEach(function (n, i) { if (n === 0) { lines.push(et.none[i]); missing = true; } });
    if (!lines.length) lines.push(et.balanced);
    return h('div', { class: 'card' },
      h('span', { class: 'badge', style: 'background:var(--soft);color:var(--muted)', text: tr('오행', 'Five elements') }),
      h('div', { class: 'bars' }, r.elements.map(function (n, i) {
        return h('div', { class: EL[i] }, h('span', { text: elLabel(i) }), h('u', {}, h('s', { style: 'width:' + (max ? Math.round(n / max * 100) : 0) + '%' })), String(n));
      })),
      lines.map(function (t) { return h('p', { text: t }); }),
      missing ? h('p', { class: 'small', style: 'margin:8px 0 0', text: et.missingNote }) : null,
      r.notes.unknownTime ? h('p', { class: 'small', style: 'margin:8px 0 0', text: tr('태어난 시간을 몰라 여섯 글자만 세었단다.', 'Only six letters were counted because the time of birth is unknown.') }) : null);
  }
  // 할머니가 읽어 주는 한 편의 풀이 (사이트의 grannyReading 과 같은 순서, 같은 고르는 법). 글이 한국어만 있어 영어에서는 null.
  var G_NUM = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  function mod60(n) { return ((n % 60) + 60) % 60; }
  function paras(text) { return text.split('\n\n').map(function (p) { return h('p', { text: p }); }); }
  function gTip(text) { return h('p', { class: 'tip', text: '할미가 권하는 일: ' + text }); }
  function elementBars(r) {
    var max = Math.max.apply(null, r.elements);
    return h('div', { class: 'bars' }, r.elements.map(function (n, i) {
      return h('div', { class: EL[i] }, h('span', { text: elLabel(i) }), h('u', {}, h('s', { style: 'width:' + (max ? Math.round(n / max * 100) : 0) + '%' })), String(n));
    }));
  }
  // 직장운·사업운: 일간 + 가장 많은 무리(S.strongestGroup). 글이 아직 없으면 섹션을 빼고 일곱 섹션만 보인다
  function jobSecs(r) {
    var jt = T.careerTexts && T.careerTexts[lang()], t = jt && jt[r.dayMaster];
    if (!t || !S.strongestGroup) return []; // 예전 saju.js 가 캐시에 남아 있으면 섹션을 뺀다
    var g = S.strongestGroup(r), el = (S.STEM_ELEMENT[r.dayMaster] + S.GROUPS.indexOf(g)) % 5;
    return [['직장운', t.career[g]], ['사업운', t.business[g]]].map(function (x) {
      return { name: x[0], el: el, kids: [h('h3', { text: x[1].title }), paras(x[1].body), gTip(x[1].tip)] };
    });
  }
  // 개운법: 가장 적은 기운을 채우는 법 + (셋 이상인 기운이 있으면) 덜어 내는 법. S.luckElements 가 고른다. 한국어만
  function luckSec(r) {
    var lt = T.luckTipTexts && T.luckTipTexts[lang()];
    if (!lt || !S.luckElements) return [];
    var L = S.luckElements(r), f = lt.fill[L.fill], m = L.many >= 0 ? lt.many[L.many] : null;
    return [{ name: '개운법', el: L.fill, kids: [
      h('h3', { text: f.title }), paras(f.body),
      h('ul', { class: 'luckitems', 'aria-label': '채우는 법' }, lt.labels.map(function (l, i) { return h('li', {}, h('b', { text: l }), ' ' + f.items[i]); })),
      m ? h('h4', { text: '넘치는 기운은 · ' + m.title }) : null, m ? paras(m.body) : null,
      gTip(f.tip), h('p', { class: 'small', text: lt.note })] }];
  }
  // 채움 날: 그날 천간의 오행이 내게 가장 적은 기운(S.luckElements 의 fill)과 같은 날. 개운법 글이 있는 한국어 화면에서만
  function fillInfo(r) {
    var lt = T.luckTipTexts && T.luckTipTexts[lang()];
    if (!lt || !S.luckElements) return null;
    var f = S.luckElements(r).fill;
    return { e: f, name: ['나무', '불', '흙', '쇠', '물'][f] };
  }
  function fillDayNote(r, at, today) {
    var fi = fillInfo(r);
    if (!fi || !at || S.STEM_ELEMENT[at.day.s] !== fi.e) return null;
    return h('p', { class: 'fillnote', text: (today ? '오늘' : '이날') + '은 네게 적은 ' + fi.name + ' 기운이 들어오는 채움 날이란다. 아래 개운 한 가지를 해 보기 좋은 날이지.' });
  }
  function fillLegend(fi) {
    return fi ? h('p', { class: 'fillnote' }, h('b', { class: 'filldot', 'aria-hidden': 'true' }), ' 채움 날: 네게 적은 ' + fi.name + ' 기운이 들어오는 날이란다. 그날을 누르면 개운 한 가지가 보이지.') : null;
  }
  // 날마다 바뀌는 개운 한 줄: 가장 적은 기운의 여섯 줄 가운데 날짜로 하나. 한국어만
  function luckLine(r, y, m, d, today) {
    var lt = T.luckTipTexts && T.luckTipTexts[lang()];
    if (!lt || !S.luckElements || !S.dayIndex) return null;
    var f = S.luckElements(r).fill, list = lt.daily[f];
    return h('p', { class: 'tip', text: (today ? '오늘' : '이날') + '의 개운 한 가지 (' + ['나무', '불', '흙', '쇠', '물'][f] + ' 기운 채우기): ' + list[S.dayIndex(y, m, d, list.length)] });
  }
  function grannyReading(r) {
    var G = T.grannyTexts && T.grannyTexts[lang()], st = T.seasonTexts && T.seasonTexts[lang()], it = T.iljuTexts && T.iljuTexts[lang()], tt = T.tenTexts && T.tenTexts[lang()];
    if (!G || !st || !it || !tt) return null;
    var s = r.dayMaster, e = S.STEM_ELEMENT[s], dm = T.dayMasters[lang()][s], n = N(), c = r.elements, t = tt[s];
    var season = st[s][r.pillars.month.b], dp = r.pillars.day, ilju = it[mod60(6 * dp.s - 5 * dp.b)];
    var craft = c[(e + 1) % 5], wealth = c[(e + 2) % 5], duty = c[(e + 3) % 5], learn = c[(e + 4) % 5];
    var work = duty === 0 && craft === 0 ? 'free' : duty > craft ? 'duty' : craft > duty ? 'craft' : 'both';
    var ten = [
      { head: '재물', el: (e + 2) % 5, d: t.wealth[Math.min(wealth, 3)] },
      { head: '일과 직업', el: work === 'craft' ? (e + 1) % 5 : (e + 3) % 5, d: t.work[work] },
      { head: '배움과 재능', el: (e + 4) % 5, d: t.learn[Math.min(learn, 3)] },
    ];
    var elLines = [], missing = false;
    c.forEach(function (x, i) { if (x >= 3) elLines.push(G.el.many[i]); });
    c.forEach(function (x, i) { if (x === 0) { elLines.push(G.el.none[i]); missing = true; } });
    if (!elLines.length) elLines.push(G.el.balanced);
    var max = Math.max.apply(null, c), top = c[e] === max ? e : c.indexOf(max);
    var hb = r.pillars.hour ? r.pillars.hour.b : -1;
    var hourKey = hb < 0 ? 'unknown' : hb >= 2 && hb <= 4 ? 'morning' : hb >= 5 && hb <= 7 ? 'day' : hb >= 8 && hb <= 10 ? 'evening' : 'night';
    var rhythm = G.rhythm[top];
    var now = S.yearAt(new Date()), nxt = S.yearAt(new Date(now.sajuYear + 1, 5, 15));
    var ye = S.STEM_ELEMENT[now.s], ne = S.STEM_ELEMENT[nxt.s], yr = G.year.relation[S.relation(e, ye)];
    function yearName(y) { return y.sajuYear + '년 ' + n.stems[y.s] + n.branches[y.b] + '년'; }
    var secs = [
      { name: '타고난 성품', el: e, kids: [
        h('h3', { text: dm.title }), paras(G.day[s]),
        h('h4', { text: '태어난 계절 · ' + season.title }), paras(season.body),
        h('h4', { text: '다섯 기운' }), h('p', { text: (r.notes.unknownTime && G.el.introUnknown) || G.el.intro }), elementBars(r),
        elLines.map(function (x) { return h('p', { text: x }); }),
        missing ? h('p', { class: 'small', style: 'margin:8px 0 0', text: G.el.missingNote }) : null,
        r.notes.unknownTime ? h('p', { class: 'small', style: 'margin:8px 0 0', text: G.el.unknownTime }) : null,
        gTip(season.tip)] },
      { name: '태어난 날 · ' + n.stems[dp.s] + n.branches[dp.b] + '일', short: '태어난 날', el: e, kids: [
        h('h3', { text: ilju.title }), paras(ilju.body), h('h4', { text: '가까운 사람에게는' }), paras(ilju.love), gTip(ilju.tip)] },
    ].concat(ten.map(function (x) {
      return { name: x.head, el: x.el, kids: [h('h3', { text: x.d.title }), paras(x.d.body), gTip(x.d.tip)] };
    })).concat([
      { name: '생활 리듬', el: top, kids: [h('h3', { text: rhythm.title }), paras(rhythm.body), h('p', { text: G.hour[hourKey] }), gTip(rhythm.tip)] },
      { name: '올해의 흐름', el: ye, kids: [
        h('h3', { text: yr.title }),
        h('p', { text: G.year.mood[ye].replace('{해는}', '올해는') + ' (' + yearName(now) + ')' }),
        paras(yr.body), gTip(yr.tip),
        h('h4', { text: '내년은 · ' + yearName(nxt) }),
        h('p', { text: G.year.mood[ne].replace('{해는}', '내년은') + ' ' + G.year.next[S.relation(e, ne)] }),
        h('p', { class: 'small', style: 'margin:8px 0 0', text: G.year.note })] },
    ]).concat(jobSecs(r), luckSec(r));
    var cards = secs.map(function (x, i) {
      return h('div', { class: 'card granny ' + EL[x.el], tabindex: '-1' }, h('span', { class: 'badge', text: G_NUM[i] + ' · ' + x.name }), x.kids);
    });
    return [
      h('div', { class: 'card granny ' + EL[e] },
        h('span', { class: 'badge', text: '할머니가 읽어 주는 내 사주' }),
        h('p', { text: (r.notes.unknownTime && G.helloUnknown) || G.hello[0] }),
        h('div', { class: 'chips', style: 'margin:8px 0' }, dm.strengths.map(function (x) { return h('span', { text: x }); })),
        h('p', { text: G.hello[1] }),
        h('div', { class: 'gnav', role: 'group', 'aria-label': '풀이 차례' }, secs.map(function (x, i) {
          return h('button', { type: 'button', text: G_NUM[i] + ' · ' + (x.short || x.name), onclick: function () { cards[i].scrollIntoView({ block: 'start' }); cards[i].focus({ preventScroll: true }); } });
        }))),
      cards,
      h('div', { class: 'card granny' },
        h('span', { class: 'badge', style: 'background:var(--soft);color:var(--muted)', text: '할머니의 맺음말' }),
        h('p', { text: G.bye }), h('p', { class: 'small', style: 'margin:8px 0 0', text: G.made })),
    ];
  }
  function chartView() {
    var p = cur(), r = calc(p), dm = T.dayMasters[lang()][r.dayMaster], e = S.STEM_ELEMENT[r.dayMaster], l = r.lunar;
    var dates = tr('양력 ', 'Solar ') + r.solar.y + '.' + r.solar.m + '.' + r.solar.d + (l ? ' · ' + tr('음력 ', 'Lunar ') + l.y + '.' + (l.leap ? tr('윤', 'leap ') : '') + l.m + '.' + l.d : '');
    return [
      h('section', { class: 'hero center ' + EL[e] },
        h('div', { class: 'top', style: 'margin:0' }, whoButton(r), h('span', { class: 'date', text: dates })),
        h('span', { class: 'glyph', lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[r.dayMaster] }),
        h('span', { class: 'badge', text: tr('일간 · ', 'Day master · ') + stemLabel(r.dayMaster) }),
        h('h2', { text: dm.title }),
        h('div', { class: 'chips' }, dm.strengths.map(function (s) { return h('span', { text: s }); }))),
      pillarsCard(r), notesFor(r),
      grannyReading(r) || [h('div', { class: 'card' }, h('p', { text: dm.body }), h('p', { class: 'tip', text: dm.tip })), elementsCard(r)],
      luckCard(r, function () { return p.gender; }, function (g) { p.gender = g; savePeople(); }),
      h('button', { type: 'button', class: 'btn', onclick: function () { imageSheet(p, r); }, text: tr('이미지로 저장', 'Save as image') }),
      h('p', { class: 'small', text: tr('일간은 태어난 날의 위 글자로, 사주에서 "나"를 나타냅니다. 풀이는 재미와 참고를 위한 것입니다.', 'The day master is the upper letter of your day of birth and stands for "you". Readings are for fun and reference.') }),
    ];
  }

  // ----- 궁합 -----
  function fillNames(s, A, B) {
    return s.replace(/(^|[.!?]\s+)?\{([AB])\}(이|은|을)?/g, function (m, pre, ph, josa) {
      var w = ph === 'A' ? A : B;
      // 받침에 따라 조사를 맞춘다. "나"는 "나가"가 아니라 "내가"로 쓴다.
      if (josa && !hasBatchim(w)) josa = { '이': '가', '은': '는', '을': '를' }[josa];
      if (w === '나' && josa === '가') w = '내';
      // 영어는 이름이 문장 속에서 어색하지 않도록 따옴표로 감싼다 (예: “Me” helps “Mom” grow).
      if (lang() === 'en') w = '“' + w + '”';
      return (pre || '') + w + (josa || '');
    });
  }
  function matchView() {
    if (people.length < 2) {
      return [
        h('div', { class: 'top' }, h('h1', { text: tr('궁합', 'Match') })),
        h('div', { class: 'card' }, h('h3', { style: 'margin-top:0', text: tr('한 사람을 더 저장해 주세요', 'Add one more person') }),
          h('p', { text: tr('궁합은 저장한 사람 가운데 두 명을 골라 본단다. 점수는 매기지 않지.', 'A match compares two saved people. There is no score.') })),
        h('button', { type: 'button', class: 'btn', onclick: function () { state.view = 'form'; state.editId = null; render(true); }, text: tr('+ 사람 더하기', '+ Add a person') }),
      ];
    }
    var a = find(state.match.a) || cur(), b = find(state.match.b);
    if (!b || b.id === a.id) b = people.filter(function (x) { return x.id !== a.id; })[0];
    state.match = { a: a.id, b: b.id };
    function sel(key, label) {
      var s = h('select', { class: 'in', id: 'm-' + key, onchange: function () {
        var other = key === 'a' ? 'b' : 'a';
        if (s.value === state.match[other]) state.match[other] = state.match[key]; // 같은 사람을 고르면 서로 바꾼다
        state.match[key] = s.value; render();
      } }, people.map(function (p) { return h('option', { value: p.id, selected: p.id === state.match[key], text: p.name }); }));
      return h('div', {}, h('label', { class: 'l', for: 'm-' + key, text: label }), s);
    }
    var ra = calc(a), rb = calc(b), ea = S.STEM_ELEMENT[ra.dayMaster], eb = S.STEM_ELEMENT[rb.dayMaster];
    var key = S.stemsCombine(ra.dayMaster, rb.dayMaster) ? 'combine' : S.relation(ea, eb), mt = T.matchTexts[lang()];
    function who(p, r, e) {
      return h('div', {}, h('span', { class: 'av ' + EL[e], lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[r.dayMaster] }), h('b', { text: p.name }), h('small', { text: stemLabel(r.dayMaster) }));
    }
    function person(p, r, e) {
      var dm = T.dayMasters[lang()][r.dayMaster];
      return h('div', { class: 'card ' + EL[e] }, h('span', { class: 'badge', text: p.name + ' · ' + stemLabel(r.dayMaster) }), h('h3', { text: dm.title }), h('p', { text: dm.body }));
    }
    // 긴 풀이 (사이트의 궁합과 같은 글): 관계 속의 모습, 말, 다툼, 함께 할 일, 오래 가려면, 음양, 오행, 일지, 띠, 한마디
    var mm = T.matchMore[lang()], rel = mm.rel[key], da = ra.pillars.day, db = rb.pillars.day;
    function fn(s, swap) { return swap ? fillNames(s, b.name, a.name) : fillNames(s, a.name, b.name); }
    var fills = [];
    for (var e = 0; e < 5; e++) {
      if (ra.elements[e] >= 2 && rb.elements[e] === 0) fills.push(fn(mm.fill[e], false));
      if (rb.elements[e] >= 2 && ra.elements[e] === 0) fills.push(fn(mm.fill[e], true));
    }
    if (!fills.length) fills = [mm.fillNone];
    function sec(head, paras) { return [h('h4', { text: head })].concat(paras.map(function (p) { return h('p', { text: p }); })); }
    var more = h('div', { class: 'more-read' },
      h('h4', { text: mm.heads.love }),
      h('p', {}, h('b', { text: a.name + ' · ' + stemLabel(da.s) + ' ' }), mm.love[da.s]),
      h('p', {}, h('b', { text: b.name + ' · ' + stemLabel(db.s) + ' ' }), mm.love[db.s]),
      sec(mm.heads.talk, [fn(rel.talk)]),
      sec(mm.heads.clash, [fn(rel.clash)]),
      sec(mm.heads.together, [fn(rel.together)]),
      sec(mm.heads.care, [fn(rel.care)]),
      sec(mm.heads.yy, [da.s % 2 === db.s % 2 ? mm.yy.same : mm.yy.diff]),
      sec(mm.heads.fill, fills.slice(0, 2)),
      sec(mm.heads.day + ' · ' + S.BRANCHES[da.b] + ' × ' + S.BRANCHES[db.b], [mm.day.intro + ' ' + mm.day[S.branchRelation(da.b, db.b)]]),
      sec(mm.heads.year + ' · ' + S.BRANCHES[ra.pillars.year.b] + ' × ' + S.BRANCHES[rb.pillars.year.b], [mm.year.intro + ' ' + mm.year[S.branchRelation(ra.pillars.year.b, rb.pillars.year.b)]]),
      sec(mm.heads.last, [fn(rel.last)]));
    return [
      h('div', { class: 'top' }, h('h1', { text: tr('궁합', 'Match') })),
      h('form', { class: 'card', onsubmit: function (ev) { ev.preventDefault(); } }, h('div', { class: 'row2' }, sel('a', tr('본인', 'First person')), sel('b', tr('상대방', 'Second person')))),
      h('div', { class: 'card' },
        h('div', { class: 'pair' }, who(a, ra, ea), h('span', { class: 'x', 'aria-hidden': 'true', text: '×' }), who(b, rb, eb)),
        h('h3', { style: 'margin-top:14px;text-align:center', text: fillNames(mt[key].title, a.name, b.name) }),
        h('p', { text: fillNames(mt[key].body, a.name, b.name) }),
        h('dl', { class: 'fit' },
          h('dt', { text: tr('잘 맞는 점', 'Where you fit') }), h('dd', { text: fillNames(mt[key].good, a.name, b.name) }),
          h('dt', { text: tr('함께 해 보기', 'Try together') }), h('dd', { text: fillNames(mt[key].try, a.name, b.name) })),
        more,
        h('p', { class: 'small', style: 'margin:14px 0 0', text: mm.note })),
      person(a, ra, ea), person(b, rb, eb),
      notesFor(ra, a.name), notesFor(rb, b.name),
    ];
  }

  // ----- 사람들 -----
  function setLang(l) {
    doc.documentElement.setAttribute('data-lang', l); doc.documentElement.lang = l; store(K_LANG, l); render();
  }
  function peopleView() {
    function langRadio(v, label) {
      return h('label', {}, h('input', { type: 'radio', name: 'lang', value: v, checked: lang() === v, onchange: function () { setLang(v); } }), h('span', { text: label }));
    }
    return [
      h('div', { class: 'top' }, h('h1', { text: tr('사람들', 'People') }), h('span', { class: 'date', text: tr(people.length + '명', people.length + (people.length === 1 ? ' person' : ' people')) })),
      h('div', { class: 'card list' }, people.map(function (p) {
        var r = calc(p);
        return h('div', { class: 'item' },
          h('span', { class: 'av ' + EL[S.STEM_ELEMENT[r.dayMaster]], lang: 'zh-Hant', 'aria-hidden': 'true', text: S.STEMS[r.dayMaster] }),
          h('button', { type: 'button', class: 'pick', 'aria-label': p.name + (p.id === curId ? tr(' (보는 중)', ' (viewing)') : tr(' 고르기', ', select')), onclick: function () { curId = p.id; savePeople(); render(); } },
            h('b', {}, p.id === curId ? h('span', { class: 'on', text: tr('보는 중', 'Viewing') }) : null, p.name), h('small', { text: birthLine(p) })),
          h('button', { type: 'button', class: 'edit', 'aria-label': p.name + tr(' 고치기', ', edit'), onclick: function () { state.view = 'form'; state.editId = p.id; render(true); }, text: tr('고치기', 'Edit') }));
      })),
      h('button', { type: 'button', class: 'btn', onclick: function () { state.view = 'form'; state.editId = null; render(true); }, text: tr('+ 사람 더하기', '+ Add a person') }),
      h('p', { class: 'small', text: tr('이 기기에만 저장됩니다. 서버로 보내지 않습니다. 브라우저 데이터를 지우면 함께 사라집니다.', 'Saved on this device only. Nothing is sent to a server. Clearing browser data removes it.') }),
      h('div', { class: 'card menu' },
        h('div', { style: 'display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--rule);font-size:14.5px;font-weight:700' },
          h('span', { id: 'lang-l', text: tr('언어', 'Language') }), h('div', { class: 'seg langseg', role: 'radiogroup', 'aria-labelledby': 'lang-l' }, langRadio('ko', '한국어'), langRadio('en', 'English'))),
        h('button', { type: 'button', onclick: function () { state.view = 'install'; render(true); } }, tr('홈 화면에 설치하는 법', 'How to install on the home screen'), h('span', { 'aria-hidden': 'true', text: '›' })),
        h('button', { type: 'button', onclick: function () { state.view = 'about'; render(true); } }, tr('안내와 계산 방식', 'About and how it is calculated'), h('span', { 'aria-hidden': 'true', text: '›' })),
        h('a', { href: SITE, target: '_blank', rel: 'noopener' }, tr('여덟 글자 웹사이트 (사주 배우기, 영상)', 'Eight Letters website (learn Saju, videos)'), h('span', { 'aria-hidden': 'true', text: '↗' })),
        h('button', { type: 'button', class: 'red', onclick: function () {
          if (!window.confirm(tr('저장한 사람 ' + people.length + '명을 모두 지울까요? 되돌릴 수 없습니다.', 'Delete all ' + people.length + ' saved people? This cannot be undone.'))) return;
          people = []; curId = null; store(K_PEOPLE, null); store(K_CUR, null); state.tab = 'today'; state.match = { a: null, b: null }; render(true);
        } }, tr('모두 지우기', 'Delete everything'))),
    ];
  }

  // ----- 사람 더하기 / 고치기 -----
  var ERR = {
    name: ['이름(별명)을 넣어 주세요.', 'Please enter a name or nickname.'],
    date: ['생년월일을 다시 확인해 주세요. 없는 날짜입니다.', 'Please check the date of birth. That date does not exist.'],
    empty: ['생년월일을 모두 넣어 주세요.', 'Please fill in the year, month and day.'],
    range: ['1900년부터 2100년까지만 볼 수 있어요.', 'Only years from 1900 to 2100 are supported.'],
    time: ['태어난 시간을 넣거나 "태어난 시간을 몰라요"를 골라 주세요.', 'Enter a time of birth, or tick "I do not know the time of birth".'],
    'lunar-date': ['그런 음력 날짜가 없습니다. 윤달 여부와 날짜를 확인해 주세요.', 'That lunar date does not exist. Please check the day and the leap month box.'],
    'lunar-unsupported': ['이 브라우저에서는 음력을 바꿀 수 없어요. 양력으로 넣어 주세요.', 'This browser cannot convert lunar dates. Please enter a solar date.'],
  };
  function formView(p, first) {
    var v = p || { name: first ? tr('나', 'Me') : '', calendar: 'solar', year: '', month: '', day: '', leap: false, unknownTime: false, hour: 0, minute: 0, place: 'seoul', trueSolar: false };
    function opts(n, val) { var o = [h('option', { value: '', text: '' })]; for (var i = 1; i <= n; i++) o.push(h('option', { value: i, selected: +val === i, text: String(i) })); return o; }
    var name = h('input', { class: 'in', id: 'f-name', type: 'text', maxlength: 20, autocomplete: 'off', value: v.name });
    var solar = h('input', { type: 'radio', name: 'f-cal', value: 'solar', checked: v.calendar !== 'lunar' });
    var lunar = h('input', { type: 'radio', name: 'f-cal', value: 'lunar', checked: v.calendar === 'lunar' });
    var y = h('input', { class: 'in', id: 'f-y', type: 'number', inputmode: 'numeric', min: S.MIN_YEAR, max: S.MAX_YEAR, placeholder: '1995', value: v.year });
    var m = h('select', { class: 'in', id: 'f-m' }, opts(12, v.month)), d = h('select', { class: 'in', id: 'f-d' }, opts(31, v.day));
    var leap = h('input', { type: 'checkbox', id: 'f-leap', checked: !!v.leap });
    var leapRow = h('label', { class: 'check', for: 'f-leap', hidden: v.calendar !== 'lunar' }, leap, tr('윤달이에요', 'Leap month'));
    var t = h('input', { class: 'in', id: 'f-t', type: 'time', value: p && !p.unknownTime ? pad(p.hour) + ':' + pad(p.minute) : '', disabled: !!v.unknownTime });
    var unknown = h('input', { type: 'checkbox', id: 'f-unknown', checked: !!v.unknownTime });
    var curPlace = S.placeById(v.place).id;
    function placeGroup(kr, label) { return h('optgroup', { label: label }, S.PLACES.filter(function (x) { return !!x.kr === kr; }).map(function (x) { return h('option', { value: x.id, selected: x.id === curPlace, text: tr(x.ko, x.en) }); })); }
    var place = h('select', { class: 'in', id: 'f-place' }, placeGroup(true, tr('한국', 'Korea')), placeGroup(false, tr('해외', 'Abroad')));
    var trueSolar = h('input', { type: 'checkbox', id: 'f-solar', checked: !!v.trueSolar && !v.unknownTime, disabled: !!v.unknownTime });
    var err = h('p', { class: 'err', role: 'alert', hidden: true });
    function sync() { leapRow.hidden = !lunar.checked; if (!lunar.checked) leap.checked = false; t.disabled = unknown.checked; if (unknown.checked) t.value = ''; trueSolar.disabled = unknown.checked; if (unknown.checked) trueSolar.checked = false; }
    [solar, lunar, unknown].forEach(function (el) { el.addEventListener('change', sync); });
    function fail(code) { err.textContent = tr.apply(null, ERR[code] || ERR.date); err.hidden = false; }
    function submit(ev) {
      ev.preventDefault();
      var nm = name.value.trim();
      if (!nm) return fail('name');
      if (!y.value || !m.value || !d.value) return fail('empty');
      var tm = /^(\d{1,2}):(\d{2})/.exec(t.value || '');
      if (!unknown.checked && !tm) return fail('time');
      var rec = { id: p ? p.id : 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: nm.slice(0, 20),
        calendar: lunar.checked ? 'lunar' : 'solar', year: parseInt(y.value, 10), month: parseInt(m.value, 10), day: parseInt(d.value, 10),
        leap: leap.checked, unknownTime: unknown.checked, hour: tm ? +tm[1] : 0, minute: tm ? +tm[2] : 0,
        place: S.placeById(place.value).id, trueSolar: trueSolar.checked && !unknown.checked, gender: p ? p.gender : null };
      var r = S.compute(rec);
      if (!r.ok) return fail(r.error);
      if (p) people = people.map(function (x) { return x.id === p.id ? rec : x; }); else { people.push(rec); curId = rec.id; }
      savePeople(); state.view = null; if (first) state.tab = 'today'; render(true);
    }
    function back() { state.view = null; render(true); }
    return [
      first ? h('div', { class: 'intro' }, h('span', { class: 'logo', lang: 'zh-Hant', 'aria-hidden': 'true', text: '八' }),
        h('h1', { text: tr('태어난 날의 여덟 글자', 'The eight letters of your birthday') }),
        h('p', { text: tr('생일을 넣으면 내 사주와 오늘의 운세를 보여 드려요.', 'Enter your birthday to see your chart and a reading for today.') }))
        : h('div', { class: 'top' }, h('h1', { text: p ? tr('고치기', 'Edit') : tr('사람 더하기', 'Add a person') }), h('button', { type: 'button', class: 'back', onclick: back, text: tr('취소', 'Cancel') })),
      h('form', { class: 'card', novalidate: true, onsubmit: submit },
        h('div', { class: 'f', style: 'margin-top:0' }, h('label', { class: 'l', for: 'f-name', text: tr('이름 (별명)', 'Name (nickname)') }), name),
        h('fieldset', {}, h('legend', { text: tr('달력', 'Calendar') }),
          h('div', { class: 'seg' }, h('label', {}, solar, h('span', { text: tr('양력', 'Solar') })), h('label', {}, lunar, h('span', { text: tr('음력', 'Lunar') })))),
        h('fieldset', {}, h('legend', { text: tr('생년월일', 'Date of birth') }),
          h('div', { class: 'ymd' },
            h('div', {}, h('label', { for: 'f-y', text: tr('년', 'Year') }), y),
            h('div', {}, h('label', { for: 'f-m', text: tr('월', 'Month') }), m),
            h('div', {}, h('label', { for: 'f-d', text: tr('일', 'Day') }), d)),
          leapRow),
        h('div', { class: 'f' }, h('label', { class: 'l', for: 'f-t', text: tr('태어난 시간', 'Time of birth') }), t,
          h('label', { class: 'check', for: 'f-unknown' }, unknown, tr('태어난 시간을 몰라요', 'I do not know the time of birth'))),
        h('div', { class: 'f' }, h('label', { class: 'l', for: 'f-place', text: tr('태어난 곳', 'Place of birth') }), place,
          h('label', { class: 'check', for: 'f-solar' }, trueSolar, tr('경도로 시간 맞추기 (진태양시)', 'Adjust for longitude (true solar time)'))),
        err,
        h('div', { class: 'f' }, h('button', { type: 'submit', class: 'btn', text: first ? tr('시작하기', 'Start') : tr('저장', 'Save') }),
          p ? h('button', { type: 'button', class: 'btn danger', onclick: function () {
            if (!window.confirm(tr('"' + p.name + '"을(를) 지울까요?', 'Delete "' + p.name + '"?'))) return;
            people = people.filter(function (x) { return x.id !== p.id; });
            if (curId === p.id) curId = people[0] ? people[0].id : null;
            state.match = { a: null, b: null };
            if (people.length) savePeople(); else { store(K_PEOPLE, null); store(K_CUR, null); state.tab = 'today'; }
            state.view = null; render(true);
          }, text: tr('이 사람 지우기', 'Delete this person') }) : null)),
      h('p', { class: 'small', text: tr('넣은 생일은 이 기기에만 저장됩니다. 서버로 보내지 않고, 가입도 없습니다. 풀이는 재미와 참고를 위한 것입니다.', 'The birthday is saved on this device only. Nothing is sent to a server and there is no sign-up. Readings are for fun and reference.') }),
    ];
  }

  // ----- 안내 화면 -----
  function page(title, body) {
    return [h('div', { class: 'top' }, h('h1', { text: title }), h('button', { type: 'button', class: 'back', onclick: function () { state.view = null; render(true); }, text: tr('닫기', 'Close') })), h('div', { class: 'card prose' }, body)];
  }
  function ul(items) { return h('ul', {}, items.map(function (t) { return h('li', { text: t }); })); }
  function installView() {
    return page(tr('홈 화면에 설치하는 법', 'How to install'), [
      h('p', { text: tr('설치하면 앱처럼 홈 화면에서 바로 열고, 인터넷이 없어도 쓸 수 있습니다.', 'Once installed it opens from your home screen like an app and works without the internet.') }),
      h('h2', { text: tr('아이폰 (Safari)', 'iPhone (Safari)') }),
      h('ol', {}, [tr('아래쪽의 공유 버튼(네모에서 화살표가 나오는 모양)을 누릅니다.', 'Tap the Share button (a square with an arrow).'), tr('"홈 화면에 추가"를 누릅니다.', 'Tap "Add to Home Screen".'), tr('"추가"를 누릅니다.', 'Tap "Add".')].map(function (t) { return h('li', { text: t }); })),
      h('h2', { text: tr('안드로이드 (Chrome)', 'Android (Chrome)') }),
      h('ol', {}, [tr('오른쪽 위의 점 세 개 메뉴를 누릅니다.', 'Tap the three-dot menu at the top right.'), tr('"홈 화면에 추가" 또는 "앱 설치"를 누릅니다.', 'Tap "Add to Home screen" or "Install app".')].map(function (t) { return h('li', { text: t }); })),
      h('h2', { text: tr('알아 둘 점', 'Good to know') }),
      ul([tr('저장한 생일은 설치한 그 기기, 그 브라우저에만 있습니다. 다른 기기로 옮겨지지 않습니다.', 'Saved birthdays live only on that device and browser. They do not move to other devices.'),
        tr('아이폰에서는 오래 열지 않으면 저장한 내용이 지워질 수 있습니다.', 'On iPhone, saved data may be removed if the app is not opened for a long time.'),
        tr('메뉴 이름은 휴대폰과 브라우저 판에 따라 조금 다를 수 있습니다.', 'Menu names can differ slightly by phone and browser version.')]),
    ]);
  }
  function aboutView() {
    return page(tr('안내와 계산 방식', 'About'), [
      h('h2', { style: 'margin-top:0', text: tr('재미와 참고를 위한 풀이입니다', 'Readings are for fun and reference') }),
      h('p', { text: tr('이 앱의 풀이는 미리 써 둔 글을 사주에 맞춰 골라 보여 주는 것입니다. 사람이 직접 봐 주는 상담이 아니며, 앞날을 맞히지 않습니다. 건강, 돈, 법률, 진로 같은 중요한 결정의 근거로 삼지 마세요.', 'The readings are pre-written texts chosen to match the chart. They are not a personal consultation and do not predict the future. Please do not base important decisions about health, money, law or career on them.') }),
      h('h2', { text: tr('개인 정보', 'Privacy') }),
      ul([tr('계산은 모두 이 기기 안에서 합니다. 생일과 이름은 서버로 보내지 않습니다.', 'All calculation happens on this device. Birthdays and names are not sent to any server.'),
        tr('저장한 사람은 이 기기의 브라우저 저장 공간에만 있습니다. "사람들" 탭에서 한 명씩 또는 모두 지울 수 있습니다.', 'Saved people are kept only in this browser\'s storage. You can delete one or all of them in the People tab.'),
        tr('가입, 광고, 방문 기록 수집이 없습니다.', 'There is no sign-up, advertising or tracking.'),
        tr('"이미지로 저장"한 그림에는 생년월일이 들어가지 않습니다. 다만 여덟 글자로 태어난 때를 어느 정도 짐작할 수 있습니다.', 'A saved image does not include the date of birth. The eight letters can still hint at roughly when someone was born.')]),
      h('h2', { text: tr('계산 방식', 'How it is calculated') }),
      ul([tr('해는 입춘에, 달은 절기에 바뀝니다. 날은 자정에 바뀝니다.', 'The year changes at Ipchun and the month at a solar term. The day changes at midnight.'),
        tr('밤 11시대에 태어나면 일주는 그날 것을 쓰고 시주는 자시로 봅니다.', 'For births between 11 p.m. and midnight the day pillar stays that day and the hour counts as Ja.'),
        tr('넣은 시간은 태어난 곳의 그때 시간대로 봅니다. 서머타임(한국은 1948~1951년, 1955~1960년, 1987~1988년)이었으면 그만큼 빼고 일주와 시주를 셉니다.', 'Times are read in the time zone of the place of birth at that time. During daylight saving time (in Korea 1948–1951, 1955–1960 and 1987–1988) the extra hour is taken off before counting the day and hour pillars.'),
        tr('1954년 3월 21일부터 1961년 8월 10일까지 한국 표준시는 지금보다 30분 늦었습니다. 절기는 그 시계로 맞춥니다.', 'From 21 March 1954 to 10 August 1961 Korean standard time was 30 minutes behind the present time. Solar terms are matched to that clock.'),
        tr('"경도로 시간 맞추기"를 고르면 태어난 곳의 경도로 맞춘 평균 태양시로 일주와 시주를 셉니다. 절기 시각의 오차는 15분쯤입니다.', 'With "Adjust for longitude", the day and hour pillars use mean solar time for the longitude of the place of birth. Solar-term times are accurate to about 15 minutes.'),
        tr('오행은 여덟 글자를 하나씩 셉니다 (지장간은 세지 않습니다).', 'Elements are counted once per letter (hidden stems are not counted).'),
        tr('오늘의 운세는 이 기기의 날짜를 씁니다. 내 일간과 그날 천간의 오행 관계 다섯 가지로 글을 고릅니다.', 'The daily reading uses this device\'s date and is chosen from five relations between your day master and the day\'s stem.'),
        tr('사주는 유파에 따라 계산이 조금씩 다릅니다.', 'Schools of Saju differ slightly in how they calculate.')]),
      h('p', { class: 'small', text: tr('여덟 글자 · Eight Letters. 풀이 글과 계산은 여덟 글자 웹사이트와 같습니다.', 'Eight Letters. Texts and calculation are shared with the Eight Letters website.') }),
    ]);
  }

  // ---------- 아래에서 올라오는 창 ----------
  var lastFocus = null;
  function openSheet(title, body) {
    lastFocus = doc.activeElement;
    clear(sheet);
    var box = h('div', { class: 'box', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, h('h2', { text: title }), body);
    sheet.appendChild(box); sheet.hidden = false; box.focus();
  }
  function closeSheet() { sheet.hidden = true; clear(sheet); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  sheet.addEventListener('click', function (ev) { if (ev.target === sheet) closeSheet(); });
  doc.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });

  // ---------- 이미지로 저장 ----------
  function drawCard(p, r, withName) {
    var W = 1080, H = 1350, c = doc.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), e = S.STEM_ELEMENT[r.dayMaster], col = EL_COLOR[e], dm = T.dayMasters[lang()][r.dayMaster];
    var sans = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif', serif = '"Noto Serif KR","Nanum Myeongjo","AppleMyungjo","Batang",serif';
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, col[1]); g.addColorStop(0.62, '#f4efe6');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    function rr(px, py, w, hh, rad, fill) { x.beginPath(); x.moveTo(px + rad, py); x.arcTo(px + w, py, px + w, py + hh, rad); x.arcTo(px + w, py + hh, px, py + hh, rad); x.arcTo(px, py + hh, px, py, rad); x.arcTo(px, py, px + w, py, rad); x.closePath(); x.fillStyle = fill; x.fill(); }
    function pill(text, cx, cy, font, bg, fg, padX, hh) { x.font = font; var w = x.measureText(text).width + padX * 2; rr(cx - w / 2, cy - hh / 2, w, hh, hh / 2, bg); x.fillStyle = fg; x.fillText(text, cx, cy + 2); return w; }
    var top = 110;
    if (withName) { x.font = '700 44px ' + sans; x.fillStyle = '#7a756b'; x.fillText(p.name, W / 2, top); }
    x.font = '700 300px ' + serif; x.fillStyle = col[0]; x.fillText(S.STEMS[r.dayMaster], W / 2, top + 210);
    pill(tr('일간 · ', 'Day master · ') + stemLabel(r.dayMaster), W / 2, top + 420, '800 38px ' + sans, '#fbf8f2', col[0], 34, 70);
    // 제목 (길면 두 줄)
    var ts = 64; x.font = '700 64px ' + serif; // 긴 제목은 글자를 줄여 한 줄에 맞춘다 (두 줄이 되면 아래 글과 겹친다)
    while (x.measureText(dm.title).width > W - 160 && ts > 46) { ts -= 2; x.font = '700 ' + ts + 'px ' + serif; }
    x.fillStyle = '#1f2a24';
    var words = dm.title.split(' '), l1 = dm.title, l2 = '';
    if (x.measureText(dm.title).width > W - 160) { var cut = Math.ceil(words.length / 2); l1 = words.slice(0, cut).join(' '); l2 = words.slice(cut).join(' '); }
    x.fillText(l1, W / 2, top + 530); if (l2) x.fillText(l2, W / 2, top + 610);
    var cy = top + (l2 ? 710 : 640);
    // 강점 세 가지
    x.font = '700 36px ' + sans;
    var ws = dm.strengths.map(function (s) { return x.measureText(s).width + 56; }), total = ws.reduce(function (a, b) { return a + b; }, 0) + 20 * (ws.length - 1), sx = (W - total) / 2;
    dm.strengths.forEach(function (s, i) { rr(sx, cy - 32, ws[i], 64, 32, '#fbf8f2'); x.fillStyle = '#1f2a24'; x.fillText(s, sx + ws[i] / 2, cy + 2); sx += ws[i] + 20; });
    // 네 기둥
    var bw = 190, gap = 28, px = (W - (bw * 4 + gap * 3)) / 2, py = cy + 90;
    rr(px - 36, py - 30, bw * 4 + gap * 3 + 72, 400, 40, '#fbf8f2');
    ['hour', 'day', 'month', 'year'].forEach(function (k, i) {
      var pl = r.pillars[k], bx = px + i * (bw + gap);
      x.font = '700 30px ' + sans; x.fillStyle = '#7a756b'; x.fillText(N().pillars[k] + (k === 'day' ? tr(' · 나', ' · me') : ''), bx + bw / 2, py + 10);
      [pl ? [S.STEMS[pl.s], S.STEM_ELEMENT[pl.s]] : null, pl ? [S.BRANCHES[pl.b], S.BRANCH_ELEMENT[pl.b]] : null].forEach(function (ch, j) {
        var by = py + 50 + j * 150;
        rr(bx + 15, by, bw - 30, 136, 28, ch ? EL_COLOR[ch[1]][1] : '#e9e2d3');
        x.font = '700 92px ' + serif; x.fillStyle = ch ? EL_COLOR[ch[1]][0] : '#7a756b'; x.fillText(ch ? ch[0] : '?', bx + bw / 2, by + 72);
      });
    });
    x.font = '700 34px ' + sans; x.fillStyle = '#7a756b';
    x.fillText(tr('여덟 글자 · Eight Letters', 'Eight Letters · 여덟 글자'), W / 2, H - 110);
    x.font = '500 28px ' + sans; x.fillText(tr('재미와 참고를 위한 풀이입니다', 'For fun and reference'), W / 2, H - 62);
    return c;
  }
  function imageSheet(p, r) {
    var withName = false, img = h('img', { alt: tr('사주 카드 미리보기', 'Chart card preview') }), canvas;
    function redraw() { canvas = drawCard(p, r, withName); img.src = canvas.toDataURL('image/png'); }
    function blob(cb) { canvas.toBlob(function (b) { cb(b); }, 'image/png'); }
    function save() {
      blob(function (b) {
        var url = URL.createObjectURL(b), a = h('a', { href: url, download: 'eight-letters.png' });
        doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      });
    }
    function share() {
      blob(function (b) {
        var file = new File([b], 'eight-letters.png', { type: 'image/png' });
        navigator.share({ files: [file], title: tr('여덟 글자', 'Eight Letters') }).catch(function () { /* 취소하면 아무것도 하지 않는다 */ });
      });
    }
    var canShare = false;
    try { canShare = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { canShare = false; }
    var nameBox = h('input', { type: 'checkbox', id: 'img-name', onchange: function () { withName = nameBox.checked; redraw(); } });
    redraw();
    openSheet(tr('이미지로 저장', 'Save as image'), [
      img,
      h('label', { class: 'check', for: 'img-name', style: 'margin:0 0 10px' }, nameBox, tr('이름 넣기 (' + p.name + ')', 'Include the name (' + p.name + ')')),
      h('p', { class: 'small', style: 'margin:0 0 12px', text: tr('그림에 생년월일은 들어가지 않습니다. 다만 여덟 글자로 태어난 때를 어느 정도 짐작할 수 있으니, 다른 사람의 사주는 그 사람에게 물어보고 공유해 주세요.', 'The image does not include the date of birth. The eight letters can still hint at when someone was born, so ask before sharing another person\'s chart.') }),
      h('button', { type: 'button', class: 'btn', onclick: save, text: tr('기기에 저장', 'Save to device') }),
      canShare ? h('button', { type: 'button', class: 'btn ghost', onclick: share, text: tr('공유', 'Share') }) : null,
      h('button', { type: 'button', class: 'btn ghost', onclick: closeSheet, text: tr('닫기', 'Close') }),
    ]);
  }

  // ---------- 시작 ----------
  render();
  // 자정을 넘기거나 다시 돌아왔을 때 오늘 화면을 새로 그린다.
  var shownDay = new Date().toDateString();
  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) return;
    var d = new Date().toDateString();
    if (d !== shownDay && sheet.hidden && !state.view) { shownDay = d; render(); }
  });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* 설치가 안 되어도 앱은 그대로 동작한다 */ }); });
  }
})();
