const $ = s => document.querySelector(s);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const count = s => [...s.replace(/\n/g, '')].length;
const fmt = n => n.toLocaleString('ko-KR');
const FONTS = { batang: '"Gowun Batang",Batang,serif', gothic: 'Pretendard,"Malgun Gothic",sans-serif', malgun: '"Malgun Gothic",sans-serif' };
const BUILTIN = { batang: '고운바탕', gothic: '프리텐다드', malgun: '맑은 고딕' };
let cfg, root, work = null, tab = '문서', docs = {}, folders = {}, order = {}, home = [], active, saveErr = false;

const fontCss = f => (cfg?.ty?.mid === false ? '' : '"Jipilsil Dots",') + (cfg?.ty?.round === false ? '' : '"Jipilsil Quotes",') + (FONTS[f] || `${JSON.stringify(f)},"Malgun Gothic",sans-serif`);
const fontName = f => BUILTIN[f] || f;
const btn = (k, title, fn, text) => { const b = el('button', { type: 'button', title, onclick: fn }, icon(k)); if (text) b.append(text); else b.setAttribute('aria-label', title); return b; };

/* ---------- 알림, 입력창 ---------- */
let toastT;
function toast(m, ms = 3500) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); }
const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, 5000); } };
function ask({ title, text = '', value, ok = '확인' }) {
  const d = $('#ask'), i = d.querySelector('input'), no = d.querySelector('[value=no]');
  d.querySelector('h2').textContent = title; d.querySelector('p').textContent = text; d.querySelector('p').hidden = !text;
  i.hidden = value === undefined; i.value = value || ''; d.querySelector('[value=ok]').textContent = ok;
  return new Promise(res => {
    no.onclick = () => d.close('no'); d.returnValue = 'no';
    d.onclose = () => res(d.returnValue === 'ok' ? (value === undefined ? true : i.value.trim() || null) : null);
    d.showModal(); if (value !== undefined) i.select();
  });
}
function pop(anchor, items) {
  const p = $('#pop'); if (!p.hidden && p.from === anchor) { p.hidden = true; return; }
  p.from = anchor; p.style.width = p.style.maxWidth = ''; p.replaceChildren(...items); p.hidden = false;
  const r = anchor.getBoundingClientRect(); const h = p.offsetHeight, max = innerHeight - h - 8; p.style.top = (r.bottom + 4 <= max ? r.bottom + 4 : r.top - 4 - h >= 8 ? r.top - 4 - h : Math.max(8, max)) + 'px'; // 아래가 모자라면 위로 연다
  p.style.left = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8)) + 'px';
}
const item = (label, fn) => el('button', { textContent: label, onclick: () => { $('#pop').hidden = true; fn(); } });
addEventListener('mousedown', e => { const p = $('#pop'); if (!p.hidden && !p.contains(e.target) && !p.from?.contains(e.target)) p.hidden = true; });

/* 짧은 움직임. 설정에서 끄거나 윈도우에서 애니메이션을 끈 경우에는 바로 끝난다 */
const still = () => cfg?.motion === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const anim = (n, frames, ms = 170) => { if (!n || still()) return Promise.resolve(); if (frames.some(f => 'height' in f || 'width' in f)) n.style.overflow = 'hidden'; return n.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.catch(() => {}).then(() => { n.style.overflow = ''; }); };

// 탭과 작품 카드를 끌어서 자리를 바꾼다. 끄는 동안 바로 자리를 비켜 주고, Esc를 누르면 되돌린다
function sortable(box, sel, done) {
  const all = () => [...box.querySelectorAll(sel)];
  box.onpointerdown = e => {
    const n = e.button ? null : e.target.closest(sel); if (!n || e.pointerType === 'touch' || e.target.closest('.c2') || all().length < 2) return; const x0 = e.clientX, y0 = e.clientY, from = all(), r0 = n.getBoundingClientRect(); let g = null, wait = 0, x = x0, y = y0, raf;
    const place = () => {
      const t = document.elementFromPoint(x, y)?.closest(sel); if (Date.now() < wait || !t || t === n || !box.contains(t)) return; const l = all(), was = l.map(k => k.getBoundingClientRect()); l.indexOf(t) > l.indexOf(n) ? t.after(n) : t.before(n); wait = Date.now() + 170;
      if (!still()) l.forEach((k, i) => { const b = k.getBoundingClientRect(), dx = was[i].left - b.left, dy = was[i].top - b.top; if (dx || dy) k.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.2,.7,.3,1)' }); });
    };
    // 가장자리로 끌고 가면 따라 넘어간다
    const step = () => { const b = box.getBoundingClientRect(), h = $('#home'), v = h.getBoundingClientRect(); if (box.scrollWidth > box.clientWidth) box.scrollLeft += x < b.left + 30 ? -8 : x > b.right - 30 ? 8 : 0; if (h.contains(box)) h.scrollTop += y < v.top + 40 ? -10 : y > v.bottom - 40 ? 10 : 0; place(); raf = requestAnimationFrame(step); };
    const move = v => {
      x = v.clientX; y = v.clientY; if (!g) { if (Math.hypot(x - x0, y - y0) < 6) return; $('#pop').hidden = true; g = n.cloneNode(true); g.classList.add('ghost'); g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' }); document.body.append(g); n.classList.add('moving'); document.body.classList.add('dragging'); raf = requestAnimationFrame(step); }
      g.style.transform = `translate(${x - x0}px,${y - y0}px)`;
    };
    const end = ok => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); removeEventListener('blur', off); removeEventListener('keydown', key, true); if (!g) return; cancelAnimationFrame(raf); g.remove(); n.classList.remove('moving'); document.body.classList.remove('dragging');
      const mute = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', mute, { capture: true, once: true }); setTimeout(() => removeEventListener('click', mute, true)); // 끌고 놓은 것을 누른 것으로 보지 않는다
      const to = all(); if (!ok) { if (n.isConnected) box.prepend(...from); } else if (n.isConnected && to.some((k, i) => k !== from[i])) done(to.map(k => k.dataset.w));
    };
    const up = () => end(true), off = () => end(false), key = k => { if (k.key === 'Escape' && g) { k.preventDefault(); k.stopPropagation(); end(false); } };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', off); addEventListener('blur', off); addEventListener('keydown', key, true);
  };
  box.ondragstart = e => { if (e.target.closest?.(sel)) e.preventDefault(); };
}
const nudge = (l, x, d) => { const a = [...l], i = a.indexOf(x), j = i + d; if (i < 0 || j < 0 || j >= a.length) return null; [a[i], a[j]] = [a[j], a[i]]; return a; };
const nudgeItems = (l, x, go, names) => [-1, 1].map((d, i) => [nudge(l, x, d), names[i]]).filter(([a]) => a).map(([a, n]) => item(n, () => go(a)));

/* 여러 칸을 한 번에 묻는 창 */
function form({ title, text = '', ok, fields }) {
  const d = $('#form'), box = d.querySelector('.fs'), get = {}; d.querySelector('h2').textContent = title; d.querySelector('p').textContent = text; d.querySelector('p').hidden = !text; d.querySelector('.ok').textContent = ok;
  box.replaceChildren(...fields.map(f => {
    let i; if (f.options) { i = el('select'); i.append(...f.options.map(([v, n]) => el('option', { value: v, textContent: n }))); i.value = f.value ?? f.options[0][0]; get[f.key] = () => i.value; }
    else if (f.check) { i = el('input', { type: 'checkbox', checked: f.value }); get[f.key] = () => i.checked; return el('label', { className: 'ck' }, i, f.label); }
    else if (f.area) { i = el('textarea', { value: f.value, rows: 14, spellcheck: false }); get[f.key] = () => i.value; }
    else { i = el('input', { type: 'number', min: 1, max: f.max, value: f.value }); get[f.key] = () => +i.value; }
    return el('label', {}, f.label, i);
  }));
  return new Promise(res => { d.returnValue = ''; d.querySelector('.no').onclick = () => d.close(''); d.onclose = () => res(d.returnValue === 'ok' ? Object.fromEntries(Object.entries(get).map(([k, g]) => [k, g()])) : null); d.showModal(); });
}

