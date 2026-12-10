/* Diaframe · funzioni comuni del sito: cifratura, dati, sessione. */
(function (g) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const norm = u => String(u || '').trim().toLowerCase();
  async function uid(u) { const h = await crypto.subtle.digest('SHA-256', enc.encode('diaframe:' + norm(u))); return 'u_' + [...new Uint8Array(h)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function pwKey(pw, salt) { const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function seal(key, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) }; }
  async function unseal(key, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct))); }
  async function wrapK(K, pw) { const salt = crypto.getRandomValues(new Uint8Array(16)); return { salt: b64(salt), ...(await seal(await pwKey(pw, salt), K)) }; }
  async function unwrapK(o, pw) { return unseal(await pwKey(pw, unb64(o.salt)), o); }
  async function sealJSON(K, obj) { return seal(await aes(K), enc.encode(JSON.stringify(obj))); }
  async function openJSON(K, o) { return JSON.parse(dec.decode(await unseal(await aes(K), o))); }
  const BASE = (() => { const p = location.pathname; const i = p.indexOf('/app/'); return i >= 0 ? p.slice(0, i + 1) : p.replace(/[^/]*$/, ''); })();
  async function data(name) { const r = await fetch(BASE + 'data/' + name + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('missing'); return r.json(); }
  async function login(u, p) { const U = await data('utenti.json'); const e = U[await uid(u)]; if (!e) throw new Error('cred'); const K = await unwrapK(e, p); return K; }
  const SK = 'diaframe-k';
  const session = {
    get() { try { const v = localStorage.getItem(SK) || sessionStorage.getItem(SK); return v ? unb64(v) : null; } catch (e) { return null; } },
    set(K, ricorda) { try { (ricorda ? localStorage : sessionStorage).setItem(SK, b64(K)); } catch (e) {} },
    clear() { try { localStorage.removeItem(SK); sessionStorage.removeItem(SK); } catch (e) {} }
  };
  g.DF = { b64, unb64, norm, uid, wrapK, unwrapK, sealJSON, openJSON, data, login, session, BASE, enc, dec };
})(window);
