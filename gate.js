// The lock in front of the published terminal. The files in d/, s/ and c/ are encrypted; only the passcode opens them.
'use strict';
(async () => {
  const $ = id => document.getElementById(id), form = $('gf'), say = (t, bad) => { $('gs').textContent = t; $('gs').className = bad ? 'bad' : ''; }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const store = (mode, fn) => new Promise((ok, no) => { const r = indexedDB.open('market-terminal', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('k', mode), q = fn(t.objectStore('k')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => no(t.error); }; });
  let key, meta; const lane = { lag: 30e3, have: 0, asked: new Set(), got: null }, getMeta = async () => { const r = await fetch('meta.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('offline'); return r.json(); };
  const unlock = async (bytes, name) => { const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: new TextEncoder().encode(name) }, key, bytes.subarray(12)); return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); };
  /** Fetches one encrypted file and returns its text. The number after ? changes only when the file does. */
  const file = async name => { const r = await fetch(name + '?v=' + (meta.files[name] || meta.at)); if (!r.ok) throw new Error('missing ' + name); return unlock(new Uint8Array(await r.arrayBuffer()), name); };
  const works = async () => { try { return await unlock(un64(meta.check), 'check') === 'ok'; } catch { return false; } };
  const start = async () => {
    say('Opening…'); const a = JSON.parse(await file('d/app.bin')), blob = s => URL.createObjectURL(new Blob([s], { type: 'text/javascript' })), at = f => new URL(f, location.href.split(/[?#]/)[0]).href, mine = meta.app;
    globalThis.MT_WEB = { world: blob(a.world.replace(/'\.\/three\.js[^']*'/, () => JSON.stringify(at('three.js'))).replace(/'\/land\.json'/, () => JSON.stringify(at('land.json')))), file, meta: () => meta,
      fresh: async () => { const m = await getMeta(); if (m.salt !== meta.salt || m.app !== mine) location.reload(); const moved = m.at !== meta.at || m.files['d/data.bin'] !== meta.files['d/data.bin']; meta = m; return moved; },
      /** The newest minute file, or the last one that arrived. Each name is asked for only once and not too early: GitHub remembers a “not found” for minutes. */
      live: async () => { const now = Date.now(), t = new Date(now + 19800e3), hm = t.getUTCHours() * 100 + t.getUTCMinutes(); if (!meta.live || t.getUTCDay() % 6 === 0 || hm < 915 || hm > 1600) return lane.got; for (let i = 0, k = Math.floor((now - lane.lag) / 6e4); i < 4 && k > lane.have; i++, k--) { if (lane.asked.has(k)) continue; lane.asked.add(k); const r = await fetch(meta.live + 'm' + k + '.bin', { cache: 'no-store' }).catch(() => null); if (r?.ok) { lane.got = JSON.parse(await unlock(new Uint8Array(await r.arrayBuffer()), 'live.bin')); lane.have = k; lane.lag = i ? Math.min(75e3, lane.lag + 1e4) : Math.max(3e4, lane.lag - 5e3); return lane.got; } } return lane.got; }, // asks a little later only when the Mac is sending but slowly; a sleeping Mac changes nothing
      lock: async () => { try { await store('readwrite', s => s.clear()); } catch {} location.reload(); } };
    document.body.className = ''; document.body.innerHTML = a.body; for (const src of [a.local, a.more, a.app]) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = blob(src); s.onload = ok; s.onerror = no; document.body.append(s); });
  };
  if (!globalThis.crypto?.subtle || !globalThis.DecompressionStream) return say('This browser is too old. Update it, or use a current Chrome, Edge, Firefox or Safari.', true);
  try { meta = await getMeta(); } catch { return say('Could not load. Check your internet and reload.', true); }
  try { const k = await store('readonly', s => s.get('key')); if (k && k.salt === meta.salt) { key = k.key; if (await works()) return await start(); } } catch (e) { console.warn(e.message); }
  say(''); form.hidden = false; $('gp').focus();
  form.onsubmit = async e => { e.preventDefault(); $('gb').disabled = true; say('Checking…');
    try { const base = await crypto.subtle.importKey('raw', new TextEncoder().encode($('gp').value.normalize('NFC')), 'PBKDF2', false, ['deriveKey']); key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(meta.salt), iterations: meta.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      if (!await works()) { say('That passcode does not match.', true); $('gb').disabled = false; $('gp').select(); return; } if ($('gk').checked) { try { await store('readwrite', s => s.put({ salt: meta.salt, key }, 'key')); } catch {} } await start(); } catch (x) { console.error(x); say('Could not open. Reload and try again.', true); $('gb').disabled = false; } };
})();