/* ---------- 편집기 ---------- */
const undo = new Undo();
// 오늘 쓴 글자: 원고에서 직접 쓰고 지운 것만 더한다. 붙여넣기와 밖에서 고친 것은 빼고, 창 2개에 같은 문서가 있어도 1번만 센다
const len = new Map(), day = () => new Date().toLocaleDateString('sv');
function wrote(ed, e) { const n = count(ed.ta.value), was = len.get(ed.rel); len.set(ed.rel, n); if (was === undefined || !e?.inputType && !e?.auto && !e?.undo || /Paste|Drop|Cut/.test(e.inputType || '') || ed.rel.split('/')[1] !== '원고') return; const d = day(); if (cfg.today?.d !== d) cfg.today = { d, n: 0 }; cfg.today.n += n - was; }
class Editor {
  constructor(host, side) {
    this.host = host; this.side = side; this.rel = null; this.tabs = []; this.ver = 0; this.dirty = false;
    this.ta = el('textarea', { spellcheck: false, placeholder: '여기에 씁니다', disabled: true }); this.ta.setAttribute('aria-label', '본문');
    this.title = el('input', { type: 'text', spellcheck: false, disabled: true }); this.title.setAttribute('aria-label', '문서 이름');
    this.title.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.ta.focus(); } if (e.key === 'Escape') { this.title.value = nameOf(this.rel); this.ta.focus(); } };
    this.title.onblur = () => this.rename(); this.title.onfocus = () => this.activate();
    this.dot = el('i', { className: 'dot' }); this.head = el('div', { className: 'ph' }, this.dot, this.title, this.num = el('span', { className: 'n' }));
    const sw = btn('swap', '양쪽 자리 바꾸기 (Ctrl+Shift+\\)', () => swap()); sw.classList.add('sw2'); this.gap = el('span', { className: 'hg', title: '누르면 양쪽 자리를 바꿉니다', onclick: () => swap() }); this.title.after(this.gap); this.head.append(sw);
    if (side === 'right') this.head.append(btn('close', '나란히 보기 닫기', () => split(false)));
    const keep = b => { b.onmousedown = e => e.preventDefault(); return b; }, cmd = c => () => this.history(c);
    this.fn = el('button', { className: 'fn', title: '글꼴 고르기', onclick: () => fontMenu(this.fn) }, el('span')); this.sz = el('span', { className: 'sz' });
    const size = d => () => setc({ fontSize: Math.max(12, Math.min(32, cfg.fontSize + d)) }), sep = () => el('i', { className: 'sep' });
    const ck = btn('check', '오타, 맞춤법, 내 문체 규칙 점검 (F7)', () => openCheck(this), '교정 점검'); ck.className = 'ck';
    const more = btn('more', '더 보기', () => docMenu(more, this));
    this.bar = el('div', { className: 'tb' }, keep(btn('undo', '되돌리기 (Ctrl+Z)', cmd('undo'))), keep(btn('redo', '다시 하기 (Ctrl+Y)', cmd('redo'))), sep(), this.fn,
      keep(el('button', { textContent: '−', title: '글자 작게', onclick: size(-1) })), this.sz, keep(el('button', { textContent: '+', title: '글자 크게', onclick: size(1) })), sep(), ck, sep(),
      btn('find', '찾기, 바꾸기 (Ctrl+F)', () => this.find()), btn('sym', '부호 넣기, 집필 편의', () => { this.activate(); Typing.menu(this.bar.querySelector('.sy'), this); }), btn('hist', '이전 버전', () => history_(this)), Object.assign(btn('copy', '본문 전체 복사', guard(async () => { await api.copy(this.ta.value); toast('본문을 복사했습니다', 1800); })), { className: 'cp' }), btn('out', '한글, txt로 내보내기', () => exportDoc(this)), more);
    this.bar.querySelector('[aria-label^="부호 넣기"]').classList.add('sy');
    this.strip = el('div', { className: 'strip', hidden: true }); this.strip.setAttribute('role', 'tablist'); this.wrap = el('div', { className: 'wrap' }, this.ta); this.idle = el('div', { className: 'idle' }); host.append(this.strip, this.head, this.bar, this.wrap); this.wrap.append(this.idle);
    this.idle.append(el('p', { textContent: side === 'left' ? '왼쪽 목록에서 문서를 고르세요' : '왼쪽 목록에서 문서를 누르면 여기에 열립니다' }), el('button', { textContent: '다른 작품 문서 열기', onclick: e => otherWork(e.currentTarget, this) }));
    this.ta.oninput = e => { this.changed(Typing.pair(this, e)); Typing.after(this, e); }; let hit = 0;
    this.ta.onkeydown = e => { if (Typing.key(this, e)) { e.preventDefault(); e.stopPropagation(); return; } if (!(e.ctrlKey || e.metaKey) || e.altKey || (e.code !== 'KeyZ' && e.code !== 'KeyY')) return; e.preventDefault(); e.stopPropagation(); hit = Date.now(); this.history(e.code === 'KeyY' || e.shiftKey ? 'redo' : 'undo'); };
    this.ta.addEventListener('beforeinput', e => { if (!/^history/.test(e.inputType)) return Typing.before(this, e); e.preventDefault(); if (Date.now() - hit > 80) this.history(e.inputType === 'historyRedo' ? 'redo' : 'undo'); }); this.ta.onfocus = () => this.activate(); host.addEventListener('mousedown', () => this.activate());
    this.ta.onscroll = () => { if (this.layer) this.layer.scrollTop = this.ta.scrollTop; this.putHit?.(); };
    this.ta.addEventListener('compositionstart', () => this.composing = true);
    this.ta.addEventListener('compositionend', () => { this.composing = false; if (this.later) { const l = this.later; this.later = null; this.outside(...l); } });
    this.fill();
  }
  activate() { if (active === this) return; active = this; act(); drawCurrent(); status(); if (typeof ctx === 'function') ctx(); }
  changed(e) { this.unhit(); if (!this.rel) return; e?.auto ? undo.auto(this.rel, this.ta.value, this.ta.selectionEnd) : undo.type(this.rel, this.ta.value, this.ta.selectionEnd, e?.inputType, e?.data); wrote(this, e); api.push(this.rel, this.ta.value); this.dirty = true; this.mirror(); recheck(this); status(); }
  // 같은 문서를 양쪽에 띄웠으면 고친 내용을 반대쪽에도 바로 보여 준다. 반대쪽 커서와 보던 자리는 지킨다
  twin() { const o = this === L ? R : L; return this.rel && o.rel === this.rel ? o : null; }
  mirror() {
    const o = this.twin(); if (!o) return; const a = o.ta.value, b = this.ta.value; if (a === b) return;
    let i = 0; const m = Math.min(a.length, b.length); while (i < m && a[i] === b[i]) i++; let k = 0; while (k < m - i && a[a.length - 1 - k] === b[b.length - 1 - k]) k++;
    const fix = p => p <= i ? p : p >= a.length - k ? p + b.length - a.length : Math.min(p, b.length - k), s = fix(o.ta.selectionStart), e = fix(o.ta.selectionEnd), y = o.ta.scrollTop;
    o.set(b); o.ta.setSelectionRange(s, e); o.ta.scrollTop = y; o.dirty = this.dirty;
  }
  // 되돌리기, 다시 하기. 기록은 문서마다 따로 있고 양쪽에 띄운 같은 문서는 함께 쓴다
  history(c) {
    const ta = this.ta; if (!this.rel) return; if (this.composing) { ta.blur(); this.composing = false; } ta.focus({ preventScroll: true }); if (ta.value !== undo.m.get(this.rel)?.text) undo.see(this.rel, ta.value);
    const r = undo.go(this.rel, c === 'undo'); if (!r) return toast(c === 'undo' ? '더 되돌릴 것이 없습니다' : '다시 할 것이 없습니다', 1400); const y = ta.scrollTop; this.set(r.text); ta.setSelectionRange(r.caret, r.caret); ta.scrollTop = y; this.seen(r.caret); this.changed({ undo: !r.once });
  }
  // 그 자리가 화면 밖이면 보이게 옮긴다
  seen(a) { const ta = this.ta, y = ta.scrollTop, t = this.topOf(a); if (t < y + 8 || t > y + ta.clientHeight - 48) ta.scrollTop = t - ta.clientHeight / 3; }
  topOf(a) { const m = el('div', { className: 'mirror' }), c = getComputedStyle(this.ta), k = el('span', { textContent: ' ' }); for (const p of ['fontFamily', 'fontSize', 'lineHeight', 'wordBreak', 'overflowWrap', 'padding']) m.style[p] = c[p]; m.style.width = this.ta.clientWidth + 'px'; m.append(this.ta.value.slice(0, a), k); this.wrap.append(m); const t = k.offsetTop; m.remove(); return t; }
  async open(rel, at, len = 0, fresh) {
    if (!rel) return this.clear();
    if (this.rel !== rel) {
      this.remember(); const v = ++this.ver, text = await api.open(rel); if (v !== this.ver) return;
      const i = this.tabs.indexOf(this.rel); if (!this.tabs.includes(rel)) { if (fresh || i < 0) this.tabs.splice(i + 1, 0, rel); else this.tabs[i] = rel; }
      this.rel = rel; this.set(text); undo.see(rel, text); this.dirty = false; this.ta.disabled = this.title.disabled = false;
      const p = cfg.pos?.[rel]; this.ta.setSelectionRange(p?.[0] || 0, p?.[0] || 0); this.ta.scrollTop = p?.[1] || 0; checkMoved(this);
    }
    if (at !== undefined) this.jump(at, len); this.fill(); this.drawTabs(); drawCurrent(); remember(); status();
  }
  drawTabs(born) {
    this.strip.hidden = this.tabs.length < 2; if (this.strip.hidden) return;
    this.strip.replaceChildren(...this.tabs.map(r => tab_(nameOf(r), r.split('/').slice(0, -1).join('/'), r === this.rel, guard(() => this.open(r)), () => this.closeTab(r))));
    [...this.strip.children].forEach((t, i) => { t.dataset.w = this.tabs[i]; }); sortable(this.strip, '.tab', l => { this.tabs = l; this.drawTabs(); remember(); });
    this.strip.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  async closeTab(rel) {
    const i = this.tabs.indexOf(rel); if (i < 0) return; this.tabs.splice(i, 1);
    if (this.rel === rel) { const n = this.tabs[Math.min(i, this.tabs.length - 1)], keep = this.tabs; if (n) { this.remember(); this.rel = null; await this.open(n).catch(e => { this.tabs = this.tabs.filter(x => x !== n); this.clear(); toast(e.message); }); } else { this.tabs = keep; this.clear(); } }
    this.drawTabs(); remember();
  }
  jump(a, len) { this.show(a, a + len); this.ta.setSelectionRange(a, a + len); }
  set(t) { this.unhit(); this.ta.value = t; if (this.rel && !len.has(this.rel)) len.set(this.rel, count(t)); recheck(this); }
  clear() { this.remember(); this.ver++; this.rel = null; this.tabs = []; this.drawTabs(); this.set(''); this.ta.disabled = this.title.disabled = true; checkMoved(this); this.fill(); }
  remember() { if (this.rel && !(this === R && this.twin())) (cfg.pos ||= {})[this.rel] = [this.ta.selectionStart, Math.round(this.ta.scrollTop)]; }
  fill() { this.title.value = nameOf(this.rel); const w = this.rel?.split('/')[0]; this.title.title = this.rel || ''; this.title.placeholder = this.rel ? '' : '열린 문서 없음'; this.idle.hidden = !!this.rel; this.bar.querySelectorAll('button').forEach(b => b.disabled = !this.rel); this.other = w && w !== work ? w : ''; }
  // 앱 밖(클로드 등)에서 파일이 바뀌었을 때
  outside(text, base, quiet) {
    if (this.ta.value !== base) { api.push(this.rel, this.ta.value); if (this === R && this.twin()) return; toast('밖에서 고친 내용과 겹쳤습니다. 화면의 원고를 유지했고, 밖에서 고친 내용은 이전 버전에 있습니다', 8000); return; }
    const s = this.ta.selectionStart, y = this.ta.scrollTop; this.set(text); len.set(this.rel, count(text)); undo.put(this.rel, text); this.ta.setSelectionRange(s, s); this.ta.scrollTop = y; status();
    if (!quiet) toast('밖에서 고친 내용을 불러왔습니다. 고치기 전 원고는 이전 버전에 있습니다', 6000);
  }
  rename = guard(async () => {
    const old = this.rel, n = this.title.value.trim(); if (!old || n === nameOf(old)) return; if (!n) { this.title.value = nameOf(old); return; }
    try { await api.rename(old, n); } catch (e) { this.title.value = nameOf(old); throw e; } await refresh();
  });
  show(a, b) {
    const m = el('div', { className: 'mirror' }), c = getComputedStyle(this.ta);
    for (const k of ['fontFamily', 'fontSize', 'lineHeight', 'wordBreak', 'overflowWrap', 'padding']) m.style[k] = c[k];
    m.style.width = this.ta.clientWidth + 'px'; const mark = el('span', { textContent: this.ta.value.slice(a, b) || ' ' });
    m.append(this.ta.value.slice(0, a), mark); this.wrap.append(m); this.ta.scrollTop = mark.offsetTop - this.ta.clientHeight / 3; this.unhit();
    const o = this.wrap.getBoundingClientRect().top - m.getBoundingClientRect().top, rs = [...mark.getClientRects()].map(r => [r.left - this.wrap.getBoundingClientRect().left, r.top - this.wrap.getBoundingClientRect().top + o, r.width, r.height]); m.remove();
    this.hits = rs.map(([x, , w, h]) => { const e = el('div', { className: 'hit' }); Object.assign(e.style, { left: x + 'px', width: w + 'px', height: h + 'px' }); this.wrap.append(e); return e; });
    this.putHit = () => this.hits.forEach((e, i) => { e.style.top = rs[i][1] - this.ta.scrollTop + 'px'; }); this.putHit();
  }
  unhit() { this.hits?.forEach(h => h.remove()); this.hits = this.putHit = null; }
  find() {
    if (!this.rel) return; let bar = this.wrap.querySelector('.find'); if (bar) { bar.querySelector('input').select(); return; }
    const inp = el('input', { type: 'text', placeholder: '찾을 말', spellcheck: false }), rep = el('input', { type: 'text', placeholder: '바꿀 말', spellcheck: false, hidden: true }), info = el('small'); let at = this.ta.selectionStart - 1;
    const sel = this.ta.value.slice(this.ta.selectionStart, this.ta.selectionEnd); if (sel && !sel.includes('\n') && sel.length < 40) inp.value = sel;
    const all = () => { const q = inp.value, t = this.ta.value, h = []; if (q) for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) h.push(i); return h; };
    const go = d => { const h = all(), q = inp.value; if (!h.length) { info.textContent = q ? '없음' : ''; this.unhit(); return; } let k = d > 0 ? h.findIndex(i => i > at) : h.findLastIndex(i => i < at); if (k < 0) k = d > 0 ? 0 : h.length - 1; at = h[k]; info.textContent = `${k + 1}/${h.length}`; this.jump(at, q.length); };
    const back = f => { const y = this.ta.scrollTop; this.ta.focus({ preventScroll: true }); f(); this.ta.scrollTop = y; };
    const one = () => { const q = inp.value; if (!q) return; if (this.ta.value.slice(at, at + q.length) !== q || at < 0) return go(1); const p = at; back(() => { this.ta.setSelectionRange(p, p + q.length); document.execCommand(rep.value ? 'insertText' : 'delete', false, rep.value); }); at = p + rep.value.length - 1; go(1); };
    const every = () => { const n = all().length; if (!n) return go(1); const t = this.ta.value.split(inp.value).join(rep.value); back(() => { this.ta.select(); document.execCommand(t ? 'insertText' : 'delete', false, t); }); info.textContent = ''; toast(`${n}곳을 바꿨습니다. Ctrl+Z로 되돌릴 수 있습니다`); };
    const close = () => { this.unhit(); bar.remove(); this.ta.focus({ preventScroll: true }); };
    const b1 = el('button', { textContent: '바꾸기', onclick: () => { if (rep.hidden) { rep.hidden = b2.hidden = false; rep.focus(); } else one(); } }), b2 = el('button', { textContent: '모두 바꾸기', hidden: true, onclick: every });
    for (const i of [inp, rep]) i.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); i === rep ? one() : go(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    bar = el('div', { className: 'find' }, inp, info, el('button', { textContent: '이전', onclick: () => go(-1) }), el('button', { textContent: '다음', onclick: () => go(1) }), rep, b1, b2, el('button', { textContent: '닫기', onclick: close })); this.wrap.append(bar); inp.focus(); inp.select();
  }
}
const nameOf = rel => rel ? rel.split('/').pop().replace(/\.(txt|md)$/i, '') : '';
const L = new Editor($('#left'), 'left'), R = new Editor($('#right'), 'right'); active = L;
// 작품 탭과 문서 탭이 같이 쓰는 모양
function tab_(name, tip, on, go, close, menu) {
  const x = btn('close', '닫기', e => { e.stopPropagation(); shut(); }), b = el('button', { className: 'go', textContent: name, title: tip, onclick: go }), t = el('div', { className: 'tab' + (on ? ' on' : '') }, b, x); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', on);
  const shut = guard(async () => { await anim(t, [{ width: t.offsetWidth + 'px', opacity: 1 }, { width: 0, opacity: 0, paddingLeft: 0, paddingRight: 0 }], 130); await close(); });
  t.onmousedown = e => { if (e.button === 1) e.preventDefault(); }; t.onauxclick = e => { if (e.button === 1) shut(); }; if (menu) t.oncontextmenu = e => { e.preventDefault(); menu(b); }; return t;
}
const act = () => { $('#left').classList.toggle('act', active === L); $('#right').classList.toggle('act', active === R); };
const pane = () => active === R && cfg.split ? R : L;

