// 드라이브 호출, 휴대폰 안 저장소, 동기화. 화면은 m.js
'use strict';
const HOST = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('mock'), TOKEN = HOST ? HOST + '/token' : 'https://oauth2.googleapis.com/token', API = HOST || 'https://www.googleapis.com';
const FOLDER = 'application/vnd.google-apps.folder', SECS = ['원고', '설정', '등장인물', '플롯'], TOP = new Set(['_설정.json']), EXT = /\.(txt|md)$/i;
const base = r => r.slice(r.lastIndexOf('/') + 1), up = r => r.includes('/') ? r.slice(0, r.lastIndexOf('/')) : '', enc = encodeURIComponent, wait = ms => new Promise(r => setTimeout(r, ms));
const wantFile = r => { const p = r.split('/'); if (p.length === 1) return TOP.has(r); if (/^[._]/.test(p[0])) return false; if (p.length === 2) return p[1] === '작품 정보.md' || p[1] === '_순서.json'; return SECS.includes(p[1]) && !p.slice(2).some(x => /^[._]/.test(x)) && EXT.test(r); };
const wantDir = r => { const p = r.split('/'); return !/^[._]/.test(p[0]) && (p.length < 2 || SECS.includes(p[1])) && !p.slice(2).some(x => /^[._]/.test(x)); };
const norm = s => s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const decode = b => { try { return norm(new TextDecoder('utf-8', { fatal: true }).decode(b)); } catch { return norm(new TextDecoder('euc-kr').decode(b)); } };
async function pool(l, n, f) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) await f(l[i++]); })); }

/* 휴대폰 안 저장소: f = 문서, m = 그 밖의 값 */
const DB = { db: null,
  open() { return new Promise((ok, no) => { const q = indexedDB.open('writerroom', 1); q.onupgradeneeded = () => { q.result.createObjectStore('f', { keyPath: 'id' }); q.result.createObjectStore('m'); }; q.onsuccess = () => { DB.db = q.result; ok(); }; q.onerror = () => no(q.error); }); },
  tx(s, mode, f) { return new Promise((ok, no) => { const t = DB.db.transaction(s, mode, { durability: mode === 'readwrite' ? 'strict' : 'default' }), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('휴대폰에 저장하지 못했습니다')); }); },
  put: r => DB.tx('f', 'readwrite', s => s.put(r)), del: id => DB.tx('f', 'readwrite', s => s.delete(id)), all: () => DB.tx('f', 'readonly', s => s.getAll()),
  many: l => DB.tx('f', 'readwrite', s => { for (const r of l) s.put(r); }), get: k => DB.tx('m', 'readonly', s => s.get(k)), set: (k, v) => DB.tx('m', 'readwrite', s => s.put(v, k)), wipe: () => Promise.all([DB.tx('f', 'readwrite', s => s.clear()), DB.tx('m', 'readwrite', s => s.clear())]) };

