'use strict';
const $ = s => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x !== null && x !== undefined && x !== false)); return e; };
const count = s => [...s.replace(/\n/g, '')].length, fmt = n => n.toLocaleString('ko-KR'), natural = new Intl.Collator('ko', { numeric: true }).compare;
const FONTS = { batang: '"Jipilsil Dots","Jipilsil Quotes","Gowun Batang",serif', gothic: '"Jipilsil Dots","Jipilsil Quotes",Pretendard,"Apple SD Gothic Neo",sans-serif' };
ICONS.back = '<path d="m15 18-6-6 6-6" />'; ICONS.prev = '<path d="m18 15-6-6-6 6" />'; ICONS.next = '<path d="m6 9 6 6 6-6" />';
ICONS.menu = '<path d="M4 7h16M4 12h16M4 17h10" />'; ICONS.left = ICONS.back; ICONS.right = '<path d="m9 18 6-6-6-6" />'; ICONS.gear = '<path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" />'; ICONS.pc = '<rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" />'; ICONS.man = '<circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />'; ICONS.flow = '<circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="12" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="M8.5 6H12a3 3 0 0 1 3 3v.5M8.5 18H12a3 3 0 0 0 3-3v-.5" />'; ICONS.book = '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11" />'; ICONS.pen = '<path d="M4 20h4L19 9l-4-4L4 16z" />';
const ib = (k, title, fn) => { const b = el('button', { type: 'button', className: 'i', title, onclick: fn }, icon(k)); b.setAttribute('aria-label', title); return b; };
let toastT; const toast = (m, ms = 3500) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); };
const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, 5000); } };
const ago = t => { const m = (Date.now() - t) / 60000; if (!t) return ''; if (m < 1) return '방금'; if (m < 60) return `${Math.floor(m)}분 전`; if (m < 1440) return `${Math.floor(m / 60)}시간 전`; if (m < 10080) return `${Math.floor(m / 1440)}일 전`; const d = new Date(t); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`; };

/* 물어보는 창과 아래에서 올라오는 메뉴 */
function ask({ title, text = '', fields = [], ok = '확인' }) {
  const d = $('#ask'), b = d.querySelector('.f'), put = fields.map(f => { const i = f.options ? el('select', {}, ...f.options.map(([v, n]) => el('option', { value: v, textContent: n }))) : el(f.long ? 'textarea' : 'input', { autocomplete: 'off', ...(f.num ? { inputMode: 'numeric' } : {}) }); i.value = f.value ?? ''; return i; });
  d.querySelector('h2').textContent = title; d.querySelector('p').textContent = text; d.querySelector('p').hidden = !text; b.replaceChildren(...fields.map((f, i) => el('label', { textContent: f.label || '' }, put[i]))); d.querySelector('[value=ok]').textContent = ok; d.returnValue = 'no';
  return new Promise(r => { d.onclose = () => r(d.returnValue === 'ok' ? fields.length ? put.map(i => i.value) : true : null); d.showModal(); if (put[0] && !put[0].value) put[0].focus(); else if (!put.length) d.querySelector('[value=ok]').focus(); });
}
function sheet(title, items) { const s = $('#sheet'); s.firstElementChild.replaceChildren(el('h3', { textContent: title }), ...items.filter(Boolean)); s.hidden = false; }
const closeSheet = () => $('#sheet').hidden = true; $('#sheet').onclick = e => { if (e.target === $('#sheet')) closeSheet(); };
const item = (t, f) => el('button', { type: 'button', textContent: t, onclick: () => { closeSheet(); f(); } });

/* 설정: PC에서 온 값이 바탕, 이 휴대폰에서 바꾼 값이 우선 */
let own = {}; const cfg = () => { let pc = {}; try { pc = JSON.parse(find('_설정.json')?.text || '{}'); } catch {} return { theme: pc.theme || 'dark', font: FONTS[pc.font] ? pc.font : 'gothic', fav: pc.fav || [], goal: pc.goal ?? 5000, fontSize: 18, lineHeight: 1.9, ...own }; };
const setOwn = p => { Object.assign(own, p); localStorage.setItem('own', JSON.stringify(own)); dress(); };
function dress() { const c = cfg(), s = document.documentElement; s.dataset.theme = c.theme; s.style.setProperty('--fs', c.fontSize + 'px'); s.style.setProperty('--lh', c.lineHeight); s.style.setProperty('--ff', FONTS[c.font]); $('meta[name=theme-color]').content = getComputedStyle(s).getPropertyValue('--side').trim(); }

/* 자료 읽기 */
const find = p => { for (const f of S.files.values()) if (f.path === p) return f; }, nameOf = p => base(p).replace(EXT, ''), workOf = p => p.split('/')[0];
const chars = r => r.text !== undefined ? count(r.text) : Math.round((r.size || 0) / 2.7);
function info(w) { const t = find(w + '/작품 정보.md')?.text; if (!t) return { title: w, desc: '' }; const m = t.match(/^# (.*)\n*/); return { title: m?.[1].trim() || w, desc: (m ? t.slice(m[0].length) : t).trim() }; }
const works = () => { const at = {}, n = {}, c = {}; for (const d of Object.keys(S.dirs)) at[workOf(d)] ??= 0; for (const r of S.files.values()) { const p = r.path.split('/'); if (p.length < 3) continue; at[p[0]] = Math.max(at[p[0]] || 0, r.at); if (p[1] === '원고') { n[p[0]] = (n[p[0]] || 0) + 1; c[p[0]] = (c[p[0]] || 0) + chars(r); } } const fav = new Set(cfg().fav); return Object.keys(at).map(w => ({ w, at: at[w], n: n[w] || 0, c: c[w] || 0, fav: fav.has(w), ...info(w) })).sort((a, b) => b.fav - a.fav || b.at - a.at); };
const numOf = n => { const m = n.match(/^\s*(?:제\s*)?0*(\d+)/); return m ? +m[1] : null; }, rangeOf = f => { const m = f.match(/^0*(\d+)\s*[~-]\s*0*(\d+)\s*화?$/); return m ? [+m[1], +m[2]] : null; };
// 한 폴더 안을 PC와 같은 순서로
function level(dir) {
  const o = {}; try { Object.assign(o, JSON.parse(find(workOf(dir) + '/_순서.json')?.text || '{}')); } catch {}
  const def = [...Object.keys(S.dirs).filter(d => up(d) === dir).map(d => ({ name: base(d) + '/', dir: d })).sort((a, b) => natural(a.name, b.name)), ...[...S.files.values()].filter(f => up(f.path) === dir && EXT.test(f.path)).map(f => ({ name: base(f.path), f })).sort((a, b) => (dir.split('/')[1] === '원고' ? (numOf(a.name) ?? 1e9) - (numOf(b.name) ?? 1e9) : 0) || natural(a.name, b.name))];
  const saved = o[dir.slice(workOf(dir).length + 1)]; if (!Array.isArray(saved)) return def;
  const has = new Set(def.map(x => x.name)), l = [...new Set(saved)].filter(n => has.has(n)), got = new Set(l); def.forEach((x, i) => { if (!got.has(x.name)) { l.splice(i ? l.indexOf(def[i - 1].name) + 1 : 0, 0, x.name); got.add(x.name); } });
  return def.sort((a, b) => l.indexOf(a.name) - l.indexOf(b.name));
}
const flat = dir => level(dir).flatMap(x => x.dir ? flat(x.dir) : [x.f]);

/* 저장: 치는 대로 휴대폰에, 잠깐 멈추면 드라이브에 */
let ed = null, saveT, upT; const online = () => { if (!navigator.onLine) throw new Error('이 작업은 인터넷이 연결되어 있을 때 할 수 있습니다'); };
const draft = () => { if (ed?.unsaved) try { localStorage.setItem('draft', JSON.stringify({ id: ed.rec.id, path: ed.rec.path, text: ed.rec.text, at: Date.now() })); } catch {} };
async function flush() { clearTimeout(saveT); saveT = null; if (!ed?.unsaved) return; const e = ed, v = e.rec.ver; draft(); try { await DB.put(e.rec); if (e.rec.ver === v) { e.unsaved = false; localStorage.removeItem('draft'); } } catch { toast('휴대폰 저장 공간이 부족합니다. 글은 임시로 남겨 두었습니다', 6000); } }
function changed() { const r = ed.rec, t = ed.ta.value; if (t === r.text) return; r.text = t; r.dirty = true; r.ver++; r.at = Date.now(); ed.unsaved = true; saveT ||= setTimeout(flush, 300); clearTimeout(upT); upT = setTimeout(async () => { await flush(); sync(); }, 2500); drawCount(); drawState(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { draft(); flush().then(() => sync()); } else sync(); }); addEventListener('pagehide', () => { draft(); flush(); }); addEventListener('online', () => sync()); addEventListener('offline', () => say('off', '인터넷 없이 쓰는 중'));
setInterval(() => { if (!document.hidden) sync(); }, 25000);

/* 화면 */
const app = $('#app'), go = h => { location.hash = h; }, back = h => { if (history.state?.in) history.back(); else location.replace(h || '#'); };
const stateText = () => { const n = [...S.files.values()].filter(r => r.dirty).length; return { ok: n ? '올리는 중' : '저장됨', busy: S.msg ? `맞추는 중 ${S.msg}` : '맞추는 중', off: n ? '휴대폰에 저장됨' : '오프라인', err: '다시 시도 중', link: '다시 연결 필요', idle: '' }[S.state]; };
function drawState() { for (const s of document.querySelectorAll('.sync')) { s.classList.toggle('bad', S.state === 'err' || S.state === 'link'); s.lastChild.textContent = stateText(); } }
const syncBtn = () => { const b = el('button', { type: 'button', className: 'sync', title: '드라이브와 맞추기' }, icon('cloud'), el('span')); b.onclick = () => S.state === 'link' ? hello() : (S.msg && S.state !== 'busy' && toast(S.msg, 5000), sync(true)); return b; };
let view = '', q = '', openF = new Set(JSON.parse(localStorage.getItem('fold') || '[]')); const tops = {};
hooks.state = () => { drawState(); if (S.state === 'link' && !link) hello(); };
let listT; hooks.list = () => { clearTimeout(listT); listT = setTimeout(() => { dress(); const a = document.activeElement; if (a?.matches?.('.search')) return; if (view === 'home') home(); else if (view === 'work') work(S.keep); else if (view === 'doc') title(); if (drawerOn) drawDrawer(); }, 150); };
hooks.text = (rec, was) => { if (ed?.rec !== rec || ed.ta.value === rec.text) return; const t = ed.ta, a = t.selectionStart, y = t.scrollTop; t.value = rec.text; let i = 0; const old = was || ''; while (i < a && old[i] === rec.text[i]) i++; const p = i === a ? a : Math.min(rec.text.length, Math.max(i, a + rec.text.length - old.length)); t.setSelectionRange(p, p); t.scrollTop = y; drawCount(); toast('다른 기기에서 고친 글을 받았습니다'); };
hooks.gone = (rec, why) => { if (why === 'clash') return toast('다른 기기에서도 같은 글을 고쳤습니다. 그쪽 글은 (다른 기기) 문서로 따로 남겼습니다', 8000); if (ed?.rec === rec) { ed = null; toast('다른 기기에서 지운 문서입니다'); location.replace('#w/' + enc(workOf(rec.path))); } };
hooks.note = (old, id) => { if (ed && (ed.rec.id === id || ed.rec.id === old)) { ed.rec = S.files.get(id); history.replaceState(history.state, '', '#d/' + id); } };

function hello(msg) {
  view = 'hello'; ed = null; const paste = guard(async () => { const r = await ask({ title: '연결 코드 붙여넣기', text: 'PC 집필실의 휴대폰 연결 창이나 다른 휴대폰에서 복사한 주소를 붙여넣으세요.', fields: [{ label: '연결 주소' }], ok: '연결' }); if (r) await join(r[0]); });
  app.replaceChildren(el('div', { className: 'scroll', style: 'display:flex' }, el('div', { className: 'hello' }, el('img', { src: 'icon-192.png', alt: '' }), el('h1', { textContent: link ? '다시 연결해 주세요' : '휴대폰 집필실' }), el('p', { textContent: msg || (link ? '구글 로그인이 만료되었습니다. 이 휴대폰에 쓴 글은 그대로 있고, 연결하면 이어서 올라갑니다.' : 'PC에서 쓰던 원고를 이어서 씁니다.') }), el('ol', {}, el('li', {}, 'PC에서 집필실을 켭니다'), el('li', {}, '홈의 ', el('b', { textContent: '동기화됨' }), ' 버튼 > ', el('b', { textContent: '휴대폰 연결' }), '을 누릅니다'), el('li', {}, '나온 QR 코드를 휴대폰 카메라로 찍습니다')),
    'BarcodeDetector' in window && el('button', { className: 'primary', textContent: 'QR 찍기', onclick: scan }), el('button', { className: 'sub', textContent: '연결 주소 붙여넣기', onclick: paste }), link && el('button', { className: 'sub', textContent: '연결하지 않고 휴대폰에 있는 글 보기', onclick: () => { location.replace('#'); route(); } }))));
}
const scan = guard(async () => {
  const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).catch(() => { throw new Error('카메라를 쓸 수 없습니다. 휴대폰 기본 카메라로 찍어 주세요'); }), v = el('video', { autoplay: true, playsInline: true, muted: true, srcObject: st, style: 'width:100%;border-radius:14px' }), det = new BarcodeDetector({ formats: ['qr_code'] }); let on = true;
  sheet('PC 화면의 QR 코드를 비춰 주세요', [v]); const stop = () => { on = false; st.getTracks().forEach(t => t.stop()); };
  while (on && !$('#sheet').hidden) { await wait(250); const c = await det.detect(v).catch(() => []); const k = c.find(x => x.rawValue.includes('#k=')); if (k) { stop(); closeSheet(); return join(k.rawValue); } } stop();
});
const join = guard(async t => {
  const kind = CODE.kind(t); let k; if (!kind) throw new Error('연결 주소가 아닙니다. PC나 다른 휴대폰에서 다시 만들어 주세요');
  if (kind === 'k') k = CODE.plain(t); else { if (view !== 'hello' && !link) hello(); for (let m = ''; !k;) { const r = await ask({ title: '숫자 12자리', text: m || '코드를 만든 휴대폰에 보이는 숫자를 적어 주세요.', fields: [{ label: '숫자', num: true }], ok: '연결' }); if (!r) return link && route(); try { k = await CODE.open(t, r[0]); } catch (e) { m = e.message; } } }
  if (link && link.w !== k.w) { if ([...S.files.values()].some(r => r.dirty) && !await ask({ title: '다른 구글 계정입니다', text: '아직 올리지 못한 글이 이 휴대폰에서 사라집니다. 계속할까요?', ok: '계속' })) return; await DB.wipe(); S.files.clear(); S.dirs = {}; S.root = S.token = null; }
  link = k; access = null; await DB.set('link', k); navigator.storage?.persist?.(); toast('연결했습니다. 작품을 불러옵니다'); location.replace('#'); route(); await sync(true);
});
function home() {
  view = 'home'; const all = works(), l = all.filter(x => !q || (x.title + x.desc).toLowerCase().includes(q.toLowerCase())), s = el('input', { className: 'search', type: 'search', placeholder: '작품 찾기', value: q }), box = el('div'), cards = l => l.map(x => el('button', { className: 'card', onclick: () => { const d = lastOf(x.w); go(d ? 'd/' + d.id : 'w/' + enc(x.w)); } }, el('h2', { textContent: (x.fav ? '★ ' : '') + x.title }), x.desc && el('p', { textContent: x.desc }), el('small', {}, el('span', { textContent: `${x.n}개 문서, 약 ${fmt(x.c)}자` }), el('span', { textContent: ago(x.at) }))));
  const fill = () => { const l = works().filter(x => !q || (x.title + x.desc).toLowerCase().includes(q.toLowerCase())); box.replaceChildren(...(l.length ? cards(l) : [el('p', { className: 'none', textContent: S.state === 'busy' || !S.at ? '작품을 불러오는 중입니다' : '작품이 없습니다' })])); }; s.oninput = () => { q = s.value; fill(); }; fill();
  const y = $('.scroll')?.scrollTop || tops.home || 0; app.replaceChildren(el('div', { className: 'bar' }, el('h1', { textContent: '내 작품' }), syncBtn(), ib('more', '메뉴', () => sheet('집필실', [item('화면 설정', settings), item('다른 PC 연결', otherPC), item('이 휴대폰 연결 끊기', cutLink)]))), el('div', { className: 'scroll' }, all.length > 6 && s, box)); $('.scroll').scrollTop = y; drawState();
}
const keepFold = () => localStorage.setItem('fold', JSON.stringify([...openF].slice(-300)));
// 서랍 안에서는 지금 문서를 갈아 끼우고, 목록 화면에서는 새로 연다
const goDoc = f => { if (!drawerOn) return go('d/' + f.id); if (ed?.rec === f) return drawer(false); drawer(false, true); if (location.hash === '#d/' + f.id) return route(); location.replace('#d/' + f.id); };
const redraw = () => drawerOn ? drawDrawer() : view === 'work' && work(S.keep), lastOf = w => { const p = (() => { try { return JSON.parse(localStorage.getItem('lasts') || '{}')[w]; } catch {} })(), f = p && find(p); return f || null; };
const fold = d => { openF.has(d) ? openF.delete(d) : openF.add(d); keepFold(); redraw(); };
function tree(dir) {
  const l = level(dir), now = ed?.rec.id || S.last; return l.length ? l.map(x => {
    if (x.f) return el('div', { className: 'row1' + (x.f.id === now ? ' now' : '') }, el('button', { onclick: () => goDoc(x.f) }, el('span', { textContent: nameOf(x.f.path) }), el('small', { textContent: (x.f.dirty ? '• ' : '') + (chars(x.f) ? fmt(chars(x.f)) : '빈 문서') })), ib('more', '문서 메뉴', () => docSheet(x.f)));
    const on = openF.has(x.dir), h = el('div', { className: 'row1 fold' + (on ? ' open' : '') }, el('button', { onclick: () => fold(x.dir) }, el('i'), el('span', { textContent: base(x.dir) }), el('small', { textContent: flat(x.dir).length || '' })), ib('more', '폴더 메뉴', () => sheet(base(x.dir), [item(x.dir.split('/')[1] === '원고' ? '여기에 새 회차' : '여기에 새 문서', () => newDoc(x.dir)), item('안에 새 폴더', () => newFolder(x.dir)), item('폴더 이름 바꾸기', () => renameDir(x.dir))]))); h.firstChild.setAttribute('aria-expanded', on);
    return el('div', {}, h, on && el('div', { className: 'kids' }, ...tree(x.dir)));
  }) : [el('p', { className: 'none', textContent: '비어 있음' })];
}
let wq = '';
// 작품 1개의 목록: 검색, 등장인물, 플롯, 설정 자료, 문서. 서랍과 목록 화면이 같이 쓴다
const PARTS = [['등장인물', 'man', '등장인물'], ['플롯', 'flow', '플롯'], ['설정', 'book', '설정 자료']];
function panel(w) {
  const s = el('input', { className: 'search', type: 'search', placeholder: '작품 안에서 검색', value: wq }), box = el('div'); let t; s.oninput = () => { wq = s.value; clearTimeout(t); t = setTimeout(fill, 200); };
  const add = (c, n) => sheet(n, [item(c === '원고' ? '새 회차' : '새 문서', () => newDoc(`${w}/${c}`)), item('새 폴더', () => newFolder(`${w}/${c}`))]);
  const fill = () => box.replaceChildren(...(wq.trim() ? hits(w, wq.trim()) : [...PARTS.map(([c, ic, n]) => { const d = `${w}/${c}`, on = openF.has(d), h = el('button', { onclick: () => fold(d) }, icon(ic), el('span', { textContent: n }), el('small', { textContent: flat(d).length || '' })); h.setAttribute('aria-expanded', on); return el('div', {}, el('div', { className: 'row1 part' + (on ? ' open' : '') }, h, ib('plus', n + ' 추가', () => add(c, n))), on && el('div', { className: 'kids' }, ...tree(d))); }),
    el('div', { className: 'sec' }, el('span', { textContent: '문서' }), el('button', { textContent: '새 회차', onclick: () => newDoc(`${w}/원고`) }), ib('plus', '문서 추가', () => add('원고', '문서'))), ...tree(`${w}/원고`)])); fill(); return [s, box];
}
const workMenu = w => sheet(info(w).title, [item('제목과 줄거리', () => editInfo(w)), item('이 작품 모두 휴대폰에 받기', () => keepAll(w)), item('화면 설정', settings), item('다른 PC 연결', otherPC)]);
function work(w) {
  view = 'work'; if (S.keep !== w) wq = ''; S.keep = w; const y = $('.scroll') && app.dataset.w === w ? $('.scroll').scrollTop : tops['w' + w] || 0; app.dataset.w = w; const last = lastOf(w);
  app.replaceChildren(el('div', { className: 'bar' }, ib('back', '작품 목록', () => back('#')), el('h1', { textContent: info(w).title }), syncBtn(), ib('more', '작품 메뉴', () => workMenu(w))), el('div', { className: 'scroll' }, ...panel(w)), last ? el('button', { className: 'primary fab', onclick: () => go('d/' + last.id) }, icon('edit'), '이어 쓰기') : ''); $('.scroll').scrollTop = y; drawState();
}

/* 왼쪽 서랍: 글을 쓰다가 ☰를 누르거나 왼쪽에서 밀면 나온다. 뒤로 가기로도 닫힌다 */
let drawerOn = false; const dw = $('#drawer');
function drawDrawer() {
  const w = S.keep, i = info(w), a = document.activeElement; if (a?.matches?.('#drawer .search')) return; const y = dw.querySelector('.scroll')?.scrollTop || 0, had = dw.dataset.w === w;
  dw.lastElementChild.replaceChildren(el('div', { className: 'dt' }, ib('home', '내 작품', () => { drawer(false, true); location.replace('#'); }), syncBtn(), ib('close', '닫기', () => drawer(false))), el('button', { className: 'dw', onclick: () => editInfo(w) }, el('b', { textContent: i.title }), icon('pen')),
    el('div', { className: 'scroll' }, ...panel(w)), el('div', { className: 'df' }, ...[['gear', '화면 설정', settings], ['pc', '다른 PC 연결', otherPC], ['more', '작품 메뉴', () => workMenu(w)]].map(([k, t, f]) => { const b = ib(k, t, f); b.append(el('small', { textContent: t })); return b; })));
  dw.dataset.w = w; drawState(); const c = dw.querySelector('.scroll'); if (had) c.scrollTop = y; else dw.querySelector('.now')?.scrollIntoView({ block: 'center' });
}
function drawer(on, jump) {
  if (on === drawerOn) return; if (on) { if (view !== 'doc') return; ed?.ta.blur(); ed && flush(); const r = ed?.rec; if (r) for (let x = up(r.path); x.split('/').length > (r.path.split('/')[1] === '원고' ? 2 : 1); x = up(x)) openF.add(x); drawerOn = true; dw.dataset.w = ''; wq = ''; drawDrawer(); dw.hidden = false; dw.offsetWidth; dw.classList.add('on'); history.pushState({ in: ++steps, drawer: 1 }, ''); return; }
  drawerOn = false; dw.classList.remove('on'); setTimeout(() => { if (!drawerOn) dw.hidden = true; }, 220); if (!jump && history.state?.drawer) history.back();
}
dw.firstElementChild.onclick = () => drawer(false); addEventListener('popstate', () => { if (drawerOn && !history.state?.drawer) drawer(false, true); });
{ let a = null; addEventListener('touchstart', e => { const t = e.touches[0]; a = e.touches.length === 1 && $('#sheet').hidden && !document.querySelector('dialog[open]') ? [t.clientX, t.clientY, Date.now()] : null; }, { passive: true }); addEventListener('touchend', e => { if (!a) return; const t = e.changedTouches[0], x = t.clientX - a[0], y = Math.abs(t.clientY - a[1]), s = a; a = null; if (Date.now() - s[2] > 700 || y > 60 || y > Math.abs(x) / 2) return; if (!drawerOn && x > 60 && s[0] < innerWidth * .3 && ed && ed.ta.selectionStart === ed.ta.selectionEnd) drawer(true); else if (drawerOn && x < -60) drawer(false); }, { passive: true }); }

/* 다른 PC 연결: 잠근 주소와 숫자를 따로 보여 준다. 둘 다 있어야 열린다 */
const otherPC = guard(async () => {
  if (!link) throw new Error('먼저 이 휴대폰을 연결해 주세요'); sheet('다른 PC 연결', [el('p', { className: 'say', textContent: '코드를 만드는 중입니다' })]); const { pin, url } = await CODE.make(link); if ($('#sheet').hidden) return;
  const n = t => el('li', {}, t), copy = guard(async () => { await navigator.clipboard.writeText(url); toast('주소를 복사했습니다'); });
  sheet('다른 PC 연결', [el('ol', { className: 'say' }, n('아래 주소를 나에게 보냅니다. 카카오톡 나와의 채팅이나 내 메일이면 됩니다.'), n('다른 PC에서 그 주소를 엽니다.'), n('PC 화면에 이 숫자를 적습니다.')), el('div', { className: 'pin', textContent: pin.replace(/(\d{4})(?=\d)/g, '$1 ') }), el('div', { className: 'two' }, navigator.share && el('button', { className: 'primary', textContent: '주소 보내기', onclick: () => navigator.share({ title: '집필실 연결', url }).catch(e => e.name !== 'AbortError' && copy()) }), el('button', { className: navigator.share ? 'sub' : 'primary', textContent: '주소 복사', onclick: copy })), el('p', { className: 'say', textContent: `${CODE.MIN}분 동안 쓸 수 있습니다. 숫자는 주소와 같이 보내지 마세요.` })]);
});
const cutLink = guard(async () => { const n = [...S.files.values()].filter(r => r.dirty).length; if (!await ask({ title: '이 휴대폰의 연결을 끊을까요?', text: `${link?.e || ''}\n` + (n ? `아직 올리지 못한 글 ${n}개가 사라집니다. ` : '') + '드라이브와 PC의 원고는 그대로 있습니다.', ok: '연결 끊기' })) return; ed = null; link = null; access = null; await DB.wipe(); localStorage.clear(); location.replace('#'); location.reload(); });
function hits(w, s) {
  const out = [], low = s.toLowerCase(); let miss = 0, n = 0; for (const c of SECS) for (const f of flat(`${w}/${c}`)) { if (f.text === undefined) { miss++; if (!nameOf(f.path).toLowerCase().includes(low)) continue; } const t = f.text || '', L = t.toLowerCase(), at = []; for (let i = L.indexOf(low); i >= 0; i = L.indexOf(low, i + low.length)) at.push(i); if (!at.length && !nameOf(f.path).toLowerCase().includes(low)) continue; n += at.length; out.push(el('div', { className: 'sec' }, el('span', { textContent: `${nameOf(f.path)}${at.length ? ` (${at.length})` : ''}` }), el('button', { textContent: '열기', onclick: () => goDoc(f) })), ...at.slice(0, 8).map(i => { const a = Math.max(t.lastIndexOf('\n', i - 1) + 1, i - 18); return el('button', { className: 'hit', onclick: () => { S.jump = [i, s.length]; if (ed?.rec === f) { drawer(false); const j = S.jump; S.jump = null; setTimeout(() => hit(...j), 50); } else goDoc(f); } }, t.slice(a, i), el('mark', { textContent: t.slice(i, i + s.length) }), t.slice(i + s.length, i + s.length + 40).split('\n')[0]); })); }
  return [el('p', { className: 'none', textContent: `${fmt(n)}번 나옵니다${miss ? `. 아직 받지 않은 문서 ${miss}개는 빠져 있습니다` : ''}` }), ...out];
}
const keepAll = guard(async w => { online(); const l = [...S.files.values()].filter(r => r.path.startsWith(w + '/') && stale(r)); let n = 0; await pool(l, 6, async r => { await pull(r); if (++n % 10 === 0) toast(`받는 중 ${n}/${l.length}`); }); toast('이 작품은 이제 인터넷 없이도 열립니다'); hooks.list(); });

/* 만들고 고치기 */
const clean = s => String(s).replace(/~(?=\d)/g, '-').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[._]+/, '').replace(/[. ]+$/, '').slice(0, 80).trim();
const newDoc = guard(async dir => {
  const sec = dir.split('/')[1]; let name, d = dir;
  if (sec === '원고') { // PC와 같은 방식으로 다음 회차와 넣을 폴더를 정한다
    const root = rangeOf(base(dir)) ? up(dir) : dir, rs = Object.keys(S.dirs).filter(x => up(x) === root && rangeOf(base(x))).map(x => [x, rangeOf(base(x))]).sort((a, b) => a[1][0] - b[1][0]), docs = [...S.files.values()].filter(f => up(f.path) === root || rs.some(([x]) => x === up(f.path))), nums = docs.map(f => numOf(base(f.path)) || 0), n = Math.max(0, ...nums) + 1, zero = docs[nums.indexOf(n - 1)] && base(docs[nums.indexOf(n - 1)].path).match(/^0\d*/);
    d = root; if (rs.length) { const h = rs.find(([, [a, b]]) => n >= a && n <= b), [a, b] = rs.at(-1)[1], u = Math.max(1, b - a + 1), z = Math.floor((n - 1) / u) * u + 1; d = h ? h[0] : `${root}/${z}-${z + u - 1}화`; }
    const r = await ask({ title: '새 회차', text: d.split('/').slice(2).join(' > '), fields: [{ label: '제목', value: (zero ? String(n).padStart(zero[0].length, '0') : n) + '화' }], ok: '만들기' }); if (!r) return; name = clean(r[0]);
  } else { const r = await ask({ title: { 등장인물: '등장인물 이름', 플롯: '새 플롯' }[sec] || '새 설정 자료', fields: [{ label: '이름' }], ok: '만들기' }); if (!r) return; name = clean(r[0]); }
  if (!name) throw new Error('이름을 적어 주세요'); const rec = await newFile(freePath(d, name, sec === '원고' ? '.txt' : '.md'), ''); for (let x = up(rec.path); x.split('/').length > 2; x = up(x)) openF.add(x); keepFold(); goDoc(rec); sync();
});
const newFolder = guard(async dir => { online(); const r = await ask({ title: '새 폴더', fields: [{ label: '이름' }], ok: '만들기' }), n = r && clean(r[0]); if (!n) return; if (S.dirs[`${dir}/${n}`]) throw new Error('같은 이름의 폴더가 이미 있습니다'); await mkdir(`${dir}/${n}`); openF.add(`${dir}/${n}`); keepFold(); hooks.list(); });
const renameDir = guard(async d => { online(); const r = await ask({ title: '폴더 이름', fields: [{ label: '이름', value: base(d) }], ok: '바꾸기' }), n = r && clean(r[0]); if (!n || n === base(d)) return; const to = `${up(d)}/${n}`; if (S.dirs[to]) throw new Error('같은 이름의 폴더가 이미 있습니다'); await api('PATCH', `/drive/v3/files/${S.dirs[d]}?fields=id`, { name: n }); await reorder(d, to, '/'); if (openF.delete(d)) openF.add(to); keepFold(); await sync(true); });
const rename = guard(async f => { const e = f.path.match(EXT)[0], r = await ask({ title: '문서 이름', fields: [{ label: '이름', value: nameOf(f.path) }], ok: '바꾸기' }), n = r && clean(r[0]); if (!n || n === nameOf(f.path)) return; const to = `${up(f.path)}/${n}${e}`; if (taken(to)) throw new Error('같은 이름의 문서가 이미 있습니다'); if (!f.id.startsWith('new-')) { online(); await api('PATCH', `/drive/v3/files/${f.id}?fields=id`, { name: n + e }); await reorder(f.path, to, ''); } f.path = to; await DB.put(f); hooks.list(); });
async function reorder(a, b, t) { const f = find(workOf(a) + '/_순서.json'); if (!f?.text) return; try { const w = workOf(a).length + 1, o = JSON.parse(f.text), k = up(a).slice(w); if (o[k]) o[k] = o[k].map(n => n === base(a) + t ? base(b) + t : n); if (t) for (const x of Object.keys(o)) if (x === a.slice(w) || x.startsWith(a.slice(w) + '/')) { o[b.slice(w) + x.slice(a.length - w)] = o[x]; delete o[x]; } const s = JSON.stringify(o, null, 1); if (s !== f.text) { f.text = s; f.dirty = true; f.ver++; await DB.put(f); sync(); } } catch {} }
const move = guard(async f => { const w = workOf(f.path), sec = `${w}/${f.path.split('/')[1]}`, r = await ask({ title: `${nameOf(f.path)} 옮기기`, fields: [{ label: '폴더', value: up(f.path), options: [[sec, '폴더 밖'], ...Object.keys(S.dirs).filter(d => d.startsWith(sec + '/')).sort(natural).map(d => [d, d.slice(sec.length + 1)])] }], ok: '옮기기' }); if (!r || r[0] === up(f.path)) return; const e = f.path.match(EXT)[0], to = freePath(r[0], nameOf(f.path), e); if (!f.id.startsWith('new-')) { online(); await api('PATCH', `/drive/v3/files/${f.id}?fields=id&addParents=${await mkdir(r[0])}&removeParents=${S.dirs[up(f.path)]}`, { name: base(to) }); } f.path = to; await DB.put(f); hooks.list(); toast('옮겼습니다'); });
const bin = guard(async f => { if (!await ask({ title: `'${nameOf(f.path)}' 문서를 지울까요?`, text: 'PC의 집필실 휴지통과 드라이브 휴지통에 남습니다.', ok: '지우기' })) return; if (!f.id.startsWith('new-')) { online(); if (ed?.rec === f) await flush(); if (f.dirty) await push(f); await api('PATCH', `/drive/v3/files/${f.id}?fields=id`, { trashed: true }); } S.files.delete(f.id); await DB.del(f.id); if (ed?.rec === f) { ed = null; drawer(false, true); location.replace('#w/' + enc(workOf(f.path))); } hooks.list(); });
const docSheet = f => sheet(nameOf(f.path), [item('이름 바꾸기', () => rename(f)), item('다른 폴더로 옮기기', () => move(f)), item('글 전체 복사', guard(async () => { if (stale(f)) await pull(f); await navigator.clipboard.writeText(f.text); toast('복사했습니다'); })), item('지우기', () => bin(f))]);
const editInfo = guard(async w => { const f = find(w + '/작품 정보.md'), i = info(w), r = await ask({ title: '작품 정보', fields: [{ label: '제목', value: i.title }, { label: '줄거리', value: i.desc, long: true }], ok: '저장' }); if (!r) return; const t = `# ${r[0].replace(/\n/g, ' ').trim() || w}\n\n${r[1]}\n`; if (f) { f.text = t; f.dirty = true; f.ver++; await DB.put(f); } else await newFile(w + '/작품 정보.md', t); hooks.list(); sync(); });

/* 편집 */
const title = () => { const h = $('.bar h1'); if (ed && h) h.textContent = nameOf(ed.rec.path); };
const drawCount = () => { const c = $('#keys .cnt'); if (c && ed) { const t = ed.ta, s = t.value.slice(t.selectionStart, t.selectionEnd), g = cfg().goal; c.textContent = s ? `${fmt(count(s))}자 고름` : g && ed.rec.path.split('/')[1] === '원고' ? `${fmt(count(t.value))} / ${fmt(g)}` : `${fmt(count(t.value))}자`; } };
const put = (a, b = '') => { const t = ed.ta, s = t.value.slice(t.selectionStart, t.selectionEnd); t.focus(); if (!document.execCommand('insertText', false, a + s + b)) { t.setRangeText(a + s + b, t.selectionStart, t.selectionEnd, 'end'); changed(); } if (b && !s) { const p = t.selectionEnd - b.length; t.setSelectionRange(p, p); } };
const doc = guard(async id => {
  const rec = S.files.get(id); if (!rec) { if (S.at) toast('문서를 찾을 수 없습니다'); return location.replace('#'); } view = 'doc'; S.keep = workOf(rec.path); app.dataset.w = '';
  const ta = el('textarea', { id: 'ta', spellcheck: false, autocapitalize: 'off', autocomplete: 'off', placeholder: '여기에 씁니다' }); ta.setAttribute('autocorrect', 'off'); ta.setAttribute('aria-label', '본문'); const key = (t, title, f) => { const b = el('button', { type: 'button', title, onclick: f }, t); b.setAttribute('aria-label', title); b.onpointerdown = e => e.preventDefault(); return b; };
  const near = d => { const l = flat(ed.rec.path.split('/').slice(0, 2).join('/')); return l[l.indexOf(ed.rec) + d]; }, step = d => { if (!ed) return; const f = near(d); if (f) swapTo(f); else toast(d < 0 ? '첫 문서입니다' : '마지막 문서입니다', 1500); }, size = d => { const v = Math.min(30, Math.max(13, cfg().fontSize + d)); setOwn({ fontSize: v }); };
  const act = c => () => { if (!ed) return; ed.ta.focus(); document.execCommand(c); }, tool = (k, t, f) => { const b = ib(k, t, f); b.onpointerdown = e => e.preventDefault(); return b; }, h1 = el('h1', { textContent: nameOf(rec.path), onclick: () => ed && rename(ed.rec) });
  app.replaceChildren(el('div', { className: 'bar' }, ib('menu', '목록 열기', () => drawer(true)), h1, syncBtn(), ib('more', '문서 메뉴', () => ed && sheet(nameOf(ed.rec.path), [item('이름 바꾸기', () => rename(ed.rec)), item('다른 폴더로 옮기기', () => move(ed.rec)), item('글 전체 복사', guard(async () => { await navigator.clipboard.writeText(ed.ta.value); toast('복사했습니다'); })), item('화면 설정', settings), item('지우기', () => bin(ed.rec))]))),
    el('div', { id: 'tools' }, tool('undo', '되돌리기', act('undo')), tool('redo', '다시 하기', act('redo')), el('hr'), ib('left', '이전 문서', () => step(-1)), ib('right', '다음 문서', () => step(1)), el('hr'), ib('find', '찾기', () => ed && findBar()), key('가−', '글자 작게', () => size(-1)), key('가+', '글자 크게', () => size(1)), ib('gear', '화면 설정', settings)),
    el('div', { id: 'pane' }, ta), el('div', { id: 'keys' }, key('“ ”', '큰따옴표', () => put('“', '”')), key('‘ ’', '작은따옴표', () => put('‘', '’')), key('……', '말줄임표', () => put('……')), key('[ ]', '대괄호', () => put('[', ']')), el('span', { className: 'cnt' })));
  drawState(); if (rec.text === undefined || (stale(rec) && navigator.onLine)) { ta.disabled = true; ta.placeholder = '불러오는 중입니다'; if (rec.text !== undefined) ta.value = rec.text; try { await pull(rec); } catch (e) { if (rec.text === undefined) { ta.placeholder = e instanceof Offline ? '아직 휴대폰에 받지 않은 문서입니다. 인터넷이 되면 열 수 있습니다' : e.message; throw e; } } if (!ta.isConnected) return; ta.disabled = false; ta.placeholder = '여기에 씁니다'; }
  ta.value = rec.text; ed = { rec, ta }; S.last = rec.id; localStorage.setItem('last', JSON.stringify({ id: rec.id, path: rec.path })); try { const o = JSON.parse(localStorage.getItem('lasts') || '{}'); o[workOf(rec.path)] = rec.path; localStorage.setItem('lasts', JSON.stringify(o)); } catch {} ta.oninput = changed; document.onselectionchange = drawCount; drawCount();
  const pos = JSON.parse(localStorage.getItem('pos') || '{}')[rec.path]; if (S.jump) { const [a, n] = S.jump; S.jump = null; hit(a, n); } else if (pos) { ta.setSelectionRange(pos[0], pos[0]); ta.scrollTop = pos[1]; }
});
const swapTo = f => { leave(); history.replaceState(history.state, '', '#d/' + f.id); doc(f.id); };
function hit(a, n) { const t = ed.ta; t.focus(); t.setSelectionRange(a, a); const m = el('div', { textContent: t.value.slice(0, a) || ' ' }), c = getComputedStyle(t); m.style.cssText = `position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:anywhere;width:${t.clientWidth}px;padding:20px 20px 0;font:${c.font};line-height:${c.lineHeight}`; document.body.append(m); t.scrollTop = Math.max(0, m.offsetHeight - t.clientHeight / 3); m.remove(); t.setSelectionRange(a, a + n); }
function findBar() { const o = $('#find'); if (o) return o.remove(); const i = el('input', { type: 'search', placeholder: '이 문서에서 찾기' }), n = el('small'); let l = [], k = -1; const run = d => { const s = i.value.toLowerCase(), t = ed.ta.value.toLowerCase(); l = []; if (s) for (let p = t.indexOf(s); p >= 0; p = t.indexOf(s, p + s.length)) l.push(p); if (!l.length) { n.textContent = s ? '없음' : ''; return; } k = d ? (k + d + l.length) % l.length : 0; n.textContent = `${k + 1}/${l.length}`; hit(l[k], s.length); if (!d) i.focus(); }; i.oninput = () => run(0); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); run(1); } }; $('#tools').after(el('div', { id: 'find' }, i, n, ib('prev', '이전', () => run(-1)), ib('next', '다음', () => run(1)), ib('close', '닫기', () => $('#find').remove()))); i.focus(); }
function leave() { if (!ed) return; const p = JSON.parse(localStorage.getItem('pos') || '{}'); delete p[ed.rec.path]; p[ed.rec.path] = [ed.ta.selectionStart, ed.ta.scrollTop]; const k = Object.keys(p); if (k.length > 200) delete p[k[0]]; localStorage.setItem('pos', JSON.stringify(p)); const u = ed.unsaved || ed.rec.dirty; flush().then(() => u && sync()); ed = null; document.onselectionchange = null; }
function settings() {
  const c = cfg(), seg = (n, k, o) => { const b = el('div', { className: 'seg' }); for (const [v, t] of o) b.append(el('button', { type: 'button', textContent: t, className: cfg()[k] === v ? 'on' : '', onclick: e => { setOwn({ [k]: v }); [...b.children].forEach(x => x.classList.toggle('on', x === e.currentTarget)); } })); return el('div', { className: 'set' }, el('span', { textContent: n }), b); }, num = (n, k, d, a, z) => { const o = el('b', { textContent: c[k] }), f = s => () => { const v = Math.min(z, Math.max(a, +(cfg()[k] + s * d).toFixed(1))); setOwn({ [k]: v }); o.textContent = v; }; return el('div', { className: 'set' }, el('span', { textContent: n }), el('button', { textContent: '−', onclick: f(-1), ariaLabel: n + ' 줄이기' }), o, el('button', { textContent: '+', onclick: f(1), ariaLabel: n + ' 늘리기' })); };
  sheet('화면 설정', [seg('바탕', 'theme', [['light', '밝게'], ['sepia', '종이'], ['dark', '어둡게']]), seg('글꼴', 'font', [['gothic', '고딕'], ['batang', '바탕']]), num('글자 크기', 'fontSize', 1, 13, 30), num('줄 간격', 'lineHeight', .1, 1.4, 2.6), installE && item('홈 화면에 설치', () => { installE.prompt(); installE = null; })]);
}
let installE = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installE = e; });