/* ---------- 목록 ---------- */
const FORMS = {
  등장인물: [['등장인물 양식', '이름: \n나이: \n역할: \n외모: \n성격: \n말투: \n원하는 것: \n숨기는 것: \n주인공과의 관계: \n첫 등장 회차: \n\n메모:\n']],
  설정: [['장소 양식', '이름: \n위치: \n분위기: \n주인 또는 세력: \n여기서 일어난 일: \n\n메모:\n'], ['세력, 단체 양식', '이름: \n우두머리: \n목적: \n규모: \n다른 세력과의 관계: \n\n메모:\n'], ['능력, 물건 양식', '이름: \n효과: \n쓰는 조건: \n한계와 대가: \n가진 사람: \n\n메모:\n']],
  플롯: [['회차 구성 양식', '회차: \n시작 상황: \n주인공의 목표: \n사건: \n끝 장면: \n심을 떡밥: \n거둘 떡밥: \n\n메모:\n']] };
const secs = () => tab === '문서' ? ['원고'] : ['설정', '등장인물', '플롯'], up = f => f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
let query = '';
function drawSide() {
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  if (query) return drawSearch(); const a = $('#side'), out = [], y = a.scrollTop;
  const doc = d => {
    const b = el('button', { className: 'doc', title: d.name + '\nCtrl 또는 Shift를 누르고 누르면 여러 개를 고릅니다\n휠 버튼으로 누르면 새 탭에 열립니다', draggable: true, onclick: guard(async e => { if (e.ctrlKey || e.shiftKey) return pick(d.rel, e.shiftKey, b); picked.clear(); anchor = d.rel; drawPicks(); await pane().open(d.rel); active.ta.focus({ preventScroll: true }); }) }, el('span', { textContent: d.name }), el('small', { textContent: fmt(d.chars) }));
    b.onauxclick = guard(async e => { if (e.button === 1) { e.preventDefault(); await pane().open(d.rel, undefined, 0, true); } }); b.dataset.rel = d.rel; b.dataset.folder = d.folder; b.dataset.sec = s_(d.rel); b.ondragstart = e => { e.dataTransfer.setData('text/x-doc', d.rel); e.dataTransfer.effectAllowed = 'move'; b.classList.add('drag'); }; b.ondragend = () => b.classList.remove('drag'); between(b, s_(d.rel), d.folder, d.rel.split('/').pop());
    b.oncontextmenu = e => { e.preventDefault(); if (picked.size > 1 && picked.has(d.rel)) picksMenu(b); else docMenu(b, null, d.rel); }; return b;
  };
  for (const s of secs()) {
    const list = docs[s] || [], fs = folders[s] || [], gk = `${work}/${s}`, shut = s !== '원고' && !!cfg.fold?.[gk], nm = s === '설정' ? '설정 자료' : s, g = el('div', { className: 'grp' + (s === '원고' ? '' : ' big' + (shut ? '' : ' open')) }, s === '원고' ? el('span', { textContent: nm }) : el('button', { className: 'gt', ariaExpanded: String(!shut), onclick: () => { cfg.fold ||= {}; if (shut) delete cfg.fold[gk]; else cfg.fold[gk] = true; api.cfg({ fold: cfg.fold }); drawSide(); [...document.querySelectorAll('#side .gt')].find(b => b.dataset.s === s)?.focus({ preventScroll: true }); } }, el('i'), el('span', { textContent: nm }), el('small', { textContent: list.length || '' })), el('div', {}, ...(s === '원고' ? [el('button', { textContent: '새 회차', onclick: () => newDoc(s) })] : []), el('button', { textContent: '추가', onclick: e => addMenu(e.currentTarget, s, '') })));
    if (s !== '원고') g.firstChild.dataset.s = s; dropZone(g, s, ''); out.push(g); if (shut) continue;
    const kids = f => level(s, f).map(x => x.dir ? folder(x.rel) : doc(x.d));
    const folder = f => {
      const k = `${work}/${s}/${f}`, open = !cfg.fold?.[k], n = list.filter(d => d.folder === f || d.folder.startsWith(f + '/')).length;
      const m = el('button', { className: 'm', textContent: '⋯', title: '폴더 메뉴', onclick: () => folderMenu(m, s, f) }), h = el('div', { className: 'fold' + (open ? ' open' : '') }, el('button', { onclick: async () => {
        const id = `[data-fold="${CSS.escape(k)}"]`, box = () => document.querySelector(id + '>.kids'); (cfg.fold ||= {})[k] = open; if (!open) delete cfg.fold[k]; api.cfg({ fold: cfg.fold });
        if (open) { h.classList.remove('open'); const b = box(); await anim(b, [{ height: b.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }]); drawSide(); }
        else { drawSide(); const b = box(), i = document.querySelector(id + '>.fold i'); anim(i, [{ transform: 'rotate(-45deg)' }, { transform: 'translateY(-2px) rotate(45deg)' }]); anim(b, [{ height: 0, opacity: 0 }, { height: b.offsetHeight + 'px', opacity: 1 }]); }
        document.querySelector(id + '>.fold>button')?.focus({ preventScroll: true });
      } }, el('i'), el('span', { textContent: f.split('/').pop() }), el('small', { textContent: n || '' })), m);
      h.firstChild.setAttribute('aria-expanded', open); h.oncontextmenu = e => { e.preventDefault(); folderMenu(m, s, f); }; h.dataset.folder = f; h.dataset.sec = s; h.draggable = true; h.ondragstart = e => { e.dataTransfer.setData('text/x-fold', s + '/' + f); e.dataTransfer.effectAllowed = 'move'; h.classList.add('drag'); }; h.ondragend = () => h.classList.remove('drag'); dropZone(h, s, f); between(h, s, up(f), f.split('/').pop() + '/', true); const c = open ? kids(f) : []; const w = el('div', {}, h, ...(open ? [el('div', { className: 'kids' }, ...(c.length ? c : [el('p', { className: 'none', textContent: '비어 있음' })]))] : [])); w.dataset.fold = k; return w;
    };
    const all = kids(''); out.push(...(all.length ? all : [el('p', { className: 'none', textContent: s === '원고' ? '아직 회차가 없습니다' : '추가를 누르거나 파일을 여기로 끌어다 놓으세요' })]));
  }
  const fo = a.contains(document.activeElement) && document.activeElement.closest('.doc,.fold'), key = fo && [fo.dataset.rel, fo.dataset.sec, fo.dataset.folder].join('|');
  a.replaceChildren(...out); a.scrollTop = y; if (key && fo.isConnected === false) { const n = [...a.querySelectorAll('.doc,.fold')].find(x => [x.dataset.rel, x.dataset.sec, x.dataset.folder].join('|') === key); (n?.matches('.fold') ? n.firstChild : n)?.focus({ preventScroll: true }); } const live = new Set(Object.values(docs).flat().map(d => d.rel)); for (const r of picked) if (!live.has(r)) picked.delete(r); drawCurrent(); drawPicks();
}
function drawCurrent() { document.querySelectorAll('.doc').forEach(b => b.setAttribute('aria-current', b.dataset.rel === active.rel || b.dataset.rel === L.rel || (cfg?.split && b.dataset.rel === R.rel))); }
/* 여러 문서 고르기, 복사, 붙여넣기 */
const picked = new Set(), s_ = r => r.split('/')[1]; let anchor = null, clip = null;
const shown = () => [...document.querySelectorAll('#side .doc')].map(b => b.dataset.rel), inOrder = () => Object.values(docs).flat().map(d => d.rel).filter(r => picked.has(r));
function pick(rel, range, b) {
  if (!picked.size && anchor && anchor !== rel && !range && shown().includes(anchor)) picked.add(anchor);
  if (range) { const l = shown(), a = Math.max(0, l.indexOf(anchor || active.rel)), z = l.indexOf(rel); picked.clear(); for (const r of l.slice(Math.min(a, z), Math.max(a, z) + 1)) picked.add(r); }
  else { picked.has(rel) ? picked.delete(rel) : picked.add(rel); anchor = rel; }
  drawPicks(); b?.focus({ preventScroll: true });
}
function drawPicks() {
  document.querySelectorAll('.doc[data-rel]').forEach(b => b.classList.toggle('pk', picked.has(b.dataset.rel))); const p = $('#picks'), n = picked.size; p.hidden = !n && !clip; if (p.hidden) return;
  const b = (t, f) => el('button', { textContent: t, onclick: guard(f) });
  p.replaceChildren(...(n ? [el('span', { textContent: `${n}개 고름` }), b('복사', () => take(false)), b('잘라내기', () => take(true)), b('내보내기', () => exportDoc(null)), b('휴지통', trashPicks), b('해제', () => { picked.clear(); drawPicks(); })]
    : [el('span', { textContent: `${clip.rels.length}개 ${clip.cut ? '잘라냄' : '복사함'}. 넣을 폴더의 ⋯에서 붙여넣기` }), b('취소', () => { clip = null; drawPicks(); })]));
}
function take(cut) { const rels = inOrder(); if (!rels.length) return; clip = { rels, cut }; picked.clear(); drawPicks(); toast(`문서 ${rels.length}개를 ${cut ? '잘라냈습니다' : '복사했습니다'}. 폴더의 ⋯ 메뉴나 Ctrl+V로 붙여넣으세요`); }
const paste = guard(async (s, f) => { if (!clip) return; const c = clip, r = await api.paste(c.rels, { work, sec: s, folder: f }, c.cut); if (c.cut) clip = null; await refresh(); picked.clear(); r.forEach(x => picked.add(x)); drawPicks(); toast(`문서 ${r.length}개를 붙여넣었습니다`); });
const trashPicks = guard(async () => { const l = inOrder(); if (!l.length || !await ask({ title: `문서 ${l.length}개를 휴지통으로 옮길까요?`, text: '작업 폴더의 _휴지통 안에 그대로 남아 있습니다.', ok: '옮기기' })) return; for (const r of l) { for (const e of [L, R]) await e.closeTab(r); await api.trash(r); } picked.clear(); await refresh(); });
const picksMenu = b => pop(b, [item(`${picked.size}개 복사`, () => take(false)), item(`${picked.size}개 잘라내기`, () => take(true)), item(`${picked.size}개 내보내기`, () => exportDoc(null)), el('hr'), item(`${picked.size}개 휴지통으로 옮기기`, trashPicks)]);
const pasteItem = (s, f) => clip ? [item(`여기에 붙여넣기 (${clip.rels.length}개)`, () => paste(s, f))] : [];
$('#side').addEventListener('keydown', e => {
  const b = e.target.closest('.doc'), c = e.ctrlKey && !e.altKey && !e.shiftKey; if (query) return;
  const fo = e.target.closest('.fold'); if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && (b || fo)) { e.preventDefault(); const n = b || fo, x = n.dataset.folder; return b ? step(n.dataset.sec, x, n.dataset.rel.split('/').pop(), e.key === 'ArrowUp' ? -1 : 1) : step(n.dataset.sec, up(x), x.split('/').pop() + '/', e.key === 'ArrowUp' ? -1 : 1); }
  if (e.key === 'Escape' && picked.size) { picked.clear(); drawPicks(); e.stopPropagation(); } else if (e.key === 'Delete' && b) { if (!picked.size) picked.add(b.dataset.rel); drawPicks(); trashPicks(); }
  else if (c && (e.code === 'KeyC' || e.code === 'KeyX') && b) { e.preventDefault(); if (!picked.size) picked.add(b.dataset.rel); take(e.code === 'KeyX'); }
  else if (c && e.code === 'KeyV' && b) { e.preventDefault(); paste(b.dataset.sec, b.dataset.folder); }
  else if (c && e.code === 'KeyA' && b) { e.preventDefault(); shown().filter(r => s_(r) === b.dataset.sec).forEach(r => picked.add(r)); drawPicks(); }
});
/* 순서 옮기기. 한 폴더 안의 문서와 폴더를 화면 순서대로 돌려준다 */
function level(s, f) {
  const l = [...(folders[s] || []).filter(x => up(x) === f).map(x => ({ name: x.split('/').pop() + '/', dir: true, rel: x })), ...(docs[s] || []).filter(d => d.folder === f).map(d => ({ name: d.rel.split('/').pop(), d }))], o = order[s + (f ? '/' + f : '')];
  return o ? l.sort((a, b) => o.indexOf(a.name) - o.indexOf(b.name)) : l;
}
const keepOrder = async (s, f, names) => { await api.setOrder(work, s, f, names); await refresh(); };
// 끌어온 것을 ref의 앞이나 뒤에 놓는다
const place = guard(async (e, s, f, ref, after) => {
  const rel = e.dataTransfer.getData('text/x-doc'), fold = e.dataTransfer.getData('text/x-fold'), moved = []; if ((rel ? rel.split('/')[1] : fold.split('/')[0]) !== s) throw new Error('같은 분류 안에서만 옮길 수 있습니다');
  if (fold) { const x = fold.slice(s.length + 1); if (f === x || f.startsWith(x + '/')) throw new Error('폴더를 자기 안으로 옮길 수 없습니다'); moved.push((up(x) === f ? x : await api.moveFolder(work, s, x, f)).split('/').pop() + '/'); }
  else for (const r of picked.has(rel) ? inOrder().filter(r => s_(r) === s) : [rel]) moved.push((r.split('/').slice(2, -1).join('/') === f ? r : await api.moveDoc(r, f)).split('/').pop());
  picked.clear(); await refresh(); const all = level(s, f).map(x => x.name); let i = all.indexOf(ref) + (after ? 1 : 0); while (i < all.length && moved.includes(all[i])) i++; const next = all[i], l = all.filter(n => !moved.includes(n)); l.splice(next === undefined ? l.length : l.indexOf(next), 0, ...moved); await keepOrder(s, f, l);
});
// 줄의 위쪽 끝이나 아래쪽 끝에 놓으면 그 사이로 들어간다. 폴더는 가운데에 놓으면 안으로 들어간다
function between(n, s, f, name, isDir) {
  const over = n.ondragover, drop = n.ondrop, leave = n.ondragleave, clear = () => n.classList.remove('to-a', 'to-b');
  const side = e => { const r = n.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; return isDir ? y < .3 ? 'a' : y > .7 && !n.classList.contains('open') ? 'b' : '' : y < .5 ? 'a' : 'b'; }, ours = e => e.dataTransfer.types.includes('text/x-doc') || e.dataTransfer.types.includes('text/x-fold');
  n.ondragover = e => { clear(); const k = ours(e) && side(e); if (!k) return over?.(e); e.preventDefault(); e.stopPropagation(); n.classList.remove('drop'); n.classList.add('to-' + k); };
  n.ondragleave = e => { clear(); leave?.(e); };
  n.ondrop = e => { const k = ours(e) && side(e); clear(); if (!k) return drop?.(e); e.preventDefault(); e.stopPropagation(); n.classList.remove('drop'); place(e, s, f, name, k === 'b'); };
}
const step = guard(async (s, f, name, d) => {
  const l = level(s, f).map(x => x.name), i = l.indexOf(name), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; await keepOrder(s, f, l);
  const n = [...document.querySelectorAll('#side [data-sec]')].find(x => x.dataset.sec === s && (name.endsWith('/') ? x.dataset.folder === (f ? f + '/' : '') + name.slice(0, -1) && x.classList.contains('fold') : x.dataset.rel === [work, s, f, name].filter(Boolean).join('/'))); (n?.classList.contains('fold') ? n.firstChild : n)?.focus();
});
const stepItems = (s, f, name) => { const l = level(s, f), i = l.findIndex(x => x.name === name); return [...(i > 0 ? [item('위로 옮기기 (Alt+↑)', () => step(s, f, name, -1))] : []), ...(i >= 0 && i < l.length - 1 ? [item('아래로 옮기기 (Alt+↓)', () => step(s, f, name, 1))] : [])]; };
const resetItem = (s, f) => order[s + (f ? '/' + f : '')] ? [item('이름과 번호순으로 되돌리기', guard(() => keepOrder(s, f, null)))] : [];
function dropZone(n, s, f) {
  n.ondragover = e => { const t = e.dataTransfer.types; if (t.includes('text/x-doc') || t.includes('text/x-fold') || t.includes('Files')) { e.preventDefault(); n.classList.add('drop'); } }; n.ondragleave = () => n.classList.remove('drop');
  n.ondrop = guard(async e => {
    e.preventDefault(); e.stopPropagation(); n.classList.remove('drop'); const rel = e.dataTransfer.getData('text/x-doc'), fold = e.dataTransfer.getData('text/x-fold');
    if (fold) { if (fold.split('/')[0] !== s) throw new Error('같은 분류 안에서만 옮길 수 있습니다'); const x = fold.slice(s.length + 1); if (x !== f) { await api.moveFolder(work, s, x, f); await refresh(); } return; }
    if (rel) { if (rel.split('/')[1] !== s) throw new Error('같은 분류 안에서만 옮길 수 있습니다'); for (const r of picked.has(rel) ? inOrder().filter(r => r.split('/')[1] === s) : [rel]) await api.moveDoc(r, f); picked.clear(); await refresh(); } else await bring(s, f, [...e.dataTransfer.files].map(api.pathOf));
  });
}
const bring = guard(async (s, f, files) => {
  const r = await api.import(work, s, f, files); if (!r) return; await refresh(); if (r.rels.length === 1) await pane().open(r.rels[0]);
  if (r.failed.length) toast(`${r.failed.join(', ')} 파일은 가져오지 못했습니다. txt, md, hwpx만 됩니다. hwp는 한글에서 hwpx로 저장한 뒤 가져와 주세요`, 9000); else if (r.rels.length) toast(`${r.rels.length}개를 가져왔습니다. 원본 파일은 그대로 있습니다`);
});
async function refresh() { if (!work) return; const w = work, l = await api.list(w); if (w !== work) return; docs = l.docs; folders = l.folders; order = l.order || {}; drawSide(); status(); }
const newDoc = guard(async (s, folder, text) => {
  if (!work) return; let name; if (s === '원고' && folder === undefined) { const c = (pane().rel || L.rel || '').split('/'); folder = c[0] === work && c[1] === '원고' ? c.slice(2, -1).join('/') : ''; }
  if (s !== '원고') { name = await ask({ title: { 등장인물: '등장인물 이름', 플롯: '새 플롯', 설정: '새 설정 자료' }[s], value: '', ok: '만들기' }); if (!name) return; }
  const rel = await api.create(work, s, name, folder || '', text || ''); tab = s === '원고' ? '문서' : '설정'; clearQ(); await refresh(); const e = pane(); await e.open(rel); if (text) { const i = text.indexOf(': \n') + 2; e.ta.setSelectionRange(i, i); } e.ta.focus();
});
const newFolder = guard(async (s, parent) => { const n = await ask({ title: '새 폴더', value: '', ok: '만들기' }); if (n) { await api.createFolder(work, s, n, parent); await refresh(); } });
function addMenu(b, s, f) {
  pop(b, [s === '원고' ? item('새 회차', () => newDoc(s, f)) : item('빈 문서', () => newDoc(s, f)), ...(FORMS[s] || []).map(([n, t]) => item(n, () => newDoc(s, f, t))), ...pasteItem(s, f), el('hr'), item('새 폴더', () => newFolder(s, f)), ...resetItem(s, f), ...(s === '원고' ? [item('회차 폴더와 문서 만들기 (11~20화)', () => ranges(f))] : []), el('hr'), item('파일 가져오기 (txt, 한글 hwpx)', () => bring(s, f)), ...(s === '원고' ? [item('원고 내보내기', () => exportDoc(pane(), f))] : [])]);
}
function folderMenu(b, s, f) {
  const rg = s === '원고' && f.split('/').pop().match(/^0*(\d+)\s*[~-]\s*0*(\d+)\s*화?$/);
  pop(b, [...pasteItem(s, f), ...(rg ? [item(`${+rg[1]}~${+rg[2]}화 문서 채우기`, guard(async () => { const x = await api.makeRanges(work, f, { from: +rg[1], upto: +rg[2], unit: rg[2] - rg[1] + 1, files: true }); await refresh(); toast(x.added ? `문서 ${x.added}개를 만들었습니다` : '이미 모두 있습니다'); }))] : []), s === '원고' ? item('여기에 새 회차', () => newDoc(s, f)) : item('여기에 새 문서', () => newDoc(s, f)), ...(FORMS[s] || []).map(([n, t]) => item(n, () => newDoc(s, f, t))), item('안에 새 폴더', () => newFolder(s, f)), ...(s === '원고' ? [item(rg ? '다음 회차 폴더 만들기' : '안에 회차 폴더와 문서 만들기', () => ranges(f)), item('이 폴더 내보내기', () => exportDoc(null, f))] : []), item('파일 가져오기', () => bring(s, f)), el('hr'),
    ...stepItems(s, up(f), f.split('/').pop() + '/'), ...resetItem(s, f), item('폴더 이름 바꾸기', guard(async () => { const n = await ask({ title: '폴더 이름', value: f.split('/').pop(), ok: '바꾸기' }); if (n) { await api.renameFolder(work, s, f, n); await refresh(); } })),
    item('폴더 없애기 (문서는 밖으로)', guard(async () => { await api.removeFolder(work, s, f); await refresh(); toast('폴더만 없앴습니다. 안에 있던 문서는 그대로 있습니다'); }))]);
}
const ranges = guard(async f => {
  // 회차 폴더가 이미 있으면 그다음 묶음을, 없으면 지금까지 쓴 회차가 다 들어가는 만큼을 먼저 권한다
  const re = /^0*(\d+)\s*[~-]\s*0*(\d+)\s*화?$/, base = re.test(f.split('/').pop()) ? up(f) : f, rs = (folders['원고'] || []).filter(x => up(x) === base).map(x => x.split('/').pop().match(re)).filter(Boolean);
  const n = Math.max(0, ...(docs['원고'] || []).filter(d => d.folder === base).map(d => parseInt(d.name, 10) || 0)), end = Math.max(0, ...rs.map(m => +m[2])), unit = rs.length ? Math.max(1, rs.at(-1)[2] - rs.at(-1)[1] + 1) : 10;
  const r = await form({ title: '회차 폴더와 문서 만들기', text: '예: 11화부터 20화까지면 11~20화 폴더와 그 안의 문서 10개를 만듭니다. 이미 있는 회차는 그대로 둡니다.', ok: '만들기', fields: [{ key: 'from', label: '몇 화부터', value: end + 1, max: 5000 }, { key: 'upto', label: '몇 화까지', value: end + Math.max(unit, Math.ceil((n - end) / unit) * unit), max: 5000 }, { key: 'unit', label: '폴더 1개에', value: unit, max: 500 }, { key: 'files', label: '폴더 안에 회차 문서도 만들기', check: true, value: true }, { key: 'move', label: '폴더 밖에 있는 회차도 맞는 폴더로 옮기기', check: true, value: true }] });
  if (!r) return; const x = await api.makeRanges(work, f, r); await refresh(); toast(`폴더 ${x.made}개, 문서 ${x.added}개를 만들었습니다${x.moved ? `. 회차 ${x.moved}개를 옮겼습니다` : ''}`);
});

