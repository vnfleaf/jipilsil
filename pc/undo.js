// 되돌리기 기록. 문서마다 따로 두고, 글자가 아니라 문장이나 한 번의 행동을 1단계로 묶는다
class Undo {
  constructor() { this.m = new Map(); }
  // 문서를 열 때. 안 보는 사이 내용이 바뀌었으면 그것도 1단계로 남긴다
  see(rel, text) { let h = this.m.get(rel); if (!h) h = { text, u: [], r: [], g: null }; this.m.delete(rel); this.m.set(rel, h); if (h.text !== text) this.put(rel, text); if (this.m.size > 60) this.m.delete(this.m.keys().next().value); }
  move(f) { this.m = new Map([...this.m].map(([k, h]) => [f(k), h])); }
  // 두 글의 다른 부분. 같은 글자가 이어질 때 헷갈리지 않게 커서 자리를 함께 본다
  static diff(a, b, caret = b.length) { const n = Math.min(a.length, b.length), lim = Math.min(n, Math.max(0, caret - Math.max(0, b.length - a.length))); let i = 0; while (i < lim && a[i] === b[i]) i++; let k = 0; while (k < n - i && a[a.length - 1 - k] === b[b.length - 1 - k]) k++; if (i === lim) while (i < n - k && a[i] === b[i]) i++; return { at: i, del: a.slice(i, a.length - k), ins: b.slice(i, b.length - k) }; }
  close(h) { const g = h.g; h.g = null; if (!g || g.base === h.text) return; h.u.push({ ...Undo.diff(g.base, h.text), once: g.kind === 'once' }); if (h.u.length > 300) h.u.shift(); }
  // 행동 1번(붙여넣기, 교정, 모두 바꾸기, 밖에서 고침)은 통째로 1단계
  put(rel, text) { const h = this.m.get(rel); if (!h) return this.see(rel, text); if (h.text === text) return; this.close(h); h.g = { base: h.text, kind: 'once' }; h.text = text; h.r = []; this.close(h); }
  type(rel, text, caret, how, data, now = Date.now()) {
    const h = this.m.get(rel); if (!h) return this.see(rel, text); if (h.text === text) return; const ime = how === 'insertCompositionText' || how === 'deleteCompositionText' || how === 'insertFromComposition';
    const kind = ime || how === 'insertLineBreak' || how === 'insertParagraph' || (how === 'insertText' && (data || '').length <= 2) ? 'type' : /^delete(Content|Word|SoftLine|HardLine)/.test(how || '') ? 'del' : null; if (!kind) return this.put(rel, text);
    const d = Undo.diff(h.text, text, caret), near = h.g && now - h.g.time < 3000 && (d.at === h.g.edge || d.at + d.del.length === h.g.edge); let g = h.g; h.r = [];
    if (kind === 'type') {
      if (near && g.kind === 'type' && (d.del ? ime : !Undo.stop(h.text.slice(Math.max(g.from, d.at - 8), d.at), d.ins[0]))) g.cut = null; else { this.close(h); g = h.g = { base: h.text, kind, from: d.at }; }
    } else if (near && g.kind === 'type' && d.at >= g.from) {
      // 쓰다가 오타 몇 글자를 지운 것은 그 문장에 포함한다. 많이 지우면 지우기 직전을 따로 남긴다
      g.cut ||= { text: h.text, n: 0 }; g.cut.n += d.del.length; if (g.cut.n > 4) { const was = g.cut.text; h.text = was; this.close(h); g = h.g = { base: was, kind: 'del' }; }
    } else if (!near || g.kind !== 'del') { this.close(h); g = h.g = { base: h.text, kind }; }
    h.text = text; g.time = now; g.edge = kind === 'type' ? caret : d.at + d.ins.length; g.auto = null; if (g.from > g.edge) g.from = g.edge;
  }
  // 자동으로 바꾼 부호. 쓰던 문장에 포함하되, 바로 되돌리면 친 그대로 돌아간다
  auto(rel, text, caret) { const h = this.m.get(rel); if (!h?.g || h.g.kind !== 'type') return this.put(rel, text); h.g.auto = [h.text, h.g.edge]; h.text = text; h.g.edge = caret; }
  // 글은 그대로이고 커서만 닫는 따옴표를 넘어갔을 때
  skip(rel, caret) { const g = this.m.get(rel)?.g; if (g?.kind === 'type') { g.edge = caret; g.time = Date.now(); } }
  // 문장이 끝난 뒤 새 글자가 오면 거기서 끊는다
  static stop(t, c) { if (/\n[ \t]*$/.test(t)) return !/\s/.test(c); if (!/[.!?…。][."'”’」』)\]!?…]*[ \t]*$/.test(t)) return false; if (/[ \t]$/.test(t)) return !/\s/.test(c); return !/[\s.!?…"'”’」』)\]]/.test(c) && !(/\d\.$/.test(t) && /\d/.test(c)); }
  go(rel, back) {
    const h = this.m.get(rel); if (!h) return null; if (back && h.g?.auto) { const [t, c] = h.g.auto; h.r.push(Undo.diff(t, h.text)); h.text = t; this.close(h); return { text: t, at: c, caret: c }; } this.close(h); const e = (back ? h.u : h.r).pop(); if (!e) return null; (back ? h.r : h.u).push(e); const [out, put] = back ? [e.ins, e.del] : [e.del, e.ins];
    h.text = h.text.slice(0, e.at) + put + h.text.slice(e.at + out.length); return { text: h.text, at: e.at, caret: e.at + put.length, once: e.once };
  }
}
if (typeof module !== 'undefined') module.exports = { Undo };
