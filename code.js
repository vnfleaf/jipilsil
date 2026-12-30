// 연결 코드: 휴대폰의 연결 정보를 12자리 숫자로 잠근 것. 숫자를 모르면 열 수 없다. 서버를 거치지 않는다
const CODE = (() => {
  const u8 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const key = async (pin, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 1000000 }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const rnd = n => crypto.getRandomValues(new Uint8Array(n)), MIN = 30, check = k => { if (!k?.i || !k.t) throw 0; return k; };
  return { MIN,
    async make(link) { let pin = ''; while (pin.length < 12) for (const x of rnd(24)) if (x < 250 && pin.length < 12) pin += x % 10; const salt = rnd(16), iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pin, salt), new TextEncoder().encode(JSON.stringify({ ...link, x: Date.now() + MIN * 60000 })))); return { pin, url: new URL('./', location).href.replace(/pc\/$/, '') + '#c=' + b64(new Uint8Array([...salt, ...iv, ...c])) }; },
    kind: t => /#k=/.test(t) ? 'k' : /#c=/.test(t) ? 'c' : null,
    plain(t) { try { return check(JSON.parse(new TextDecoder().decode(u8(t.slice(t.indexOf('#k=') + 3).trim())))); } catch { throw new Error('연결 주소가 아니거나 잘렸습니다. 다시 만들어 주세요'); } },
    async open(t, pin) { let b; try { b = u8(t.slice(t.indexOf('#c=') + 3).trim()); if (b.length < 60) throw 0; } catch { throw new Error('연결 주소가 잘렸습니다. 휴대폰에서 다시 보내 주세요'); } let k; try { k = check(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await key(pin.replace(/\D/g, ''), b.slice(0, 16)), b.slice(28))))); } catch { throw new Error('숫자가 맞지 않습니다. 휴대폰 화면의 12자리를 다시 확인해 주세요'); } if (k.x < Date.now()) throw new Error(`만든 지 ${MIN}분이 지난 코드입니다. 휴대폰에서 새로 만들어 주세요`); delete k.x; return k; }
  };
})();