/* ---------- 작품 전체 검색 ---------- */
let qT, qRes = null; const qEl = $('#q'); const clearQ = () => { query = qEl.value = ''; qRes = null; };
qEl.oninput = () => { clearTimeout(qT); qT = setTimeout(runQ, 220); }; qEl.onkeydown = e => { if (e.key === 'Escape') { clearQ(); drawSide(); } if (e.key === 'Enter' && !e.isComposing) { clearTimeout(qT); runQ(); } };
const runQ = guard(async () => { const q = qEl.value.trim(); if (!q) { clearQ(); drawSide(); return; } const r = await api.search(work, q); if (q !== qEl.value.trim()) return; query = q; qRes = r; drawSide(); });
function drawSearch() {
  const out = [el('p', { className: 'none', textContent: qRes.out.length ? `문서 ${qRes.out.length}개에서 ${fmt(qRes.total)}번 나옵니다` : '찾은 내용이 없습니다' })];
  for (const d of qRes.out) {
    out.push(el('button', { className: 'res', onclick: guard(() => pane().open(d.rel)) }, el('span', { textContent: d.name }), el('small', { textContent: [d.sec, d.folder].filter(Boolean).join('/') + (d.n ? ` ${d.n}` : '') })));
    for (const h of d.hits) out.push(el('button', { className: 'hitl', onclick: guard(async e => { const ed = e.ctrlKey ? right() : pane(); await ed.open(d.rel); const t = active.ta.value; let a = h.at; if (t.slice(a, a + h.len) !== h.hit) a = t.indexOf(h.hit); if (a >= 0) active.jump(a, h.len); }) }, h.pre, el('mark', { textContent: h.hit }), h.post));
    if (d.n > d.hits.length) out.push(el('p', { className: 'none', textContent: `이 문서에 ${d.n - d.hits.length}번 더 있습니다` }));
  }
  $('#side').replaceChildren(...out);
}

