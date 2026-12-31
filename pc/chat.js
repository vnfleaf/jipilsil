/* 오른쪽 클로드 대화창 */
const C = { log: [], session: null, busy: null, ready: null, loaded: null };
const QUICK = ['지금 회차를 읽고 막히거나 어색한 부분을 짚어 줘', '앞 회차와 설정이 어긋나는 곳이 있는지 봐 줘', '다음 회차 전개를 3가지로 제안해 줘'];
const PHASE = { Read: '읽는 중', Grep: '찾는 중', Glob: '파일을 찾는 중', Edit: '고치는 중', Write: '쓰는 중' };
const cin = $('#cin'), clog = $('#clog');

// 오른쪽 클로드 창. 왼쪽 목록과 따로 열고 접는다
function openClaude(on = true, quiet) {
  const a = $('#claude'), was = !a.hidden && a.offsetWidth > 0; cfg.cc = on; api.cfg({ cc: on }); $('#ccBtn').classList.toggle('on', on); $('#ccBtn').setAttribute('aria-expanded', on); for (const e of [L, R]) e.unhit();
  if (on) { a.hidden = false; aw(); if (!a.offsetWidth && !$('#check').hidden) { closeCheck(); $('#check').hidden = true; } if (!was && !quiet) anim(a, [{ marginRight: -a.offsetWidth + 'px' }, { marginRight: 0 }], 190); ctx(); loadChat(); if (!C.ready) check(); }
  else if (quiet || !was) a.hidden = true; else anim(a, [{ marginRight: 0 }, { marginRight: -a.offsetWidth + 'px' }], 170).then(() => { if (!cfg.cc) a.hidden = true; });
}
const openSide = v => v === 'claude' && openClaude(true);
const toggleClaude = () => { const shown = cfg.cc && $('#claude').offsetWidth > 0; openClaude(!shown); if (shown) pane().ta.focus({ preventScroll: true }); else cin.focus({ preventScroll: true }); };
$('#ccBtn').append(icon('sideR'), '클로드'); $('#cfold').append(icon('sideR')); $('#ccBtn').onclick = $('#cfold').onclick = toggleClaude;
// 양쪽 창의 폭은 각각 기억한다
function aw() { const s = document.documentElement.style; s.setProperty('--aw', (cfg.awList || 264) + 'px'); s.setProperty('--cw', (cfg.awChat || 380) + 'px'); }
const gripper = (g, k, size) => { g.onpointerdown = e => {
  g.setPointerCapture(e.pointerId); g.onpointermove = m => { cfg[k] = Math.round(Math.max(k === 'awChat' ? 290 : 210, Math.min(innerWidth * .5, size(m)))); aw(); };
  g.onlostpointercapture = () => { g.onpointermove = g.onlostpointercapture = null; for (const e of [L, R]) e.unhit(); api.cfg({ [k]: cfg[k] }); };
}; };
gripper($('#grip'), 'awList', m => m.clientX); gripper($('#cgrip'), 'awChat', m => innerWidth - m.clientX);

