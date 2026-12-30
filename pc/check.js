/* 교정 점검: 기본 점검은 PC 안에서 바로, 정밀 교정은 클로드에게 맡긴다 */
const jong = c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? n % 28 : -1; };
const S = '맞춤법', G = '띄어쓰기';
// [찾을 말, 고칠 말, 이유]
const WORDS = [['됬', '됐'], ['되요', '돼요'], ['되서', '돼서'], ['돼는', '되는'], ['돼고', '되고'], ['돼면', '되면'], ['돼네', '되네'], ['되야', '돼야'], ['어떻해', '어떡해'], ['오랫만', '오랜만'], ['오랜동안', '오랫동안'], ['몇일', '며칠'], ['금새', '금세'], ['왠만', '웬만'], ['왠일', '웬일'], ['웬지', '왠지'],
  ['희안', '희한'], ['설겆이', '설거지'], ['역활', '역할'], ['곰곰히', '곰곰이'], ['일일히', '일일이'], ['깨끗히', '깨끗이'], ['번번히', '번번이'], ['틈틈히', '틈틈이'], ['꼼꼼이', '꼼꼼히'], ['솔직이', '솔직히'], ['가만이', '가만히'], ['어의없', '어이없'], ['어의가 없', '어이가 없'], ['바램', '바람'], ['있슴', '있음'], ['없슴', '없음'], ['읍니다', '습니다'],
  ['갯수', '개수'], ['댓가', '대가'], ['촛점', '초점'], ['헛점', '허점'], ['뒷통수', '뒤통수'], ['윗층', '위층'], ['윗쪽', '위쪽'], ['뒷쪽', '뒤쪽'], ['뒷편', '뒤편'], ['김치찌게', '김치찌개'], ['된장찌게', '된장찌개'], ['부대찌게', '부대찌개'], ['육계장', '육개장'], ['떡볶기', '떡볶이'], ['눈쌀', '눈살'], ['넓직', '널찍'], ['어짜피', '어차피'], ['할려고', '하려고'], ['할려는', '하려는'], ['볼려고', '보려고'],
  ['들어났', '드러났'], ['치뤘', '치렀'], ['치루', '치르'], ['잠궜', '잠갔'], ['담궜', '담갔'], ['건내', '건네'], ['건냈', '건넸'], ['내노라', '내로라'], ['절대절명', '절체절명'], ['풍지박산', '풍비박산'], ['서슴치', '서슴지'], ['무릎쓰', '무릅쓰'], ['무릎쓴', '무릅쓴'], ['통채로', '통째로'], ['통털', '통틀'], ['부숴지', '부서지'], ['부숴졌', '부서졌'], ['부셔지', '부서지'], ['부셔졌', '부서졌'],
  ['눈꼽', '눈곱'], ['닥달', '닦달'], ['널부러', '널브러'], ['움추', '움츠'], ['구렛나루', '구레나룻'], ['단언컨데', '단언컨대'], ['예컨데', '예컨대'], ['요컨데', '요컨대'], ['더우기', '더욱이'], ['일찌기', '일찍이'], ['어쨋', '어쨌'], ['염두해', '염두에'], ['뵈요', '봬요'], ['폐쇠', '폐쇄'], ['아니예요', '아니에요'], ['거에요', '거예요'], ['뭐에요', '뭐예요'], ['삼가해', '삼가'], ['핼쓱', '핼쑥'], ['짜집기', '짜깁기'], ['궁시렁', '구시렁'], ['주구장창', '주야장천'], ['쑥맥', '숙맥'], ['으례', '으레'], ['재털이', '재떨이'], ['계시판', '게시판'], ['휴계', '휴게'], ['않되', '안 되'], ['않돼', '안 돼'], ['않됩', '안 됩']];