/* ---------- 문서 메뉴, 내보내기, 자료 저장 ---------- */
function docMenu(b, ed, r) {
  const rel = r || ed.rel; if (!rel) return; const [w, s] = rel.split('/'), ds = w === work ? folders[s] || [] : [], cur = rel.split('/').slice(2, -1).join('/');
  pop(b, [...(r ? [item('새 탭으로 열기', guard(() => pane().open(rel, undefined, 0, true))), item('오른쪽에 열기', guard(() => right().open(rel))), ...stepItems(s, cur, rel.split('/').pop())] : [item('다른 작품 문서 열기', () => otherWork(b, ed))]), item('복사본 만들기', guard(async () => { const n = await api.copyDoc(rel); await refresh(); toast(`${nameOf(n)} 문서를 만들었습니다`); })), item('한글, txt로 내보내기', () => exportDoc(ed || { rel })),
    ...(w === work && (ds.length || cur) ? [item('폴더로 옮기기', guard(async () => { const f = await form({ title: `${nameOf(rel)} 옮기기`, ok: '옮기기', fields: [{ key: 'f', label: '폴더', value: cur, options: [['', '폴더 밖'], ...ds.map(x => [x, x])] }] }); if (f) { await api.moveDoc(rel, f.f); await refresh(); } }))] : []), el('hr'),
    ...(api.web ? [] : [item('파일 위치 복사', guard(async () => { await api.copyPath(rel); toast('파일 위치를 복사했습니다'); })), item('탐색기에서 보기', guard(() => api.reveal(rel))), el('hr')]),
    item('휴지통으로 옮기기', guard(async () => { if (!await ask({ title: `'${nameOf(rel)}' 문서를 휴지통으로 옮길까요?`, text: '작업 폴더의 _휴지통 안에 그대로 남아 있습니다.', ok: '옮기기' })) return; for (const e of [L, R]) await e.closeTab(rel); await api.trash(rel); await refresh(); }))]);
}
const exportDoc = guard(async (ed, folder) => {
  const all = docs['원고'] || [], here = ed?.rel, o = [], pk = inOrder(); if (pk.length) o.push(['pick', `고른 문서 (${pk.length}개)`]); if (here) o.push(['doc', `지금 문서 (${nameOf(here)})`]);
  const f = folder ?? (here?.startsWith(work + '/원고/') ? here.split('/').slice(2, -1).join('/') : ''), inF = f ? all.filter(d => d.folder === f || d.folder.startsWith(f + '/')) : [];
  if (inF.length) o.push(['folder', `${f} 폴더 (${inF.length}개)`]); if (all.length) o.push(['all', `원고 전체 (${all.length}개)`]); if (!o.length) return toast('내보낼 원고가 없습니다');
  const r = await form({ title: '내보내기', ok: '내보내기', fields: [{ key: 'what', label: '범위', options: o, value: folder && inF.length ? 'folder' : o[0][0] }, { key: 'as', label: '형식', options: [['hwpx', '한글 문서 (.hwpx)'], ['txt', '텍스트 (.txt)']] }, { key: 'merge', label: '여러 회차일 때', options: [['0', '회차마다 파일 1개'], ['1', '1개 파일로 합치기']] }, { key: 'titles', label: '본문 위에 회차 제목 넣기', check: true, value: cfg.titles !== false }] });
  if (!r) return; cfg.titles = r.titles; api.cfg({ titles: r.titles }); const rels = r.what === 'pick' ? pk : r.what === 'doc' ? [here] : (r.what === 'folder' ? inF : all).map(d => d.rel);
  const n = await api.exportDocs(rels, r.as, rels.length === 1 || r.merge === '1', rels.length === 1 ? nameOf(rels[0]) : r.what === 'folder' ? `${work} ${f.split('/').pop()}` : work, r.titles); if (n) toast(`파일 ${n}개로 내보냈습니다`);
});
const saveNote = guard(async (s, text) => {
  if (!work) return; if (!s) { const r = await form({ title: '자료로 저장', ok: '다음', fields: [{ key: 's', label: '어디에', options: [['설정', '설정 자료'], ['등장인물', '등장인물'], ['플롯', '플롯']] }] }); if (!r) return; s = r.s; }
  $('#names').replaceChildren(...(docs[s] || []).map(d => el('option', { value: d.name }))); $('#ask input').setAttribute('list', 'names');
  const n = await ask({ title: s === '설정' ? '설정 자료로 저장' : s + '에 저장', text: '이미 있는 이름을 고르면 그 문서 끝에 덧붙입니다.', value: '', ok: '저장' }); $('#ask input').removeAttribute('list');
  if (!n) return; const r = await api.addNote(work, s, n, text); await refresh(); toast(r.added ? `${nameOf(r.rel)} 문서 끝에 덧붙였습니다` : `${nameOf(r.rel)} 문서를 만들었습니다`);
});
api.on('clip', s => { const e = pane(), t = e.ta.value.slice(e.ta.selectionStart, e.ta.selectionEnd).trim(); if (s === 'claude') { openClaude(true); $('#cin').focus(); } else if (t) saveNote(s, t); });
const otherWork = guard(async (b, ed) => {
  const ws = await api.works(); pop(b, ws.map(w => el('button', { textContent: w, onclick: guard(async () => {
    const l = await api.list(w), items = []; for (const s of Object.keys(l.docs)) for (const d of l.docs[s]) items.push(item([s === '원고' ? '' : s, d.folder, d.name].filter(Boolean).join(' / '), guard(async () => { await ed.open(d.rel); })));
    $('#pop').replaceChildren(...(items.length ? items : [el('p', { className: 'none', textContent: '문서가 없습니다' })])); }) })));
});