let link = null, access = null, fresh = null;
class NeedLink extends Error {}
class Offline extends Error {}
const net = async (u, o) => { try { return await fetch(u, { ...o, signal: AbortSignal.timeout(45000) }); } catch { throw new Offline('인터넷 연결을 기다리는 중입니다'); } };
async function bearer() {
  if (!link) throw new NeedLink('PC와 연결해 주세요'); if (access && Date.now() < access.until) return access.t;
  return fresh ||= (async () => {
    const r = await net(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: link.i, client_secret: link.s, grant_type: 'refresh_token', refresh_token: link.t }) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw j.error === 'invalid_grant' || j.error === 'invalid_client' ? new NeedLink('연결이 만료되었습니다. PC에서 휴대폰 연결 QR을 다시 찍어 주세요') : new Error('구글 연결 오류: ' + (j.error_description || j.error || r.status));
    access = { t: j.access_token, until: Date.now() + (j.expires_in - 90) * 1000 }; return access.t;
  })().finally(() => fresh = null);
}
async function api(method, url, body, type, raw) {
  for (let i = 0; ; i++) {
    const r = await net(API + url, { method, headers: { authorization: 'Bearer ' + await bearer(), ...(body !== undefined ? { 'content-type': type || 'application/json' } : {}) }, body: body === undefined ? undefined : type ? body : JSON.stringify(body) });
    if (r.ok) return raw ? r.arrayBuffer() : r.status === 204 ? null : r.json();
    const j = await r.json().catch(() => ({})), why = j.error?.errors?.[0]?.reason || j.error?.status || '';
    if (r.status === 401) { access = null; if (i < 1) continue; throw new NeedLink('연결이 만료되었습니다. PC에서 휴대폰 연결 QR을 다시 찍어 주세요'); }
    if ((r.status === 429 || r.status >= 500 || /rateLimit/i.test(why)) && i < 5) { await wait(700 * 2 ** i + Math.random() * 400); continue; }
    throw Object.assign(new Error(/storageQuota/i.test(why) ? '구글 드라이브 용량이 가득 찼습니다' : `드라이브 오류 ${r.status}: ${j.error?.message || why}`.slice(0, 160)), { status: r.status });
  }
}