// 다른 말의 일부일 수 있어 단어 첫머리에서만 보는 것 (사건내, 마치루 같은 경우)
const HEAD = new Set(['바램', '금새', '건내', '건냈', '치루', '치뤘', '계시판', '통털', '움추', '어의없', '볼려고', '눈꼽']);
const PATS = [
  [/되도(?!록|[가-힣]| 않)/g, () => '돼도', S, '되어도의 준말은 돼도'],
  [/되있/g, () => '돼 있', S, '되어 있'],
  [/(?<![가-힣])왠(?!지|만|일|[가-힣]*지)(?=[ ]?[가-힣])/g, () => '웬', S, '이유를 뜻하는 왠지 말고는 웬'],
  [/(?<![가-힣])않 ?(?=하|되|될|된|됐|돼|가[고는다면서]|먹|할|한다|했|해|좋|보[고이인])/g, () => '안 ', S, '동사 앞에서는 안'],
  [/(?<=[가-힣]지)( ?)안(?=는다|습니다|았다|았던|았고|았지|았어|네요)/g, () => ' 않', S, '-지 뒤에서는 않'],
  [/(?<![가-힣])구지(?= )/g, () => '굳이', S, ''],
  [/([가-힣])께(?=요?(?![가-힣]))/g, m => jong(m[1]) === 8 ? m[1] + '게' : null, S, '-ㄹ게로 쓴다'],
  [/([가-힣]) ?꺼(?=야|예요|에요|니까|라고|라는|지만|다(?![가-힣]))/g, m => jong(m[1]) === 8 && m[1] !== '불' ? m[1] + ' 거' : null, S, '것의 준말은 거'],
  [/(할|될|볼|갈|알|쓸|을|킬|낼|날|릴)수(?= ?(?:있|없|밖에))/g, m => m[1] + ' 수', G, '의존명사 수는 띄어 쓴다'],
  [/(할|될|볼|갈|알|쓸|을|킬|낼|날|릴)( ?)수(있|없)/g, m => `${m[1]} 수 ${m[3]}`, G, '의존명사 수는 띄어 쓴다'],
  [/(것|거)같(?=[은다아았습이])/g, m => m[1] + ' 같', G, ''], [/뿐만아니/g, () => '뿐만 아니', G, ''],
  [/(하|가|오|되|있|없|나|넘어가)는 데요(?=[?.!])/g, m => m[1] + '는데요', G, '어미 -는데는 붙여 쓴다'],
  [/(?<![가-힣])([가-힣]{2,}) \1(?![가-힣])/g, () => undefined, '반복', '같은 말이 이어서 2번 나온다'],
  [/(?<=[^\s]) {2,}(?=[^\s])/g, () => ' ', G, '빈칸이 2개 이상'], [/ +(?=[.,?!](?:[^.]|$))/g, () => '', G, '문장부호 앞 빈칸'],
  [/(?<!\.)\.\.(?!\.)/g, () => undefined, '부호', '마침표가 2개'], [/,,+/g, () => undefined, '부호', '쉼표가 겹쳤다'],
];
const DEFAULT_RULES = `# 내 문체 규칙. 1줄에 1개씩 적으면 점검할 때 표시합니다.
# 찾을 말
# 찾을 말 => 바꿀 말 | 이유
# /정규식/ | 이유
# 앞에 #을 붙이면 꺼집니다.

지독한 | 금지어
기괴한 | 금지어
완벽한 | 금지어
묘한 | 금지어
묵직한 | 금지어
끔찍한 | 금지어
서늘한 | 금지어
고요한 | 금지어
미친듯이 | 금지어
뼈를 깎는 | 금지어
등줄기를 타고 | 금지어
차가운 | 금지어
비릿한 | 금지어
마른 세수 | 금지어
멈칫 | 번역투
번갈아 | 피하는 표현
한참 보았다 | 피하는 표현
/(안경|화면|어깨|등) 너머로/ | 피하는 표현
/(대답|말)을 (고르|골랐|골라)/ | 피하는 표현
/짧게 (웃|따|숨|말|대답|답)/ | 짧게는 빼기
눈을 들었다 => 고개를 들었다 | 번역투
/(아니었다|않았다|없었다|못했다)\\.\\s+[^.\\n]{1,60}(였다|이었다|따름이었다)\\./ | 부정 뒤에 고쳐 말하는 구조
`;
let userRules = [], rulesRaw = null;
async function loadRules() {
  const raw = await api.rules(DEFAULT_RULES); if (raw === rulesRaw) return; rulesRaw = raw; userRules = [];
  for (let l of raw.split('\n')) {
    l = l.trim(); if (!l || l[0] === '#') continue; const re = l.match(/^\/(.+)\/\s*(?:\|\s*(.*))?$/); let m;
    try {
      if (re) userRules.push([new RegExp(re[1], 'g'), null, re[2] || '']);
      else if ((m = l.match(/^(.+?)(?:\s*=>\s*(.*?))?(?:\s*\|\s*(.*))?$/))) userRules.push([new RegExp((/^[가-힣]{1,2}한$/.test(m[1]) ? '(?<![가-힣])' : '') + m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), m[2] ?? null, m[3] || '']);
    } catch { toast(`점검 규칙을 읽지 못한 줄이 있습니다: ${l}`, 6000); }
  }
}
function localIssues(t) {
  const out = [], add = (a, len, fix, kind, why) => { const b = a + len, from = t.slice(a, b); if (len && fix !== from && !out.some(o => a < o.b && b > o.a)) out.push({ a, b, from, fix, kind, why }); };
  for (const [w, f, y] of WORDS) for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) {
    if (!(HEAD.has(w) && /[가-힣]/.test(t[i - 1] || ''))) add(i, w.length, f, S, y || '');
  }
  for (const [re, f, k, y] of PATS) if (f) for (const m of t.matchAll(re)) { const x = f(m); if (x !== null) add(m.index, m[0].length, x ?? null, k, y); }
  let p = 0; for (const l of t.split('\n')) {
    const n = c => l.split(c).length - 1, bad = n('"') % 2 ? '"' : n('“') !== n('”') ? (n('“') > n('”') ? '“' : '”') : null;
    if (bad) add(p + l.indexOf(bad), 1, null, '부호', '따옴표의 짝이 맞지 않는다'); p += l.length + 1;
  }
  for (const [re, f, y] of userRules) for (const m of t.matchAll(re)) add(m.index, m[0].length, f, '내 규칙', y);
  return out;
}