/* 모델 고르기 */
const MODELS = ['claude-opus-5-6', 'claude-opus-5-5', 'claude-sonnet-5-6', 'claude-sonnet-5-5', 'claude-haiku-5-5'], OLD = { opus: MODELS[0], sonnet: MODELS[2], haiku: MODELS[4] };
const modelName = id => { const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id || ''); return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? '.' + m[3] : ''}` : id || ''; };
function drawModels() {
  const v = OLD[cfg.model] || cfg.model || '', l = v && !MODELS.includes(v) ? [...MODELS, v] : MODELS; if (v !== (cfg.model || '')) { cfg.model = v; api.cfg({ model: v }); }
  $('#cmodel').replaceChildren(el('option', { value: '', textContent: '기본' + (cfg.baseModel ? ` (${modelName(cfg.baseModel)})` : '') }), ...l.map(m => el('option', { value: m, textContent: modelName(m) }))); $('#cmodel').value = v;
}

const check = guard(async () => { C.ready = null; draw(); const s = await api.claudeStatus(); C.found = s.found; C.ready = s.found && s.loggedIn; C.known = true; draw(); });
let pollT;
const login = guard(async () => {
  await api.claudeLogin(); toast('브라우저에서 로그인을 마치면 자동으로 연결됩니다', 6000); clearInterval(pollT); let n = 0;
  pollT = setInterval(async () => { const s = await api.claudeStatus().catch(() => ({})); if (s.loggedIn || ++n > 60) { clearInterval(pollT); if (s.loggedIn) { C.ready = true; draw(); toast('클로드와 연결되었습니다'); } } }, 4000);
});
async function seekBad() { try { const n = await api.badNames(); if (n !== C.bad) { C.bad = n; C.jump = true; draw(); } } catch {} }
async function loadChat() { seekBad(); if (!work || C.loaded === work || C.busy) return; const w = work, c = await api.loadChat(w); if (w !== work) return; C.loaded = w; C.log = c.log || []; C.session = c.session || null; draw(); }
const keep = () => C.loaded && api.saveChat(C.loaded, { session: C.session, log: C.log }).catch(() => {});

const selOf = ed => ed.rel ? ed.ta.value.slice(ed.ta.selectionStart, ed.ta.selectionEnd) : '';
const target = () => active.rel ? active : L;
function ctx() { if (cfg?.side !== 'claude') return; const e = target(), s = selOf(e).trim(); $('#cctx').textContent = e.rel ? `함께 보냄: ${nameOf(e.rel)}${s ? `, 선택한 글 ${fmt(count(s))}자` : ''}` : '열린 문서 없음'; }
document.addEventListener('selectionchange', ctx);

/* 답변 그리기: 문장, 목록, ``` 본문 블록만 다룬다 */
function inline(p, t) { for (const s of t.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/)) p.append(/^\*\*.+\*\*$/.test(s) ? el('b', { textContent: s.slice(2, -2) }) : /^`.+`$/.test(s) ? el('code', { textContent: s.slice(1, -1) }) : s); return p; }
function acts(t) {
  const b = (n, f) => el('button', { type: 'button', textContent: n, onclick: guard(f) });
  return el('div', { className: 'acts' }, b('본문에 넣기', () => put(t, false)), b('선택한 글과 바꾸기', () => put(t, true)), b('자료로 저장', () => saveNote(null, t)), b('복사', async () => { await api.copy(t); toast('복사했습니다', 1500); }));
}
function put(t, swap) {
  const e = target(); if (!e.rel) throw new Error('먼저 문서를 열어 주세요'); const a = e.ta.selectionStart, z = e.ta.selectionEnd;
  if (swap && a === z) throw new Error('바꿀 부분을 본문에서 먼저 선택해 주세요');
  e.ta.focus({ preventScroll: true }); if (!swap) e.ta.setSelectionRange(z, z);
  document.execCommand('insertText', false, t); toast('넣었습니다. Ctrl+Z로 되돌릴 수 있습니다', 2500);
}
/* 앱 조작: 클로드가 적은 작업을 보여 주고, 작가가 실행을 눌러야만 처리한다 */
const SEC4 = ['원고', '설정', '등장인물', '플롯'], THEME = { 밝게: 'light', 종이: 'sepia', 어둡게: 'dark' }, NUM = { '글자 크기': ['fontSize', 12, 32], '줄 간격': ['lineHeight', 1.4, 2.6], '본문 폭': ['width', 440, 1100] };
const tail = r => String(r).split('/').pop(), JOB = {
  '폴더 만들기': j => `폴더 만들기: ${j['폴더']}`, '문서 만들기': j => `문서 만들기: ${j['폴더']}/${j['이름']}`, '회차 만들기': j => `회차 만들기: ${j['폴더'] || '원고'}에 ${j['부터']}~${j['까지']}화`, '이름 바꾸기': j => `이름 바꾸기: ${tail(j['대상'])} → ${j['이름']}`, '옮기기': j => `옮기기: ${tail(j['대상'])} → ${j['폴더']}`,
  '순서': j => `순서 바꾸기: ${j['폴더']} (${j['목록'].slice(0, 4).map(n => n.replace(/\/$|\.(txt|md)$/g, '')).join(', ')}${j['목록'].length > 4 ? ` 외 ${j['목록'].length - 4}개` : ''})`, '휴지통': j => `휴지통으로: ${j['대상']}`, '폴더 풀기': j => `폴더 풀기: ${j['대상']} (문서는 남음)`,
  '작품 정보': j => `작품 정보: ${[j['제목'] && `제목 '${j['제목']}'`, j['설명'] !== undefined && '설명 바꾸기'].filter(Boolean).join(', ')}`, '열기': j => `열기: ${tail(j['대상'])}`, '화면': j => `화면: ${Object.entries(j).filter(([k]) => k !== '일').map(([k, v]) => `${k} ${v}`).join(', ')}` };