/* 상태 */
const S = { files: new Map(), dirs: {}, root: null, token: null, state: 'idle', msg: '', at: 0 }; const hooks = { list() {}, state() {}, text() {}, gone() {}, note() {} };
const say = (state, msg = '') => { S.state = state; S.msg = msg; if (state === 'ok') S.at = Date.now(); hooks.state(); };
async function loadLocal() { for (const r of await DB.all()) S.files.set(r.id, r); S.dirs = await DB.get('dirs') || {}; S.root = await DB.get('root') || null; S.token = await DB.get('token') || null; S.at = await DB.get('at') || 0; }
const list_ = async (q, fields) => { const out = []; let t = ''; do { const j = await api('GET', `/drive/v3/files?q=${enc(q)}&fields=nextPageToken,files(${fields})&pageSize=1000&orderBy=createdTime&spaces=drive${t ? '&pageToken=' + enc(t) : ''}`); out.push(...j.files); t = j.nextPageToken; } while (t); return out; };
async function rootId() {
  if (S.root) try { const f = await api('GET', `/drive/v3/files/${S.root}?fields=id,trashed`); if (!f.trashed) return S.root; } catch (e) { if (e.status !== 404) throw e; }
  const l = await list_("appProperties has { key='writerroom' and value='root' } and trashed=false", 'id'); if (!l[0]) throw new Error("드라이브에 집필실 폴더가 없습니다. PC에서 먼저 '지금 맞추기'를 눌러 주세요"); S.root = l[0].id; await DB.set('root', S.root); return S.root;
}
async function walk(root) {
  const files = new Map(), dirs = {}; let level = [[root, '']];
  while (level.length) {
    const next = [], by = new Map(level), parts = []; for (let i = 0; i < level.length; i += 40) parts.push(level.slice(i, i + 40));
    await pool(parts, 4, async p => { for (const f of await list_(`(${p.map(([id]) => `'${id}' in parents`).join(' or ')}) and trashed=false`, 'id,name,mimeType,md5Checksum,modifiedTime,size,parents')) {
      if (f.name.includes('/') || f.name.includes('\\')) continue; const d = by.get(f.parents[0]), r = d ? d + '/' + f.name : f.name;
      if (f.mimeType === FOLDER) { if (wantDir(r)) { next.push([f.id, r]); dirs[r] ||= f.id; } } else if (wantFile(r) && f.md5Checksum) files.set(f.id, { path: r, md5: f.md5Checksum, at: Date.parse(f.modifiedTime), size: +f.size || 0 });
    } }); level = next;
  } return { files, dirs };
}
const mking = {}; async function mkdir(r) { if (!r) return S.root || rootId(); if (S.dirs[r]) return S.dirs[r]; return mking[r] ||= (async () => { const p = await mkdir(up(r)), f = await api('POST', '/drive/v3/files?fields=id', { name: base(r), mimeType: FOLDER, parents: [p] }); S.dirs[r] = f.id; await DB.set('dirs', S.dirs); return f.id; })().finally(() => delete mking[r]); }
const taken = r => [...S.files.values()].some(f => f.path === r);
const freePath = (dir, name, ext) => { let r = `${dir}/${name}${ext}`, i = 2; while (taken(r)) r = `${dir}/${name} (${i++})${ext}`; return r; };
async function newFile(path, text, dirty = true) { const r = { id: 'new-' + crypto.randomUUID(), path, text, md5: null, tmd5: null, dirty, at: Date.now(), size: 0, ver: 1 }; S.files.set(r.id, r); await DB.put(r); return r; }
const pulling = new Map();
function pull(rec) { // 드라이브 글을 받아 휴대폰에 둔다
  if (pulling.has(rec.id)) return pulling.get(rec.id);
  const p = (async () => { const want = rec.md5, t = decode(await api('GET', `/drive/v3/files/${rec.id}?alt=media`, undefined, undefined, true)); if (rec.dirty || !S.files.has(rec.id)) return rec; const was = rec.text; rec.text = t; rec.tmd5 = want; await DB.put(rec); if (was !== t) hooks.text(rec, was); return rec; })().finally(() => pulling.delete(rec.id)); pulling.set(rec.id, p); return p;
}
const stale = r => r.text === undefined || (!r.dirty && r.tmd5 !== r.md5);
async function push(rec) {
  const ver = rec.ver, text = rec.text, b = new TextEncoder().encode(text); let f;
  if (rec.id.startsWith('new-')) {
    const p = await mkdir(up(rec.path)), x = 'wr' + crypto.randomUUID().replace(/-/g, ''); f = await api('POST', '/upload/drive/v3/files?uploadType=multipart&fields=id,md5Checksum', new Blob([`--${x}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: base(rec.path), parents: [p], mimeType: 'text/plain' })}\r\n--${x}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n`, b, `\r\n--${x}--`]), `multipart/related; boundary=${x}`);
    const old = rec.id; S.files.delete(old); rec.id = f.id; S.files.set(f.id, rec); rec.md5 = rec.tmd5 = f.md5Checksum; if (rec.ver === ver) rec.dirty = false; await DB.put(rec); await DB.del(old); hooks.note(old, f.id);
  } else {
    let now; try { now = await api('GET', `/drive/v3/files/${rec.id}?fields=md5Checksum,trashed`); } catch (e) { if (e.status !== 404) throw e; now = { trashed: true }; }
    if (now.trashed || now.md5Checksum !== rec.md5) return false; // 그사이 바뀌었으면 다시 견준다
    f = await api('PATCH', `/upload/drive/v3/files/${rec.id}?uploadType=media&fields=id,md5Checksum`, b, 'text/plain; charset=UTF-8'); rec.md5 = rec.tmd5 = f.md5Checksum; rec.at = Date.now(); if (rec.ver === ver) rec.dirty = false; await DB.put(rec);
  } return true;
}
async function clash(rec, r) { // 휴대폰과 다른 기기에서 같은 글을 고쳤다. 둘 다 남긴다
  const t = decode(await api('GET', `/drive/v3/files/${rec.id}?alt=media`, undefined, undefined, true)); if (t === rec.text) { rec.md5 = rec.tmd5 = r.md5; rec.dirty = false; return DB.put(rec); }
  if (!rec.text.trim()) { const was = rec.text; rec.text = t; rec.md5 = rec.tmd5 = r.md5; rec.dirty = false; await DB.put(rec); return hooks.text(rec, was); }
  if (t.trim() && !/\/(작품 정보\.md|_순서\.json)$/.test(rec.path)) { const e = rec.path.match(EXT)[0]; await newFile(freePath(up(rec.path), base(rec.path).slice(0, -e.length) + ' (다른 기기)', e), t); hooks.gone(rec, 'clash'); }
  rec.md5 = r.md5; await DB.put(rec);
}
let running = null, again = false;
function sync(force) { if (running) { again ||= !!force; return running; } return running = (async () => { try { do { again = false; await once(force); } while (again); } catch (e) { say(e instanceof NeedLink ? 'link' : e instanceof Offline ? 'off' : 'err', e.message); } finally { running = null; } })(); }
async function once(force) {
  if (!link) return; const dirty = () => [...S.files.values()].filter(r => r.dirty); if (!navigator.onLine) throw new Offline(dirty().length ? '인터넷이 되면 올립니다' : '인터넷 없이 보는 중');
  if (!force && S.token && !dirty().length) { const j = await api('GET', `/drive/v3/changes?pageToken=${enc(S.token)}&fields=newStartPageToken,nextPageToken,changes(fileId)&pageSize=100`); if (!j.changes.length && !j.nextPageToken) { say('ok'); return; } }
  say('busy');
  // 쓰던 글만 바뀐 때는 전체를 훑지 않고 그 글만 올린다
  if (!force && S.token && dirty().every(r => !r.id.startsWith('new-'))) { let all = true; for (const r of dirty()) if (!await push(r)) all = false; if (all) { const j = await api('GET', `/drive/v3/changes?pageToken=${enc(S.token)}&fields=newStartPageToken,nextPageToken,changes(fileId,file(md5Checksum,trashed))&pageSize=100`); if (!j.nextPageToken && j.changes.every(c => { const r = S.files.get(c.fileId); return r && c.file && !c.file.trashed && c.file.md5Checksum === r.md5; })) { S.token = j.newStartPageToken || S.token; await DB.set('token', S.token); hooks.list(); say('ok'); return; } } }
  const token = (await api('GET', '/drive/v3/changes/startPageToken?fields=startPageToken')).startPageToken, root = await rootId(), R = await walk(root); S.dirs = R.dirs; const puts = [];
  for (const rec of [...S.files.values()]) {
    if (rec.id.startsWith('new-')) continue; const r = R.files.get(rec.id);
    if (!r) { S.files.delete(rec.id); await DB.del(rec.id); if (rec.dirty && rec.text?.trim()) { const n = await newFile(freePath(up(rec.path), base(rec.path).replace(EXT, ''), rec.path.match(EXT)?.[0] || '.txt'), rec.text); hooks.note(rec.id, n.id); } else hooks.gone(rec, 'gone'); continue; }
    let ch = rec.path !== r.path || rec.size !== r.size || (!rec.dirty && rec.at !== r.at); rec.path = r.path; rec.size = r.size; if (!rec.dirty) rec.at = r.at;
    if (rec.md5 !== r.md5) { if (rec.dirty) { await clash(rec, r); ch = true; } else { rec.md5 = r.md5; ch = true; } } if (ch) puts.push(rec);
  }
  for (const [id, r] of R.files) if (!S.files.has(id)) { const rec = { id, ...r, dirty: false, ver: 0, tmd5: null }; S.files.set(id, rec); puts.push(rec); }
  await DB.many(puts); await DB.set('dirs', S.dirs); hooks.list();
  for (const r of dirty()) if (!await push(r)) again = true;
  // 정보와 순서, 이미 받아 둔 글을 새것으로
  const need = [...S.files.values()].filter(r => stale(r) && !r.dirty && (/\/(작품 정보\.md|_순서\.json)$|^_설정\.json$/.test(r.path) || r.text !== undefined || r.path.startsWith(S.keep + '/'))); let k = 0;
  await pool(need, 6, async r => { await pull(r); if (++k % 12 === 0) { hooks.list(); say('busy', `${k}/${need.length}`); } });
  S.token = token; await DB.set('token', token); await DB.set('at', Date.now()); hooks.list(); say('ok');
}