const K = { ed: null, issues: [], ai: [], skip: new Set(), at: -1, busy: false };
const keyOf = i => i.kind + '|' + i.from + '|' + i.fix;
function compute() {
  if (!K.ed?.rel) { K.issues = []; return; } const t = K.ed.ta.value; let from = 0;
  // 클로드가 찾은 곳은 글이 바뀔 때마다 원문 구절로 자리를 다시 찾는다
  const ai = K.ai.map(i => { let a = t.indexOf(i.from, from); if (a < 0) a = t.indexOf(i.from); if (a < 0) return null; from = Math.max(from, a + 1); return { ...i, a, b: a + i.from.length, ai: true }; }).filter(Boolean);
  const loc = localIssues(t).filter(l => l.kind === '내 규칙' || !ai.some(x => l.a < x.b && l.b > x.a));
  K.issues = [...ai, ...loc].filter(i => !K.skip.has(keyOf(i))).sort((x, y) => x.a - y.a);
}
let ckT; function recheck(ed) { if (K.ed !== ed || $('#check').hidden) return; clearTimeout(ckT); marks(); ckT = setTimeout(() => { compute(); drawCheck(); marks(); }, 350); }
const openCheck = guard(async ed => {
  if (!ed.rel) return; if (K.ed && K.ed !== ed) unmark(K.ed); if (K.ed !== ed || K.rel !== ed.rel) { if (K.busy) api.proofStop(); K.ai = []; K.skip.clear(); }
  K.ed = ed; K.rel = ed.rel; if ($('#check').hidden) { $('#check').hidden = false; anim($('#check'), [{ marginRight: -$('#check').offsetWidth + 'px' }, { marginRight: 0 }], 190); } await loadRules(); compute(); drawCheck(); marks(); status();
});
function closeCheck() { if (K.busy) api.proofStop(); if (K.ed) unmark(K.ed); K.ed = null; const c = $('#check'); anim(c, [{ marginRight: 0 }, { marginRight: -c.offsetWidth + 'px' }], 170).then(() => { if (!K.ed) c.hidden = true; }); }
function checkMoved(ed) { if (K.ed === ed && K.rel !== ed.rel) { if (!ed.rel) closeCheck(); else openCheck(ed); } }