function route() {
  closeSheet(); if (drawerOn) drawer(false, true); const h = location.hash.slice(1); if (h.startsWith('k=') || h.startsWith('c=')) { const t = location.hash; history.replaceState(null, '', location.pathname + location.search); return join(t); }
  const y = $('.scroll')?.scrollTop; if (view === 'home') tops.home = y; if (view === 'work') tops['w' + S.keep] = y; if (ed) leave(); if (!link) return hello(); if (h.startsWith('w/')) return openWork(decodeURIComponent(h.slice(2))); if (h.startsWith('d/')) return doc(h.slice(2)); app.dataset.w = ''; home();
}
async function openWork(w) { work(w); if (!navigator.onLine) return; const l = [...S.files.values()].filter(r => r.path.startsWith(w + '/') && stale(r) && r.size); if (!l.length) return; try { let n = 0; await pool(l, 5, async r => { if (S.keep !== w) return; await pull(r); if (++n % 25 === 0 && view === 'work') hooks.list(); }); hooks.list(); } catch {} } // 연 작품은 미리 받아 인터넷 없이도 열리게 한다
let steps = 0; addEventListener('hashchange', () => { if (!history.state) history.replaceState({ in: ++steps }, ''); route(); });
(async () => {
  try { own = JSON.parse(localStorage.getItem('own') || '{}'); await DB.open(); await loadLocal(); link = await DB.get('link') || null; } catch { return app.replaceChildren(el('p', { className: 'none', textContent: '이 브라우저에서는 저장 공간을 쓸 수 없습니다. 시크릿 창이 아닌 크롬에서 열어 주세요.' })); }
  try { const d = JSON.parse(localStorage.getItem('draft') || 'null'); if (d) { const r = S.files.get(d.id) || find(d.path); if (r && r.text !== d.text && d.at >= (r.dirty ? r.at : 0)) { r.text = d.text; r.dirty = true; r.ver++; await DB.put(r); toast('마지막에 쓰던 글을 되살렸습니다'); } localStorage.removeItem('draft'); } } catch {}
  try { const l = JSON.parse(localStorage.getItem('last')); S.last = S.files.has(l.id) ? l.id : find(l.path)?.id; } catch {}
  dress(); if (link && !location.hash && S.last) { history.replaceState({ in: ++steps }, ''); go('d/' + S.last); } else route(); sync(); if ('serviceWorker' in navigator && !HOST) navigator.serviceWorker.register('sw.js');
})();