/* ---------- 구글 로그인과 동기화 ---------- */
let g = {}, gBusy = false;
const gText = () => !g.on ? '' : g.state === 'busy' && (g.total || !g.at) ? `드라이브와 맞추는 중${g.total ? ` ${g.done}/${g.total}` : ''}` : g.state === 'login' ? '구글 로그인이 필요합니다' : g.state === 'error' ? g.error : g.at ? '드라이브와 맞춤 ' + new Date(g.at).toLocaleTimeString('ko-KR', { hour12: false, hour: '2-digit', minute: '2-digit' }) : '드라이브 연결됨';
function drawG() { const c = $('#cloud'); c.textContent = gText(); c.classList.toggle('bad', g.state === 'login' || g.state === 'error'); c.title = g.error || g.email || ''; const b = $('#driveBtn'); if (b) b.lastChild.textContent = g.on ? (g.state === 'login' ? '다시 로그인' : g.state === 'busy' && (g.total || !g.at) ? '맞추는 중' : '동기화됨') : '구글 로그인'; if ($('#gbox').open) drawGbox(); }
api.on('g-status', s => { g = { ...g, done: undefined, total: undefined, error: undefined, ...s }; drawG(); });
api.on('g-first', guard(async () => { if (work) { await refresh(); if (!$('#home').hidden) await goHome(); } else { home = await api.home(); await goHome(); } }));
api.on('g-cfg', o => { Object.assign(cfg, o); look(); if (!$('#home').hidden) drawHome(); });
api.on('g-clash', l => toast(`${l.map(nameOf).join(', ')} 문서를 두 기기에서 따로 고쳤습니다. 다른 기기의 글은 바로 옆에 '(다른 기기)' 문서로 넣었습니다`, 12000));
api.on('gone', rel => { for (const e of [L, R]) e.closeTab(rel); });
function gBox() { $('#gbox').showModal(); drawGbox(); }
// 휴대폰 연결: QR 안에 이 계정의 연결 정보가 들어 있으므로 누를 때만 그리고, 닫으면 지운다
const phoneBox = guard(async () => {
  const d = $('#gbox'), url = await api.phone(), q = qrcode(0, 'L'); q.addData(url); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`;
  const box = el('div', { className: 'qr' }); box.innerHTML = `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="휴대폰 연결 QR 코드"><path fill="#fff" d="M-4-4h${n + 8}v${n + 8}h-${n + 8}z"/><path fill="#000" d="${p}"/></svg>`;
  d.replaceChildren(el('h2', { textContent: '휴대폰 연결' }), el('p', { textContent: '휴대폰 카메라로 찍으면 휴대폰 집필실이 열리고 바로 연결됩니다. 열린 화면의 메뉴에서 홈 화면에 추가하면 앱처럼 쓸 수 있습니다.' }), box, el('p', { textContent: '이 QR을 찍은 사람은 드라이브의 집필실 원고를 볼 수 있습니다. 화면을 캡처하거나 남에게 보여 주지 마세요.' }), el('div', { className: 'row' }, el('button', { type: 'button', textContent: '주소로 복사', onclick: guard(async () => { await api.phoneCopy(); toast('연결 주소를 복사했습니다. 내 휴대폰에만 보내고, 쓴 뒤에는 지워 주세요', 6000); }) }), el('button', { type: 'button', className: 'primary', textContent: '닫기', onclick: () => d.close() })));
});
const gOut = guard(async () => { if (!await ask(api.web ? { title: '이 PC의 연결을 끊을까요?', text: '이 브라우저에 있는 원고와 연결 정보를 지웁니다. 드라이브와 다른 기기의 원고는 그대로 남습니다.', ok: '연결 끊기' } : { title: '로그아웃할까요?', text: '이 PC와 드라이브의 원고는 모두 그대로 남습니다. 연결해 둔 휴대폰과 다른 PC의 연결도 함께 끊깁니다.', ok: '로그아웃' })) return; g = await api.gLogout(); drawG(); if ($('#gbox').open) drawGbox(); drawHome(); });
function drawGbox() {
  const d = $('#gbox'), b = (t, f, c = '') => el('button', { type: 'button', textContent: t, className: c, onclick: guard(f) }), out = [el('h2', { textContent: '구글 드라이브 동기화' })], P = t => el('p', { textContent: t });
  const go = async () => { gBusy = true; drawGbox(); try { g = { ...g, ...(await api.gLogin()) }; toast(`${g.email} 계정으로 연결했습니다`); } finally { gBusy = false; drawG(); drawGbox(); } };
  if (g.on && g.state !== 'login') out.push(P(`${g.email} 계정으로 로그인했습니다. ${gText()}`), P(api.web ? "쓴 글은 몇 초 뒤 내 드라이브의 '집필실' 폴더로 올라갑니다." : "원고는 이 PC에 먼저 저장되고, 내 드라이브의 '집필실' 폴더로 자동으로 올라갑니다. 앱은 직접 올린 파일만 볼 수 있습니다."), el('div', { className: 'row' }, b(api.web ? '이 PC 연결 끊기' : '로그아웃', gOut), b('드라이브 열기', () => api.gPage('drive')), ...(api.web ? [] : [b('휴대폰 연결', phoneBox)]), b('지금 맞추기', async () => { g = { ...g, ...(await api.gSync()) }; drawG(); }), b('닫기', () => d.close(), 'primary')));
  else if (gBusy) out.push(P('브라우저에서 구글 로그인을 마쳐 주세요. 끝나면 자동으로 이어집니다.'), el('div', { className: 'row' }, b('멈추기', () => api.gCancel())));
  else if (api.web) out.push(P('연결이 끊어졌습니다. 휴대폰 집필실의 다른 PC 연결에서 코드를 새로 만들어 주세요.'), el('div', { className: 'row' }, b('닫기', () => d.close()), b('다시 연결', () => api.gLogin(), 'primary')));
  else if (g.ready) out.push(P(g.state === 'login' ? '로그인이 만료되었습니다. 다시 로그인하면 그동안 쓴 글도 올라갑니다.' : '구글 계정으로 로그인하면 어느 PC에서나 같은 작품과 설정이 열립니다.'), el('div', { className: 'row' }, b('연결용 ID 바꾸기', () => { g.ready = false; drawGbox(); }), b('닫기', () => d.close()), b('구글로 로그인', go, 'primary')));
  else {
    const step = (t, x, k) => el('li', {}, el('div', {}, el('b', { textContent: t }), el('span', { textContent: x })), b('열기', () => api.gPage(k))), i = el('input', { type: 'text', placeholder: '클라이언트 ID (....apps.googleusercontent.com)', spellcheck: false });
    const put = async v => { g = { ...g, ...(await api.gClient(v)) }; drawGbox(); if (g.ready) toast('ID를 저장했습니다. 이제 로그인할 수 있습니다'); };
    out.push(P('처음 한 번만 구글에 이 앱을 등록해 연결용 ID를 받습니다. 무료입니다.'), el('ol', {}, step('프로젝트 만들기', '이름은 집필실로 적고 만들기', 'project'), step('Google Drive API 켜기', '위에서 만든 프로젝트인지 보고 사용 누르기', 'api'), step('앱 정보 적기', '앱 이름 집필실, 대상은 외부(External), 이메일은 내 주소', 'auth'), step('내 계정 허용하기', '대상 메뉴에서 앱 게시를 누르기. 안 눌리면 테스트 사용자에 내 Gmail 추가', 'audience'), step('ID 만들기', '클라이언트 만들기 > 데스크톱 앱(Desktop app)', 'client')), P('ID를 만든 뒤 JSON 다운로드를 눌러 받은 파일을 고르세요. 이미 만들어 두었다면 그 JSON 파일만 고르면 됩니다.'), i, el('div', { className: 'row' }, b('닫기', () => d.close()), b('JSON 파일 고르기', () => put()), b('다음', () => put(i.value), 'primary')));
  }
  const typed = d.querySelector('input')?.value; d.replaceChildren(...out); if (typed && d.querySelector('input')) d.querySelector('input').value = typed;
}

/* ---------- 홈 ---------- */
let hq = '';
const ago = t => { const m = (Date.now() - t) / 60000; if (!t) return ''; if (m < 1) return '방금'; if (m < 60) return `${Math.floor(m)}분 전`; if (m < 1440) return `${Math.floor(m / 60)}시간 전`; if (m < 10080) return `${Math.floor(m / 1440)}일 전`; const d = new Date(t); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
async function goHome() { home = await api.home(); document.body.classList.add('athome'); const was = $('#home').hidden; $('#home').hidden = false; drawWorks(); drawHome(); if (was) anim($('#home'), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }]); }
function leaveHome() { document.body.classList.remove('athome'); $('#home').hidden = true; drawWorks(); }
// 열어 둔 작품 탭
function drawWorks() {
  const live = new Set(home.map(h => h.work)); cfg.open = (cfg.open || []).filter(w => live.has(w)); if (work && !cfg.open.includes(work)) cfg.open.push(work); const at = !$('#home').hidden, had = new Set([...document.querySelectorAll('#works .tab')].map(t => t.dataset.w));
  $('#works').replaceChildren(...cfg.open.map(w => { const t = tab_(titleOf(w), titleOf(w), w === work && !at, guard(() => w === work ? (at && (leaveHome(), refresh())) : openWork(w)), () => closeWork(w), b => pop(b, [item('작품 제목과 설명', () => infoBox(home.find(h => h.work === w))), ...(api.web ? [] : [item('탐색기에서 보기', guard(() => api.reveal(w)))]), el('hr'), ...nudgeItems(cfg.open, w, l => { cfg.open = l; drawWorks(); }, ['왼쪽으로 옮기기', '오른쪽으로 옮기기']), item('탭 닫기', guard(() => closeWork(w)))])); t.dataset.w = w; return t; }));
  const put = l => { cfg.open = l; drawWorks(); }; sortable($('#works'), '.tab', put);
  if (had.size) for (const t of document.querySelectorAll('#works .tab')) if (!had.has(t.dataset.w)) anim(t, [{ width: 0, opacity: 0 }, { width: t.offsetWidth + 'px', opacity: 1 }]);
  $('#works .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); api.cfg({ open: cfg.open });
}
async function closeWork(w) {
  const i = cfg.open.indexOf(w); cfg.open = cfg.open.filter(x => x !== w); if (w !== work) return drawWorks();
  const at = !$('#home').hidden, n = cfg.open[Math.min(i, cfg.open.length - 1)]; if (n && !at) return openWork(n); remNow(); L.clear(); R.clear(); work = null; docs = {}; folders = {}; api.cfg({ last: null }); await goHome();
}
const titleOf = w => home.find(h => h.work === w)?.title || w || '작품 고르기';
function drawHome() {
  const fav = new Set(cfg.fav || []), only = cfg.onlyFav, q = hq.toLowerCase(), sort = cfg.sort || 'at', mine = new Map((cfg.workOrder || []).map((w, i) => [w, i])), rank = h => mine.get(h.work) ?? -1; // 아직 자리를 정하지 않은 새 작품은 맨 앞
  const l = home.filter(h => (!only || fav.has(h.work)) && (!q || (h.title + '\n' + h.desc).toLowerCase().includes(q))).sort(by);
  function by(a, b) { return sort === 'mine' ? rank(a) - rank(b) || b.at - a.at : sort === 'at' ? b.at - a.at : sort === 'chars' ? b.chars - a.chars : a.title.localeCompare(b.title, 'ko', { numeric: true }); }
  // 보이는 것만 옮겨도(즐겨찾기, 찾기) 나머지 작품의 자리는 그대로 둔다
  const setMine = vis => { const s = new Set(vis), full = [...home].sort(by).map(h => h.work); let i = 0; cfg.workOrder = full.map(w => s.has(w) ? vis[i++] : w); const first = sort !== 'mine'; cfg.sort = 'mine'; api.cfg({ sort: 'mine', workOrder: cfg.workOrder }); drawHome(); if (first) toast('정렬을 내 순서로 바꿨습니다'); };
  const cards = l.map(h => {
    const f = fav.has(h.work), s = btn('star', f ? '즐겨찾기 빼기' : '즐겨찾기', () => { cfg.fav = f ? cfg.fav.filter(x => x !== h.work) : [...(cfg.fav || []), h.work]; api.cfg({ fav: cfg.fav }); drawHome(); }); if (f) s.className = 'fav'; s.setAttribute('aria-pressed', f);
    const m = btn('more', '작품 메뉴', () => pop(m, [item('제목과 설명 고치기', () => infoBox(h)), ...nudgeItems(l.map(x => x.work), h.work, setMine, ['앞으로 옮기기', '뒤로 옮기기']), ...(api.web ? [] : [item('탐색기에서 보기', guard(() => api.reveal(h.work)))]), el('hr'), item('휴지통으로 옮기기', guard(async () => { if (!await ask({ title: `'${h.title}' 작품을 휴지통으로 옮길까요?`, text: '원고 폴더의 _휴지통 안에 통째로 남아 있습니다.', ok: '옮기기' })) return; if (h.work === work) { L.clear(); R.clear(); work = null; docs = {}; } else for (const e of [L, R]) if (e.rel?.startsWith(h.work + '/')) e.clear(); await api.trashWork(h.work); await goHome(); }))]));
    const cd = el('div', { className: 'card' }, el('button', { className: 'in', onclick: guard(() => h.work === work ? (leaveHome(), refresh()) : openWork(h.work)) }, el('h3', { textContent: h.title }), el('p', { textContent: h.desc || '설명이 없습니다' }), el('small', {}, el('span', { textContent: `${h.count}개 문서, ${fmt(h.chars)}자` }), el('span', { textContent: ago(h.at) }))), el('div', { className: 'c2' }, s, m)); cd.dataset.w = h.work; return cd;
  });
  const old = $('#hq'), foc = document.activeElement === old, s = el('input', { id: 'hq', type: 'text', placeholder: '작품 찾기', value: hq, spellcheck: false }); s.oninput = e => { hq = s.value; if (!e.isComposing) drawHome(); }; s.addEventListener('compositionend', () => { hq = s.value; drawHome(); });
  const so = el('select'); so.setAttribute('aria-label', '정렬'); so.append(...[['mine', '내 순서'], ['at', '최근 편집순'], ['name', '제목순'], ['chars', '분량순']].map(([v, n]) => el('option', { value: v, textContent: n }))); so.value = sort; so.onchange = () => { cfg.sort = so.value; api.cfg({ sort: so.value }); drawHome(); };
  const t = (n, v) => el('button', { textContent: n, className: !!only === v ? 'on' : '', onclick: () => { cfg.onlyFav = v; api.cfg({ onlyFav: v }); drawHome(); } }), nw = btn('plus', '새 작품', () => infoBox(null), '새 작품'); nw.className = 'primary'; nw.id = 'newWork'; nw.style.cssText = 'display:flex;gap:6px;align-items:center;padding:8px 16px';
  $('#home').replaceChildren(el('div', { className: 'top' }, el('h1', { textContent: '내 작품' }), Object.assign(btn('cloud', '구글 드라이브 동기화', gBox, ' '), { id: 'driveBtn' }), ...(upd.next ? [upBtn()] : []), nw), el('div', { className: 'bar2' }, el('div', { className: 'pick' }, t(`모든 작품 (${home.length})`, false), t(`즐겨찾기 (${home.filter(h => fav.has(h.work)).length})`, true)), el('span', { className: 'gap' }), s, so),
    el('div', { className: 'cards' }, ...(cards.length ? cards : [el('p', { className: 'none', textContent: !home.length ? '첫 작품을 만들어 보세요' : only && !q ? '별을 누른 작품이 여기에 모입니다' : '맞는 작품이 없습니다' })])),
    api.web ? el('p', { className: 'where' }, api.mine ? '브라우저에서 쓰는 중입니다. 원고는 드라이브로 자동으로 올라갑니다' : '이 PC에는 원고를 남기지 않습니다. 다 쓰면 연결을 끊어 주세요', el('button', { textContent: '이 PC 연결 끊기', onclick: gOut })) : el('p', { className: 'where' }, `원고 폴더: ${root}`, el('button', { textContent: '열기', onclick: guard(() => api.reveal()) }), el('button', { textContent: '바꾸기', onclick: guard(async () => { if (await api.pickRoot()) { L.clear(); R.clear(); work = null; await boot(); } }) })));
  sortable($('#home .cards'), '.card', setMine); drawG(); if (foc) { const n = $('#hq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
}
// 작품 제목과 설명을 적는 칸. 있는 작품은 쓰는 대로 저장된다
function infoBox(h) {
  const d = $('#info'), t = $('#iTitle'), x = $('#iDesc'); d.querySelector('h2').textContent = h ? '작품 정보' : '새 작품'; t.value = h?.title || ''; x.value = h?.desc || ''; $('#iOk').textContent = h ? '완료' : '만들기'; $('#iNo').hidden = !!h; $('#iNote').textContent = h ? '쓰는 대로 저장됩니다' : '';
  const put = () => { if (h) api.setInfo(h.work, t.value.trim() || h.title, x.value); }; t.oninput = x.oninput = put; $('#iNo').onclick = () => d.close('no'); t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!e.isComposing) x.focus(); } }; d.returnValue = '';
  $('#iOk').onclick = guard(async e => { e.preventDefault(); if (!t.value.trim()) { t.focus(); throw new Error('제목을 적어 주세요'); } if (!h) { const w = await api.createWork(t.value); await api.setInfo(w, t.value, x.value); d.close('made'); await openWork(w); } else d.close('ok'); });
  d.onclose = guard(async () => { if (!h) return; const at = document.body.classList.contains('athome'); try { if (t.value.trim() && t.value.trim() !== h.work) await api.renameWork(h.work, t.value.trim()); } finally { home = await api.home(); if (at) drawHome(); else { await refresh(); leaveHome(); } } });
  d.showModal(); t.focus();
}
async function openWork(w, last) {
  if (work && work !== w) remNow(); L.clear(); R.clear(); work = w; docs = {}; clearQ(); home = await api.home(); leaveHome(); tab = !last?.tab || last.tab === '문서' ? '문서' : '설정'; await refresh();
  const l = last || cfg.lastIn?.[w] || {}, has = r => r && Object.values(docs).flat().some(d => d.rel === r), late = (docs['원고'].filter(d => !d.folder.includes('/')).at(-1) || docs['원고'].at(-1))?.rel;
  L.tabs = (l.tabsL || []).filter(r => has(r) || r.split('/')[0] !== w); await L.open(has(l.left) ? l.left : late, undefined, 0, true).catch(() => {}); if (cfg.split && l.right) { R.tabs = (l.tabsR || []).filter(r => has(r) || r.split('/')[0] !== w); await R.open(l.right, undefined, 0, true).catch(() => R.clear()); }
  active = L; act(); drawCurrent(); L.ta.focus({ preventScroll: true }); chatWork(); remember();
}

/* ---------- 이전 버전 ---------- */
const history_ = guard(async ed => {
  if (!ed.rel) return; const rel = ed.rel, list = await api.backups(rel), ul = $('#hl'); let cur = null;
  $('#hist h2').textContent = `이전 버전: ${nameOf(rel)}`; $('#hprev').textContent = list.length ? '' : '아직 저장된 이전 버전이 없습니다.'; $('#hinfo').textContent = ''; $('#hback').disabled = true;
  const pick = guard(async (n, b) => { const t = await api.backup(rel, n); ul.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); cur = t; $('#hprev').textContent = t; $('#hprev').scrollTop = 0; $('#hinfo').textContent = fmt(count(t)) + '자'; $('#hback').disabled = t === ed.ta.value; });
  ul.replaceChildren(...list.map(n => { const m = n.match(/^(\S+) (\d+)-(\d+)-(\d+)-\d+ (.*)\.txt$/); const b = el('button', {}, m ? `${m[1]} ${m[2]}:${m[3]}:${m[4]}` : n, el('small', { textContent: m ? m[5] : '' })); b.onclick = () => pick(n, b); return el('li', {}, b); }));
  $('#hback').onclick = guard(async () => { if (cur === null || ed.rel !== rel) return; await api.keep(rel, ed.ta.value); ed.set(cur); ed.changed(); $('#hist').close(); toast('되돌렸습니다. 되돌리기 전 원고도 이전 버전에 있습니다'); });
  $('#hist').showModal(); ul.querySelector('button')?.click();
});

/* ---------- 상태, 설정 ---------- */
function status() {
  const ed = pane().rel ? pane() : L, n = ed.rel ? count(ed.ta.value) : 0, man = ed.rel?.split('/')[1] === '원고', g = cfg?.goal || 0;
  $('#cnt').textContent = ed.rel ? (man && g ? `${fmt(n)} / ${fmt(g)}자` : `${fmt(n)}자`) : ''; $('.bar').hidden = !(man && g); $('#bar').style.width = Math.min(100, n / (g || 1) * 100) + '%';
  $('#left2').textContent = man && g ? (n >= g ? '목표 달성' : `${fmt(g - n)}자 남음`) : '';
  const a = ed.ta.selectionStart, b = ed.ta.selectionEnd, full = s => `공백 포함 ${fmt(count(s))}자, 공백 제외 ${fmt(count(s.replace(/\s/g, '')))}자, 원고지 ${fmt(Math.ceil(s.length / 200))}장`; $('#sel').textContent = ed.rel && b > a ? `선택 ${fmt(count(ed.ta.value.slice(a, b)))}자` : ''; $('#cnt').onmouseenter = e => { e.target.title = full(ed.ta.value); }; $('#sel').onmouseenter = e => { e.target.title = full(ed.ta.value.slice(ed.ta.selectionStart, ed.ta.selectionEnd)); };
  const td = cfg?.today?.d === day() ? cfg.today.n : 0; $('#today').textContent = td > 0 ? `오늘 ${fmt(td)}자` : '';
  for (const e of [L, R]) {
    e.dot.className = 'dot' + (!e.rel ? '' : saveErr ? ' bad' : e.dirty ? '' : ' ok'); e.dot.title = !e.rel ? '' : e.dirty ? '저장 중' : '저장됨'; if (!e.rel) { e.num.textContent = ''; continue; }
    const c = count(e.ta.value); e.num.textContent = (e.other ? e.other.slice(0, 14) + ', ' : '') + fmt(c) + '자';
    for (const l of Object.values(docs)) for (const d of l) if (d.rel === e.rel && d.chars !== c) { d.chars = c; const s = document.querySelector(`.doc[data-rel="${CSS.escape(d.rel)}"] small`); if (s) s.textContent = fmt(c); }
  }
  $('#total').textContent = docs['원고'] ? `원고 ${docs['원고'].length}개, 총 ${fmt(docs['원고'].reduce((s, d) => s + d.chars, 0))}자` : '';
  if (!saveErr) $('#state').textContent = L.dirty || R.dirty ? '저장 중' : work ? '저장됨' + (cfg.at ? ' ' + cfg.at : '') : '';
}
document.addEventListener('selectionchange', () => status());
function look() {
  const dark = cfg.theme === 'dark', s = document.documentElement.style; document.documentElement.dataset.theme = cfg.theme;
  s.setProperty('--mfont', fontCss(cfg.font)); s.setProperty('--fs', cfg.fontSize + 'px'); s.setProperty('--lh', cfg.lineHeight); s.setProperty('--mw', cfg.width + 'px'); document.body.classList.toggle('tw', !!cfg.ty?.tw);
  document.documentElement.toggleAttribute('data-still', cfg.motion === false); $('#right').hidden = $('#mid').hidden = !cfg.split; $('main').style.setProperty('--sp', cfg.ratio || .5); $('main').classList.toggle('two', !!cfg.split); $('main').classList.toggle('swapped', !!(cfg.split && cfg.swap)); $('#splitBtn').classList.toggle('on', !!cfg.split); $('#darkBtn').replaceChildren(icon(dark ? 'sun' : 'moon'), dark ? '밝게' : '어둡게');
  for (const e of [L, R]) { e.unhit(); e.fn.firstChild.textContent = fontName(cfg.font); e.sz.textContent = cfg.fontSize; } if (K.ed) requestAnimationFrame(marks); status();
}
const setc = p => { Object.assign(cfg, p); api.cfg(p); look(); };
let remT; function remember() { clearTimeout(remT); remT = setTimeout(remNow, 600); }
function remNow() { if (!cfg) return; L.remember(); R.remember(); const last = { work, tab, left: L.rel, right: R.rel, tabsL: L.tabs, tabsR: R.tabs }; if (work) (cfg.lastIn ||= {})[work] = last; api.cfg({ pos: cfg.pos, last, lastIn: cfg.lastIn, ...(cfg.today ? { today: cfg.today } : {}) }); }
let sysFonts = null;
const fontMenu = guard(async b => {
  const q = el('input', { type: 'text', placeholder: '글꼴 이름 찾기', spellcheck: false }), l = el('div', { className: 'fl' }), box = el('div', { className: 'fonts' }, q, l); pop(b, [box]); if ($('#pop').hidden) return; $('#pop').style.width = '290px'; q.focus();
  const show = () => { const k = q.value.trim().toLowerCase(), a = [...Object.keys(BUILTIN), ...(sysFonts || [])].filter(f => fontName(f).toLowerCase().includes(k)); l.replaceChildren(...a.map(f => { const x = el('button', { textContent: fontName(f), className: f === cfg.font ? 'on' : '', onclick: () => { setc({ font: f }); l.querySelectorAll('.on').forEach(o => o.classList.remove('on')); x.classList.add('on'); } }); x.style.fontFamily = fontCss(f); return x; }), ...(sysFonts ? [] : [el('p', { className: 'none', textContent: '이 PC의 글꼴을 불러오는 중' })])); };
  q.oninput = show; show(); if (!sysFonts) { try { sysFonts = [...new Set((await queryLocalFonts()).map(f => f.family))].filter(f => f !== 'Malgun Gothic' && f !== '맑은 고딕').sort((a, b) => /[가-힣]/.test(b) - /[가-힣]/.test(a) || a.localeCompare(b, 'ko')); } catch { sysFonts = []; toast('이 PC의 글꼴 목록을 불러오지 못했습니다'); } show(); }
});
// 업데이트: 받은 파일이 다운로드 폴더에 있으면 버튼이 뜬다
let upd = {}; const upBtn = () => { const b = btn('out', `집필실 ${upd.next.v}`, () => goUpdate(), '지금 업데이트'); b.id = 'upBtn'; return b; };
const seekUp = async () => { try { const u = await api.upFind(), was = upd.next?.v; upd = u; if (u.next?.v !== was) { if (!$('#home').hidden) drawHome(); else if (u.next) toast(`집필실 ${u.next.v} 버전을 받았습니다. 홈에서 '지금 업데이트'를 누르세요`, 7000); } } catch {} };
const goUpdate = guard(async () => {
  await seekUp(); if (upd.next && !await ask({ title: `집필실 ${upd.next.v} 버전으로 바꿀까요?`, text: '쓰던 글을 저장하고 앱이 껐다 켜집니다. 원고, 설정, 구글 로그인은 그대로입니다.', ok: '업데이트' })) return;
  const v = await api.upGo(!upd.next); if (v) toast(`${v} 버전으로 바꾸는 중입니다. 곧 다시 켜집니다`, 9000);
});
addEventListener('focus', seekUp); seekUp();
function viewMenu() {
  const seg = (label, key, o) => { const box = el('div', { className: 'seg' }); for (const [v, n] of Object.entries(o)) box.append(el('button', { textContent: n, className: cfg[key] === v ? 'on' : '', onclick: e => { setc({ [key]: v }); [...box.children].forEach(x => x.classList.toggle('on', x === e.currentTarget)); } })); return el('div', { className: 'set' }, label, box); };
  const rng = (label, key, min, max, step) => { const o = el('output', { textContent: cfg[key] }), i = el('input', { type: 'range', min, max, step, value: cfg[key] }); i.setAttribute('aria-label', label); i.oninput = () => { setc({ [key]: +i.value }); o.textContent = i.value; }; return el('label', { className: 'set' }, label, i, o); };
  const goal = el('input', { type: 'number', min: 0, step: 100, value: cfg.goal }); goal.onchange = () => setc({ goal: Math.max(0, Math.round(+goal.value) || 0) });
  const fb = el('button', { textContent: fontName(cfg.font), style: 'grid-column:2/4;text-align:left;border:1px solid var(--line)', onclick: () => fontMenu($('#viewBtn').parentNode) });
  pop($('#viewBtn'), [seg('바탕', 'theme', { light: '밝게', sepia: '종이', dark: '어둡게' }), el('div', { className: 'set' }, '글꼴', fb), rng('글자 크기', 'fontSize', 12, 32, 1), rng('줄 간격', 'lineHeight', 1.4, 2.6, .1), rng('본문 폭', 'width', 440, 1100, 20), el('label', { className: 'set' }, '회차 목표', goal), el('hr'), (() => { const i = el('input', { type: 'checkbox', checked: cfg.motion !== false }); i.onchange = () => setc({ motion: i.checked }); return el('label', { className: 'set', style: 'display:flex' }, i, '부드러운 움직임'); })(), item('집필 편의 설정', () => Typing.settings()), item('집중 모드 (F11)', () => document.body.classList.toggle('focus')), ...(api.web ? [] : [el('hr'), item('바탕화면에 아이콘 만들기', guard(async () => { await api.shortcut(); toast('바탕화면에 집필실 아이콘을 만들었습니다'); })), item(`업데이트 (지금 ${upd.now || ''})`, () => goUpdate())])]);
  $('#pop').style.maxWidth = '360px'; $('#pop').style.width = '350px';
}
$('#viewBtn').onclick = viewMenu; $('#histX').onclick = () => $('#hist').close(); $('#splitBtn').onclick = () => split(!cfg.split);
$('#darkBtn').onclick = () => setc({ theme: cfg.theme === 'dark' ? 'light' : 'dark' }); $('#homeBtn').append(icon('home')); $('#cloud').onclick = gBox; $('#gbox').addEventListener('close', () => { if (gBusy) api.gCancel(); $('#gbox .qr')?.remove(); }); $('#workBtn').append(icon('plus')); $('#sideBtn').append(icon('side')); $('#sideBtn').onclick = () => sideOpen(!!cfg.noside); $('#homeBtn').onclick = guard(goHome); $('#trash').prepend(icon('trash')); $('#trash').onclick = guard(() => api.openTrash()); $('#store').prepend(icon('folder')); $('#store').onclick = guard(() => api.reveal(pane().rel)); $('#openBtn').prepend(icon('doc')); $('#openBtn').onclick = () => openFile();
// PC의 파일 바로 열기. 원고 폴더 안의 파일은 그대로, 밖의 파일은 작품에 사본을 넣고 연다
const openFile = guard(async files => {
  const r = await api.pickFile(files); if (!r) return; const e = pane();
  for (const rel of r.inside) { const w = rel.split('/')[0]; if (w !== work) await openWork(w); else leaveHome(); await pane().open(rel); }
  if (!r.outside.length) return; let to = work;
  if (!to || !$('#home').hidden) { const ws = await api.home(); if (!ws.length) throw new Error('파일을 넣을 작품을 먼저 만들어 주세요'); const f = await form({ title: '어느 작품에서 열까요?', text: '원본은 그대로 두고, 고른 작품에 사본을 넣어 엽니다.', ok: '열기', fields: [{ key: 'w', label: '작품', value: work || ws[0].work, options: ws.map(h => [h.work, h.title]) }] }); if (!f) return; to = f.w; if (to !== work) await openWork(to); else leaveHome(); }
  await bring('원고', '', r.outside);
});
api.on('open-files', f => openFile(f));
// 왼쪽 창 접기: 실제 폭을 줄이며 밀어 넣는다
async function sideOpen(on) {
  const a = $('#aside'), w = a.offsetWidth || cfg.awList || 264; for (const e of [L, R]) e.unhit(); cfg.noside = !on; api.cfg({ noside: !on }); $('#sideBtn').classList.toggle('off', !on);
  if (on) { a.hidden = false; await anim(a, [{ marginLeft: -a.offsetWidth + 'px' }, { marginLeft: 0 }], 190); } else { await anim(a, [{ marginLeft: 0 }, { marginLeft: -w + 'px' }], 190); a.hidden = !!cfg.noside; }
}
// 양쪽 자리 바꾸기: 보이는 순서만 바꾸므로 커서, 되돌리기 기록, 보던 자리가 그대로 남는다
function swap() {
  if (!cfg.split) return; const a = [$('#left'), $('#right')], x = a.map(n => n.getBoundingClientRect().left); setc({ swap: !cfg.swap }); act();
  a.forEach((n, i) => anim(n, [{ transform: `translateX(${x[i] - n.getBoundingClientRect().left}px)` }, { transform: 'none' }], 220)); active.ta.focus({ preventScroll: true });
}
function split(on) { if (!on) { R.clear(); active = L; } setc(on ? { split: true } : { split: false, swap: false }); if (on) { anim($('#right'), [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }]); R.activate(); if (!R.rel && L.rel) R.open(L.rel).catch(() => {}); } act(); drawCurrent(); remember(); }
// 가운데 선을 밀어 나란히 보기 비율을 바꾼다. 비율은 화면 왼쪽 칸이 차지하는 몫
{
  const m = $('#mid'), box = () => { const [a, b] = [$('#left'), $('#right')].map(n => n.getBoundingClientRect()); return [Math.min(a.left, b.left), a.width + b.width]; }, fit = (r, w) => { const min = Math.min(.45, 260 / w); return Math.round(Math.min(1 - min, Math.max(min, r)) * 1000) / 1000; };
  const show = r => { cfg.ratio = r; $('main').style.setProperty('--sp', r); m.setAttribute('aria-valuenow', Math.round(r * 100)); }, end = () => { for (const e of [L, R]) e.unhit(); setc({ ratio: cfg.ratio }); };
  m.onpointerdown = e => {
    if (e.button) return; e.preventDefault(); const [x, w] = box(), off = e.clientX - m.getBoundingClientRect().left; let to = null; m.setPointerCapture(e.pointerId); m.classList.add('on'); document.body.classList.add('sizing');
    m.onpointermove = v => { const first = to === null; to = fit((v.clientX - off - x) / w, w); if (first) requestAnimationFrame(function step() { show(to); if (m.onpointermove) requestAnimationFrame(step); }); };
    m.onlostpointercapture = () => { m.onpointermove = m.onlostpointercapture = null; m.classList.remove('on'); document.body.classList.remove('sizing'); if (to !== null) { show(to); end(); } };
  };
  m.ondblclick = () => { show(.5); end(); }; m.onkeydown = e => { const d = { ArrowLeft: -.02, ArrowRight: .02 }[e.key]; if (d) { e.preventDefault(); show(fit((cfg.ratio || .5) + d, box()[1])); end(); } };
}
function right() { if (!cfg.split) { setc({ split: true }); act(); } const e = cfg.swap ? L : R; e.activate(); return e; }
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b && work) { tab = b.dataset.tab; clearQ(); drawSide(); remember(); } };
$('#workBtn').onclick = guard(async () => { if (!document.body.classList.contains('athome')) home = await api.home(); const fav = new Set(cfg.fav || []); pop($('#workBtn'), [...(work ? [item('작품 제목과 설명', () => infoBox(home.find(h => h.work === work))), el('hr')] : []), ...[...home].sort((a, b) => fav.has(b.work) - fav.has(a.work) || b.at - a.at).map(h => item((h.work === work ? '✓ ' : fav.has(h.work) ? '★ ' : '') + h.title, guard(() => h.work === work ? leaveHome() : openWork(h.work)))), el('hr'), item('새 작품', () => infoBox(null))]); });

addEventListener('keydown', guard(async e => {
  const c = e.ctrlKey && !e.altKey, dlg = document.querySelector('dialog[open]'), at = document.body.classList.contains('athome');
  if (e.key === 'Escape') { if (!$('#pop').hidden) $('#pop').hidden = true; else if (!dlg) document.body.classList.remove('focus'); return; }
  if (dlg) return; const E = pane();
  if (c && e.code === 'KeyO') { e.preventDefault(); return openFile(); }
  if (c && !at && (e.code === 'KeyZ' || e.code === 'KeyY') && !e.target.closest?.('input,textarea,select')) { e.preventDefault(); return E.history(e.code === 'KeyY' || e.shiftKey ? 'redo' : 'undo'); }
  if (e.key === 'F11') { e.preventDefault(); if (!at) document.body.classList.toggle('focus'); } else if (at) return;
  else if (e.key === 'F7') { e.preventDefault(); openCheck(E); }
  else if (c && e.shiftKey && e.code === 'KeyF') { e.preventDefault(); if (cfg.noside) sideOpen(true); qEl.focus(); qEl.select(); }
  else if (c && e.code === 'KeyS') { e.preventDefault(); if (E.rel) { api.push(E.rel, E.ta.value); if (await api.save(E.rel)) toast('저장하고 이전 버전에도 남겼습니다', 1800); } }
  else if (c && e.code === 'KeyF') { e.preventDefault(); E.find(); }
  else if (c && !e.shiftKey && e.code === 'KeyB') { e.preventDefault(); sideOpen(!!cfg.noside); }
  else if (c && e.code === 'KeyW') { e.preventDefault(); if (E.tabs.length > 1) E.closeTab(E.rel); else if (E === R) split(false); }
  else if (c && e.key === 'Tab' && E.tabs.length > 1) { e.preventDefault(); const n = E.tabs.length; await E.open(E.tabs[(E.tabs.indexOf(E.rel) + (e.shiftKey ? n - 1 : 1)) % n]); E.ta.focus({ preventScroll: true }); }
  else if (c && e.code === 'KeyN') { e.preventDefault(); await newDoc('원고'); }
  else if (c && e.code === 'KeyJ') { e.preventDefault(); if (!api.web) toggleClaude(); }
  else if (c && e.shiftKey && e.code === 'Backslash') { e.preventDefault(); swap(); }
  else if (c && e.code === 'Backslash') { e.preventDefault(); split(!cfg.split); }
}));
// 목록 밖에 파일을 떨어뜨려도 창이 그 파일로 넘어가지 않게 한다
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length && work && $('#home').hidden) bring(secs()[0], '', [...e.dataTransfer.files].map(api.pathOf)); });
addEventListener('resize', () => { for (const e of [L, R]) e.unhit(); if (K.ed) marks(); });

/* ---------- 본체에서 오는 소식 ---------- */
const eds = rel => [L, R].filter(e => e.rel === rel);
api.on('saved', rel => { eds(rel).forEach(e => e.dirty = false); saveErr = false; $('#state').classList.remove('bad'); cfg.at = new Date().toLocaleTimeString('ko-KR', { hour12: false, hour: '2-digit', minute: '2-digit' }); status(); remember(); });
api.on('save-error', (rel, m, kept) => { saveErr = true; $('#state').classList.add('bad'); $('#state').textContent = kept ? '저장 실패, 비상 보관 후 다시 시도 중' : '저장 실패! 본문을 복사해 두세요'; $('#state').title = m; });
api.on('conflict', () => toast('같은 문서를 밖에서도 고쳤습니다. 화면의 원고를 저장했고, 밖에서 고친 내용은 이전 버전에 있습니다', 8000));
api.on('backup-error', () => toast('이전 버전을 남기지 못했습니다. 디스크 용량을 확인해 주세요', 6000));
api.on('external', (rel, ...a) => eds(rel).forEach(e => { if (e.composing) e.later = a; else e.outside(...a); }));
// 문서, 폴더, 작품의 이름이나 자리가 바뀌면 화면이 기억하던 경로도 바꾼다
api.on('moved', (from, to) => {
  const m = r => r === from ? to : r?.startsWith(from + '/') ? to + r.slice(from.length) : r, keys = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [m(k), v]));
  undo.move(m); for (const e of [L, R]) { const n = m(e.rel); e.tabs = e.tabs.map(m); if (n === e.rel) e.drawTabs(); else { e.rel = n; if (K.ed === e) K.rel = n; if (document.activeElement !== e.title) e.title.value = nameOf(n); e.drawTabs(); } }
  cfg.pos = keys(cfg.pos); cfg.fold = keys(cfg.fold); cfg.lastIn = keys(cfg.lastIn); for (const l of Object.values(cfg.lastIn || {})) { l.left = m(l.left); l.right = m(l.right); l.tabsL = l.tabsL?.map(m); l.tabsR = l.tabsR?.map(m); l.work = m(l.work); } cfg.fav = cfg.fav?.map(m); cfg.workOrder = cfg.workOrder?.map(m); cfg.open = cfg.open?.map(m); api.cfg({ open: cfg.open }); if (C.loaded === from) C.loaded = to; if (work === from) work = to; api.cfg({ fold: cfg.fold, fav: cfg.fav, ...(cfg.workOrder ? { workOrder: cfg.workOrder } : {}) }); remember();
});
let listT; api.on('list', () => { clearTimeout(listT); listT = setTimeout(guard(async () => { if (!$('#home').hidden) { if (!document.querySelector('dialog[open]')) { home = await api.home(); drawHome(); } } else { await refresh(); if (query) runQ(); } }), 250); });
api.on('closing', () => { for (const e of [L, R]) if (e.rel && e.dirty) api.push(e.rel, e.ta.value); remNow(); api.done(); });