/* 본문에 밑줄: 글자 배치가 같은 층을 뒤에 깔고 밑줄만 보이게 한다 */
function marks() {
  const ed = K.ed; if (!ed) return; let m = ed.layer; if (!m) { m = ed.layer = el('div', { className: 'marks' }); m.setAttribute('aria-hidden', 'true'); ed.wrap.prepend(m); }
  const t = ed.ta.value, k = []; let p = 0;
  for (const i of K.issues) { if (i.a < p || t.slice(i.a, i.b) !== i.from) continue; k.push(t.slice(p, i.a), el('mark', { className: i.kind === '내 규칙' ? 'my' : '', textContent: i.from })); p = i.b; }
  k.push(t.slice(p) + '\n'); m.replaceChildren(...k); m.scrollTop = ed.ta.scrollTop;
}
function unmark(ed) { ed.layer?.remove(); ed.layer = null; }
function fixOne(i) {
  const ta = K.ed.ta, y = ta.scrollTop; if (ta.value.slice(i.a, i.b) !== i.from) return recheck(K.ed);
  ta.focus({ preventScroll: true }); ta.setSelectionRange(i.a, i.b); document.execCommand(i.fix ? 'insertText' : 'delete', false, i.fix); ta.scrollTop = y; if (i.ai) K.ai = K.ai.filter(x => keyOf(x) !== keyOf(i) || x.from !== i.from); compute(); drawCheck(); marks();
}
function fixAll() {
  const ta = K.ed.ta, t = ta.value, y = ta.scrollTop, l = K.issues.filter(i => i.fix !== null && i.kind !== '내 규칙'); let o = '', p = 0, n = 0;
  for (const i of l) if (i.a >= p) { o += t.slice(p, i.a) + i.fix; p = i.b; n++; } o += t.slice(p);
  ta.focus({ preventScroll: true }); ta.select(); document.execCommand('insertText', false, o); ta.setSelectionRange(0, 0); ta.scrollTop = y; K.ai = []; compute(); drawCheck(); marks(); toast(`${n}곳을 고쳤습니다. Ctrl+Z로 한 번에 되돌릴 수 있습니다`);
}
const deep = guard(async () => {
  if (K.busy) return api.proofStop(); const ed = K.ed, rel = ed.rel; K.busy = true; K.note = '클로드가 읽는 중'; drawCheck();
  try { const r = await api.proof({ text: ed.ta.value, model: cfg.model || '' }); if (K.ed === ed && ed.rel === rel) { K.ai = r; K.note = r.length ? '' : '클로드가 더 찾은 곳이 없습니다'; compute(); marks(); } }
  catch (e) { K.note = e.message; } finally { K.busy = false; drawCheck(); }
});
api.on('claude', (t, d) => { if (t === 'proof' && K.busy) { K.note = d[1] > 1 ? `클로드가 읽는 중 (${d[0]}/${d[1]})` : '클로드가 읽는 중'; drawCheck(); } });
function drawCheck() {
  const c = $('#check'); if (!K.ed) return; const n = K.issues.length, can = K.issues.filter(i => i.fix !== null && i.kind !== '내 규칙').length, y = c.querySelector('.cl')?.scrollTop || 0;
  const list = el('div', { className: 'cl' }, ...(n ? K.issues.map(i => {
    const go = () => { K.ed.show(i.a, i.b); K.ed.ta.setSelectionRange(i.a, i.b); };
    const d = el('div', { className: 'is' }, el('button', { className: 'go', onclick: go }, el('small', { textContent: i.kind + (i.ai ? ', 클로드' : '') }), el('span', {}, el('s', { textContent: i.from.replace(/^ +$/, '빈칸') }), ...(i.fix !== null ? [' → ', el('b', { textContent: i.fix.trim() ? i.fix : i.fix ? '빈칸 1개' : '지움' })] : [])), ...(i.why ? [el('em', { textContent: i.why })] : [])));
    d.append(el('div', { className: 'acts' }, ...(i.fix !== null ? [el('button', { textContent: '고치기', onclick: () => fixOne(i) })] : []), el('button', { textContent: '그대로 두기', onclick: () => { K.skip.add(keyOf(i)); compute(); drawCheck(); marks(); } }))); return d;
  }) : [el('p', { className: 'none', textContent: '기본 점검에서 걸린 곳이 없습니다' })]));
  const x = el('button', { title: '점검 닫기', onclick: closeCheck }, icon('close')); x.setAttribute('aria-label', '점검 닫기');
  c.replaceChildren(el('div', { className: 'ch' }, el('h2', { textContent: `점검 ${n}건` }), x),
    el('div', { className: 'cd' }, el('p', { textContent: K.note || (api.web ? '자주 틀리는 맞춤법과 내 문체 규칙을 봅니다.' : '기본 점검은 자주 틀리는 맞춤법과 내 문체 규칙을 봅니다. 문맥까지 보려면 클로드 교정을 쓰세요.') }), ...(api.web ? [] : [el('button', { className: 'primary', textContent: K.busy ? '멈추기' : '클로드 교정', onclick: deep })]), el('button', { textContent: `맞춤법 ${can}곳 모두 고치기`, disabled: !can || K.busy, onclick: fixAll })),
    list, el('button', { className: 'rl', textContent: '내 문체 규칙 고치기', onclick: guard(async () => { if (api.web) { const r = await form({ title: '내 문체 규칙', ok: '저장', fields: [{ key: 't', label: '1줄에 규칙 1개', value: rulesRaw, area: true }] }); if (!r) return; await api.setRules(r.t); await loadRules(); compute(); drawCheck(); marks(); return; } await api.openRules(); toast('규칙을 저장한 뒤 점검을 다시 누르면 반영됩니다', 5000); }) }));
  c.querySelector('.cl').scrollTop = y;
}
