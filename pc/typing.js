// 집필 편의: 부호 자동 변환, 따옴표 짝, 장면 전환, 문단 옮기기
const TY = { ell: '……', quote: true, pair: true, out: true, dash: true, mid: true, round: true, tw: false }, ty = k => ({ ...TY, ...cfg?.ty })[k];
const QUOTE = { '"': '“”', "'": '‘’' }, PAIR = { '[': ']', '(': ')', '「': '」', '『': '』', '〈': '〉', '《': '》' }, SHUT = '”’])」』〉》', OPEN = '“‘[(「『〈《';
const isWord = c => !!c && /[^\s.,!?…~”’\])」』〉》]/.test(c);
// 원고 a~b를 s로 바꾸고 커서를 at에 둔다. 모두 되돌리기에 남는다
function edit(ed, s, a, b, at, how) { const y = ed.ta.scrollTop; ed.ta.setRangeText(s, a, b, 'end'); ed.ta.setSelectionRange(...[at].flat(), [at].flat()[1] ?? at); ed.ta.scrollTop = y; ed.changed(how); }
const Typing = {
  // 글자가 들어가기 전: Enter와 지우기, 그리고 선택해 둔 글을 기억한다
  before(ed, e) {
    const ta = ed.ta, a = ta.selectionStart, b = ta.selectionEnd, t = ta.value; ed.was = a < b && e.inputType === 'insertText' ? t.slice(a, b) : ''; if (e.isComposing) return;
    if (e.inputType === 'insertLineBreak') {
      let p = b; if (ty('out') && a === b && !OPEN.includes(t[a - 1] || ' ')) { while (t[p] && SHUT.includes(t[p])) p++; if (t[p] !== undefined && t[p] !== '\n') p = b; }
      if (p === b && !ed.shift) return; e.preventDefault(); if (p > b) undo.skip(ed.rel, p); const s = ed.shift ? '\n\n' : '\n', q = p > b ? p : a; edit(ed, s, q, p, q + s.length, { inputType: 'insertLineBreak' }); this.center(ed); ed.seen(q + s.length);
    } else if (e.inputType === 'deleteContentBackward' && a === b && a && t[a] && ((ty('pair') && PAIR[t[a - 1]] === t[a]) || (ty('quote') && ['“”', '‘’'].includes(t[a - 1] + t[a])))) { e.preventDefault(); edit(ed, '', a - 1, a + 1, a - 1, { inputType: 'deleteContentBackward' }); }
  },
  // 글자가 들어간 직후, 기록하기 전: 따옴표와 괄호의 짝. 바꿨으면 기록 방식을 돌려준다
  pair(ed, e) {
    const was = ed.was; ed.was = ''; if (e.isComposing || e.inputType !== 'insertText' || e.data?.length !== 1) return e; const ta = ed.ta, p = ta.selectionStart - 1, c = ta.value[p], t = ta.value, next = t[p + 1], prev = t[p - 1]; if (e.data !== c) return e;
    const put = (s, n, at) => { const y = ta.scrollTop; ta.setRangeText(s, p, p + n, 'end'); ta.setSelectionRange(at, at); ta.scrollTop = y; }, two = (ty('quote') && QUOTE[c]) || (ty('pair') && PAIR[c] && c + PAIR[c]) || '';
    if (was && two) { put(two[0] + was + two[1], 1, p + was.length + 2); return {}; }
    if (next && ((QUOTE[c] && ty('quote') && next === QUOTE[c][1]) || (c === next && SHUT.includes(c) && ty(QUOTE['"'][1] === c || QUOTE["'"][1] === c ? 'quote' : 'pair')))) { put('', 1, p + 1); undo.skip(ed.rel, p + 1); return e; }
    if (!two) return e;
    if (QUOTE[c]) {
      if (c === "'" && /[A-Za-z]/.test(prev || '')) { put('’', 1, p + 1); return e; } const line = t.slice(t.lastIndexOf('\n', p - 1) + 1, p), n = ch => line.split(ch).length;
      if (n(two[0]) > n(two[1])) { put(two[1], 1, p + 1); return e; } if (isWord(next)) { put(two[0], 1, p + 1); return e; }
    } else if (isWord(next)) return e;
    put(two, 1, p + 1); return e;
  },
  // 기록한 뒤: ...과 --. 바로 Ctrl+Z를 누르면 친 그대로 돌아간다
  after(ed, e) {
    if (!e.isComposing && e.inputType === 'insertText' && /^[.\-]$/.test(e.data || '')) {
      const ta = ed.ta, p = ta.selectionStart, t = ta.value, auto = (s, n) => edit(ed, s, p - n, p, p - n + s.length, { auto: true });
      if (ty('ell') && t.slice(p - 3, p) === '...' && t[p - 4] !== '.') auto(t[p - 4] === '…' ? (ty('ell') === '…' && t[p - 5] !== '…' ? '…' : '') : ty('ell'), 3);
      else if (ty('dash') && t.slice(p - 2, p) === '--' && !/[-\n]/.test(t[p - 3] || '\n')) auto('—', 2);
    }
    this.center(ed);
  },
  // 쓰는 줄을 화면 가운데에 둔다
  center(ed) { if (ty('tw')) ed.ta.scrollTop = ed.topOf(ed.ta.selectionStart) - ed.ta.clientHeight * .45; },
  // 단축키. 처리했으면 true
  key(ed, e) {
    ed.shift = e.shiftKey; const c = e.ctrlKey && !e.altKey;
    if (c && e.key === 'Enter') { this.end(ed); this.scene(ed); return true; }
    if (c && /^Page(Up|Down)$/.test(e.key)) { this.step(ed, e.key === 'PageUp' ? -1 : 1); return true; }
    if (e.altKey && !e.ctrlKey && /^Arrow(Up|Down)$/.test(e.key)) { this.end(ed); this.para(ed, e.key === 'ArrowUp' ? -1 : 1); return true; } return false;
  },
  end(ed) { if (ed.composing) { ed.ta.blur(); ed.composing = false; ed.ta.focus({ preventScroll: true }); } },
  insert(ed, s, mid = s.length) { if (!ed.rel) return; this.end(ed); const ta = ed.ta, a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b); ta.focus({ preventScroll: true }); if (sel && mid < s.length) edit(ed, s.slice(0, mid) + sel + s.slice(mid), a, b, a + s.length + sel.length); else edit(ed, s, a, b, a + mid); ed.seen(a + mid); },
  // 장면 전환: 그 문서에서 쓰던 모양을 따르고 앞뒤로 한 줄씩 띄운다
  scene(ed) {
    if (!ed.rel) return; const ta = ed.ta, t = ta.value, m = /^[ \t]*(\*[ \t]*\*[ \t]*\*)[ \t]*$/m.exec(t)?.[1] || '***'; let p = ta.selectionEnd; const nl = t.indexOf('\n', p); if (t[p - 1] !== '\n') p = nl < 0 ? t.length : nl;
    const pre = t.slice(0, p), post = t.slice(p), s = (pre ? '\n'.repeat(Math.max(0, 2 - /\n*$/.exec(pre)[0].length)) : '') + m + '\n\n', skip = Math.min(post ? /^\n*/.exec(post)[0].length : 0, 2); ta.focus({ preventScroll: true }); edit(ed, s, p, p + skip, p + s.length); ed.seen(p + s.length); this.center(ed);
  },
  para(ed, d) {
    const ta = ed.ta, l = ta.value.split('\n'), row = p => ta.value.slice(0, p).split('\n').length - 1; let s = row(ta.selectionStart), e = row(ta.selectionEnd); const a0 = ta.selectionStart, b0 = ta.selectionEnd, off = n => l.slice(0, n).reduce((x, y) => x + y.length + 1, 0), from = off(s); let j = d < 0 ? s - 1 : e + 1; while (l[j] !== undefined && !l[j].trim()) j += d; if (l[j] === undefined) return;
    const [x, y] = d < 0 ? [j, e + 1] : [s, j + 1], part = d < 0 ? [...l.slice(s, e + 1), ...l.slice(j + 1, s), l[j]] : [l[j], ...l.slice(e + 1, j), ...l.slice(s, e + 1)], at = off(x), to = d < 0 ? at : at + [l[j], ...l.slice(e + 1, j)].reduce((n, z) => n + z.length + 1, 0);
    edit(ed, part.join('\n'), at, at + l.slice(x, y).join('\n').length, [to + a0 - from, to + b0 - from]); ed.seen(to);
  },
  step: guard(async (ed, d) => { if (!ed.rel) return; const [w, s] = ed.rel.split('/'), l = (w === work ? docs : (await api.list(w)).docs)[s].map(x => x.rel), n = l[l.indexOf(ed.rel) + d]; if (!n) return toast(d < 0 ? '첫 문서입니다' : '마지막 문서입니다', 1400); await ed.open(n); ed.ta.focus({ preventScroll: true }); }),
  // 이미 쓴 글의 부호를 한꺼번에 맞춘다
  tidy(t) {
    let n = 0; const ell = ty('ell') || '……'; t = t.replace(/(?<![.…])(?:\.{3}|\.{6})(?!\.)/g, () => (n++, ell)).replace(/([^\s\-])--(?!-)/g, (_, a) => (n++, a + '—'));
    return [t.split('\n').map(l => { for (const [c, [a, b]] of Object.entries(QUOTE)) { const re = c === '"' ? /"/g : /(?<![A-Za-z])'|'(?![A-Za-z])/g, k = (l.match(re) || []).length; if (!k || k % 2) continue; let i = 0; l = l.replace(re, () => (n++, i++ % 2 ? b : a)); } return l; }).join('\n'), n];
  },
  tidyDoc(ed) { const [t, n] = this.tidy(ed.ta.value); if (!n) return toast('고칠 부호가 없습니다'); const p = Math.min(ed.ta.selectionStart, t.length); edit(ed, t, 0, ed.ta.value.length, p); toast(`부호 ${n}개를 맞췄습니다. Ctrl+Z로 한 번에 되돌릴 수 있습니다`, 4000); },
  menu(b, ed) {
    const cell = (s, mid, tip) => el('button', { textContent: s, title: tip || s, onmousedown: e => e.preventDefault(), onclick: () => { $('#pop').hidden = true; this.insert(ed, s, mid); } });
    pop(b, [el('div', { className: 'syms two' }, ...[['“”', '큰따옴표'], ['‘’', '작은따옴표'], ['「」', '홑낫표'], ['『』', '겹낫표'], ['〈〉', '홑화살괄호'], ['《》', '겹화살괄호'], ['[]', '대괄호'], ['()', '소괄호']].map(([s, n]) => { const k = cell(s, 1, n + '. 선택한 글이 있으면 감쌉니다'); k.replaceChildren(el('b', { textContent: s[0] + ' ' + s[1] }), el('small', { textContent: n })); return k; })), el('div', { className: 'syms' }, ...['……', '…', '—', '~', '·', '※', '★', '☆', '♥', '♡', '♪', '→', '×', '℃', '○', '●', '■', '▶'].map(s => cell(s))), el('hr'),
      item('장면 전환 넣기 (Ctrl+Enter)', () => this.scene(ed)), item('이 문서 부호 한꺼번에 맞추기', () => this.tidyDoc(ed)), item('집필 편의 설정', () => this.settings())]);
  },
  settings: guard(async () => {
    const f = (key, label) => ({ key, label, check: true, value: ty(key) }), r = await form({ title: '집필 편의', ok: '저장', text: 'Shift+Enter 한 줄 띄우기, Ctrl+Enter 장면 전환, Alt+↑↓ 문단 옮기기, Ctrl+PageUp/PageDown 앞뒤 회차', fields: [{ key: 'ell', label: '... 을 치면', value: ty('ell'), options: [['……', '…… 로 바꾸기'], ['…', '… 로 바꾸기'], ['', '그대로 두기']] }, f('quote', '" 를 치면 “ ” 로 짝 맞추기'), f('pair', '괄호 짝 맞추기'), f('out', '따옴표 끝에서 Enter를 누르면 밖으로 나가기'), f('dash', '-- 를 — 로 바꾸기'), f('mid', '말줄임표 점을 글자 가운데 높이로 보이기'), f('round', '따옴표를 둥근 모양으로 보이기'), f('tw', '쓰는 줄을 화면 가운데에 두기')] });
    if (r) setc({ ty: r });
  })
};