function readJobs(s) { const l = JSON.parse(s); if (!Array.isArray(l) || !l.length) throw 0; return l.map(j => { const t = JOB[j['일']]?.(j); if (!t || t.includes('undefined')) throw 0; return [j, t]; }); }
async function runJob(j, w, map) {
  const l = await api.list(w), all = Object.values(l.docs).flat(), clean = p => String(p).replace(/^\/+|\/+$/g, '').replace(new RegExp(`^${RegExp.escape ? RegExp.escape(w) : w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`), '');
  const split = p => { p = clean(p); const i = p.indexOf('/'), s = i < 0 ? p : p.slice(0, i); if (!SEC4.includes(s)) throw new Error(`'${p}' 경로가 맞지 않습니다`); return [s, i < 0 ? '' : p.slice(i + 1)]; };
  const now = p => { p = clean(p); for (const [a, b] of map) if (p === a || p.startsWith(a + '/')) { const [s, f] = split(p); if (!all.some(d => d.rel === `${w}/${p}`) && !l.folders[s].includes(f)) p = b + p.slice(a.length); } return p; };
  const doc = p => { p = now(p); const d = all.find(d => d.rel === `${w}/${p}`) || all.find(d => d.rel.replace(/\.(txt|md)$/i, '') === `${w}/${p}`); return d?.rel; }, need = p => doc(p) || (() => { throw new Error(`'${p}' 문서를 찾지 못했습니다`); })();
  const dir = (p, must = true) => { const [s, f] = split(now(p)); if (must && f && !l.folders[s].includes(f)) throw new Error(`'${p}' 폴더를 찾지 못했습니다`); return [s, f]; }, one = j['일'], moved = (a, b) => map.push([clean(a), b]);
  if (one === '폴더 만들기') { const [s, f] = dir(j['폴더'], false); if (!f) throw new Error('폴더 이름이 없습니다'); if (!l.folders[s].includes(f)) { const up = f.split('/').slice(0, -1).join('/'); await api.createFolder(w, s, tail(f), up); } }
  else if (one === '문서 만들기') { const [s, f] = dir(j['폴더']); await api.create(w, s, String(j['이름']).replace(/\.(txt|md)$/i, ''), f, String(j['내용'] || '')); }
  else if (one === '회차 만들기') { const [s, f] = dir(j['폴더'] || '원고'); if (s !== '원고') throw new Error('회차는 원고에만 만들 수 있습니다'); await api.makeRanges(w, f, { from: +j['부터'], upto: +j['까지'], unit: +j['단위'] || 10, files: true }); }
  else if (one === '이름 바꾸기') { const n = String(j['이름']).replace(/\.(txt|md)$/i, ''), d = doc(j['대상']); if (d) moved(j['대상'], (await api.rename(d, n)).slice(w.length + 1)); else { const [s, f] = dir(j['대상']); if (!f) throw new Error('이 폴더의 이름은 바꿀 수 없습니다'); moved(j['대상'], `${s}/${await api.renameFolder(w, s, f, n)}`); } }
  else if (one === '옮기기') { const [s, f] = dir(j['폴더']), d = doc(j['대상']), from = split(now(j['대상'])); if (from[0] !== s) throw new Error('같은 분류 안에서만 옮길 수 있습니다'); if (d) moved(j['대상'], (await api.moveDoc(d, f)).slice(w.length + 1)); else { dir(j['대상']); if (!from[1]) throw new Error('이 폴더는 옮길 수 없습니다'); moved(j['대상'], `${s}/${await api.moveFolder(w, s, from[1], f)}`); } }
  else if (one === '순서') { const [s, f] = dir(j['폴더']); await api.setOrder(w, s, f, j['목록'].map(String)); }
  else if (one === '휴지통') { const d = need(j['대상']); for (const e of [L, R]) await e.closeTab(d); await api.trash(d); }
  else if (one === '폴더 풀기') { const [s, f] = dir(j['대상']); if (!f) throw new Error('이 폴더는 풀 수 없습니다'); await api.removeFolder(w, s, f); }
  else if (one === '작품 정보') { const i = (await api.home()).find(h => h.work === w); await api.setInfo(w, String(j['제목'] || i.title), String(j['설명'] ?? i.desc)); home = await api.home(); drawWorks(); }
  else if (one === '열기') await pane().open(need(j['대상']));
  else if (one === '화면') { const p = {}; if (THEME[j['바탕']]) p.theme = THEME[j['바탕']]; for (const [k, [c, a, z]] of Object.entries(NUM)) if (Number.isFinite(+j[k]) && j[k] !== undefined) p[c] = Math.min(z, Math.max(a, +j[k])); if (!Object.keys(p).length) throw new Error('바꿀 화면 설정이 없습니다'); setc(p); }
}
function jobCard(s, m, i, live) {
  const k = el('div', { className: 'blk job' }), done = m.jobs?.[i]; let l = null; if (!live) try { l = readJobs(s); } catch {}
  if (!l) { k.append(el('p', { textContent: live ? '할 일을 적는 중' : '작업 내용을 읽지 못했습니다. 클로드에게 다시 적어 달라고 해 주세요' })); return k; }
  k.append(el('ul', {}, ...l.map(([j, t], n) => el('li', { className: (j['일'] === '휴지통' ? 'del ' : '') + (done && n < done.n ? 'ok' : ''), textContent: t }))));
  if (done) k.append(el('p', { textContent: done.err ? `${done.n}개를 하고 멈췄습니다. ${done.err}` : '모두 했습니다' }));
  if (!done || done.err) k.append(el('div', { className: 'row' }, el('button', { type: 'button', className: 'primary', textContent: done ? '이어서 실행' : `실행 (${l.length}개)`, onclick: guard(async e => {
    if (C.busy) throw new Error('답변이 끝난 뒤 눌러 주세요'); const w = C.loaded; if (w !== work) return; e.target.disabled = true; const map = done?.map || []; let n = done?.n || 0, err = ''; for (const x of [L, R]) if (x.rel && x.dirty) api.push(x.rel, x.ta.value);
    try { for (; n < l.length; n++) await runJob(l[n][0], w, map); } catch (x) { err = x.message; }
    (m.jobs ||= {})[i] = { n, err, map }; C.told = `${n}/${l.length}개 완료${err ? `, 멈춘 작업: ${l[n][1]} (${err})` : ''}`; keep(); if (w === work) await refresh(); draw(); if (!err) toast(`${n}개를 했습니다`);
  }) }))); return k;
}
function body(t, live, msg) {
  const out = [], tags = [...t.matchAll(/^```([^\n]*)\n?/gm)].map(x => x[1].trim()); t.split(/^```[^\n]*\n?/m).forEach((s, i, all) => {
    if (i % 2 && tags[i - 1] === '작업' && msg) return out.push(jobCard(s, msg, i, live && i === all.length - 1));
    if (i % 2) { s = s.replace(/\n$/, ''); const k = el('div', { className: 'blk' }, el('pre', { textContent: s })); if (!live || i < all.length - 1) k.append(acts(s)); out.push(k); return; }
    let para = []; const flush = () => { const x = para.join('\n').trim(); if (x) out.push(inline(el('p'), x)); para = []; };
    for (const l of s.split('\n')) {
      let m; if ((m = l.match(/^#{1,6}\s+(.*)/))) { flush(); out.push(inline(el('h4'), m[1])); }
      else if ((m = l.match(/^\s*(?:[-*]|(\d+)[.)])\s+(.*)/))) { flush(); out.push(inline(el('div', { className: 'li' }), (m[1] ? m[1] + '. ' : '· ') + m[2])); }
      else if (!l.trim()) flush(); else para.push(l);
    } flush();
  }); return out;
}
function draw() {
  const end = clog.scrollHeight - clog.scrollTop - clog.clientHeight < 60, k = [];
  if (C.ready === null && !C.log.length) k.push(el('div', { className: 'hello' }, el('p', { textContent: '클로드 연결을 확인하고 있습니다' })));
  else if (C.known && !C.found) k.push(el('div', { className: 'hello' }, el('p', { textContent: '이 PC에서 Claude Code를 찾지 못했습니다. PowerShell을 열어 아래 명령을 붙여넣으면 설치됩니다. 클로드 구독 계정으로 쓰므로 API 키는 필요 없습니다.' }), el('code', { textContent: 'irm https://claude.ai/install.ps1 | iex' }), el('button', { className: 'primary', textContent: '설치 명령 복사', onclick: guard(async () => { await api.copy('irm https://claude.ai/install.ps1 | iex'); toast('복사했습니다'); }) }), el('button', { textContent: '설치를 마쳤어요, 다시 확인', onclick: check })));
  else if (C.known && !C.ready) k.push(el('div', { className: 'hello' }, el('p', { textContent: 'Claude Code를 찾았습니다. 클로드 계정으로 로그인하면 바로 쓸 수 있습니다.' }), el('button', { className: 'primary', textContent: '클로드 로그인', onclick: login }), el('button', { textContent: '다시 확인', onclick: check })));
  else if (!C.log.length) k.push(el('div', { className: 'hello' }, el('p', { textContent: '열린 문서와 작품 폴더를 클로드가 직접 읽고 답합니다.' }), ...QUICK.map(q => el('button', { textContent: q, onclick: () => ask_(q) }))));
  const show = C.known && !C.ready ? [] : C.log;
  for (const m of show) {
    if (m.me !== undefined) { const d = el('div', { className: 'me' }, m.me); if (m.ctx) d.append(el('small', { textContent: m.ctx })); k.push(d); continue; }
    const live = C.busy === m, d = el('div', { className: 'ai' }, ...body(m.ai, live, m)); if (live) d.append(el('p', { className: 'now', textContent: m.now || '생각하는 중' }));
    if (!live && m.files?.length) d.append(el('div', { className: 'files' }, ...m.files.map(r => el('button', { textContent: r.split('/')[1] + ' / ' + nameOf(r), onclick: guard(() => pane().open(r)) }))));
    if (m.err) d.append(el('p', { className: 'err', textContent: m.err })); if (m.auth) d.append(el('button', { className: 'primary', textContent: '클로드 로그인', onclick: login }));
    if (!live && m.ai && !m.ai.includes('```')) d.append(acts(m.ai)); if (!live && m.model) d.append(el('small', { className: 'by', textContent: modelName(m.model) })); k.push(d);
  }
  if (C.bad && C.ready) k.push(el('div', { className: 'blk job' }, el('p', { textContent: `이름에 물결표가 든 폴더와 문서 ${C.bad}개를 클로드가 읽지 못합니다. 1~10화를 1-10화처럼 바꾸면 읽을 수 있습니다. 순서와 이전 버전은 그대로 따라갑니다.` }), el('div', { className: 'row' }, el('button', { type: 'button', id: 'fixBtn', className: 'primary', textContent: '이름 한꺼번에 바꾸기', onclick: guard(async e => { if (C.busy) throw new Error('답변이 끝난 뒤 눌러 주세요'); e.target.disabled = true; for (const x of [L, R]) if (x.rel && x.dirty) api.push(x.rel, x.ta.value); const r = await api.fixNames(); C.bad = await api.badNames(); C.told = '이름에 물결표가 든 폴더와 문서를 모두 붙임표로 바꿨다(예: 1~10화는 1-10화). 이제 읽을 수 있다. 경로는 _목차.md를 다시 보고 확인할 것'; await refresh(); draw(); toast(r.left.length ? `${r.done}개를 바꿨습니다. 못 바꾼 것: ${r.left.join(', ')}` : `${r.done}개를 바꿨습니다. 클로드에게 다시 부탁해 보세요`, r.left.length ? 12000 : 5000); }) }))));
  clog.replaceChildren(...k); if (end || C.jump) clog.scrollTop = clog.scrollHeight; C.jump = false;
  $('#csend').textContent = C.busy ? '멈추기' : '보내기'; $('#csend').disabled = !C.busy && !C.ready;
}
let drawT; const soon = () => { drawT ||= setTimeout(() => { drawT = null; draw(); }, 60); };
const ask_ = guard(async (q, perm = $('#cperm').value) => {
  q = q.trim(); if (!q || C.busy || !C.ready || !work) return; await loadChat();
  const e = target(), s = selOf(e).trim(); if (e.rel && e.dirty) api.push(e.rel, e.ta.value);
  const info = [`작품 폴더: ${work}`, '앱 조작(이름 바꾸기, 옮기기, 폴더와 문서 만들기, 순서, 휴지통, 열기, 화면): 작업 블록으로 가능', e.rel && `지금 연 문서: ${e.rel}`, R.rel && e !== R && `나란히 연 문서: ${R.rel}`].filter(Boolean).join('\n') + (C.told ? `\n바로 앞에서 작가가 실행한 앱 작업: ${C.told}` : ''); C.told = '';
  C.log.push({ me: q, ctx: $('#cctx').textContent.replace('함께 보냄: ', '') }); const m = { ai: '', picked: $('#cmodel').value || undefined }; C.log.push(m); C.busy = m; C.jump = true; cin.value = ''; draw();
  try { await api.claudeAsk({ prompt: `[앱이 붙인 정보]\n${info}${s ? `\n\n[작가가 선택한 글]\n${s}` : ''}\n\n[작가의 부탁]\n${q}`, session: C.session, work, edit: perm, model: $('#cmodel').value }); }
  catch (x) { m.err = x.message; C.busy = null; draw(); }
});
api.on('claude', (t, d) => {
  const m = C.busy; if (!m) return;
  if (t === 'text') { m.ai += d; m.now = '쓰는 중'; }
  else if (t === 'turn') { if (m.ai && !m.ai.endsWith('\n\n')) m.ai += '\n\n'; m.now = '생각하는 중'; }
  else if (t === 'tool') { if (d.name === 'Edit' || d.name === 'Write') { const p = d.file.replace(/\\/g, '/'), i = p.lastIndexOf(`/${C.loaded}/`); if (i >= 0) { const r = p.slice(i + 1); if (!(m.files ||= []).includes(r)) m.files.push(r); } } m.now = `${d.file ? d.file.split(/[\\/]/).pop() + ' ' : ''}${PHASE[d.name] || '확인하는 중'}`; }
  else if (t === 'model') { m.model = d; if (!m.picked && cfg.baseModel !== d) { cfg.baseModel = d; api.cfg({ baseModel: d }); drawModels(); } }
  else if (t === 'retry') m.now = '연결이 불안정해 다시 시도하는 중';
  else if (t === 'fresh') m.now = '앞 대화를 이어 갈 수 없어 새로 시작하는 중';
  else if (t === 'end') { C.session = d.session || null; if (d.text) m.ai += d.text; if (d.stopped) m.err = '멈췄습니다'; if (d.error) m.err = /issue with the selected model/i.test(d.error) ? `${modelName(m.picked)}를 이 PC에서 쓸 수 없습니다. 위에서 다른 모델을 골라 주세요` : d.error; if (d.auth) m.auth = true; if (m.files) { const f = m.files; refresh().then(() => { const have = new Set(Object.values(docs).flat().map(x => x.rel)); m.files = f.filter(r => have.has(r)); keep(); soon(); }).catch(() => {}); } m.ai = m.ai.trim(); delete m.now; C.busy = null; keep(); if (C.loaded !== work) loadChat(); }
  soon();
});
$('#cform').onsubmit = e => { e.preventDefault(); if (C.busy) api.claudeStop(); else ask_(cin.value); };
cin.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!C.busy) ask_(cin.value); } };
$('#cnew').onclick = () => { if (C.busy) return toast('답변이 끝난 뒤 새로 시작할 수 있습니다'); C.log = []; C.session = null; keep(); draw(); cin.focus(); };
$('#cperm').onchange = e => { cfg.perm = e.target.value; api.cfg({ perm: cfg.perm }); };
$('#ctidy').onclick = guard(async () => {
  if (C.busy) return toast('답변이 끝난 뒤 다시 눌러 주세요'); if (!C.ready) return toast('먼저 클로드와 연결해 주세요'); const all = docs['원고'].filter(d => d.chars), e = target(), here = e.rel?.startsWith(work + '/원고/') && all.find(d => d.rel === e.rel), f = here?.folder, o = [];
  if (here) o.push(['doc', `지금 회차 (${nameOf(here.rel)})`]); const pk = inOrder().filter(r => all.some(d => d.rel === r)); if (pk.length > 1) o.push(['pick', `고른 회차 (${pk.length}개)`]); if (f) o.push(['folder', `${f} 폴더 (${all.filter(d => d.folder === f).length}개)`]); if (all.length) o.push(['all', `원고 전체 (${all.length}개)`]); if (!o.length) return toast('내용이 있는 원고가 없습니다');
  const r = await form({ title: '원고 읽고 자료 정리', text: '원고에 나온 내용을 설정, 등장인물, 플롯 문서로 만들거나 기존 문서에 덧붙입니다. 원고는 고치지 않습니다. 범위가 넓을수록 사용량을 많이 씁니다.', ok: '정리하기', fields: [{ key: 'w', label: '범위', options: o }, { key: 'c', label: '등장인물', check: true, value: true }, { key: 's', label: '설정 (장소, 세력, 능력, 물건)', check: true, value: true }, { key: 'p', label: '플롯 (회차 요약, 떡밥)', check: true, value: false }] });
  if (!r) return; const kinds = [r.c && '등장인물', r.s && '설정', r.p && '플롯'].filter(Boolean); if (!kinds.length) return toast('정리할 자료를 1개 이상 골라 주세요');
  const list = r.w === 'doc' ? [here.rel] : r.w === 'pick' ? pk : (r.w === 'folder' ? all.filter(d => d.folder === f) : all).map(d => d.rel);
  ask_(`아래 원고를 읽고 새로 나온 내용을 ${kinds.join(', ')} 폴더에 정리해 줘. 이미 문서가 있으면 덧붙여 줘.${r.p ? ' 플롯은 회차별 요약과 심은 떡밥, 거둔 떡밥으로 정리해 줘.' : ''}\n${r.w === 'all' && list.length > 40 ? `원고 폴더의 모든 회차 (${list.length}개)` : list.map(x => '- ' + x.split('/').slice(1).join('/')).join('\n')}`, 'notes');
});
$('#cmodel').onchange = e => { cfg.model = e.target.value; api.cfg({ model: cfg.model }); };
function chatWork() { if (cfg.cc) { ctx(); loadChat(); } }
