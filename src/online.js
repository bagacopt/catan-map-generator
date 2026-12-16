// Online storage for custom maps (Supabase). A custom map's full code is saved
// once and gets a short code such as "C-k3mx9a"; anyone can load it with that.
// The key below is Supabase's "publishable" key: it is meant to be public and
// can only call the two functions save_map and get_map (see supabase/maps.sql).
// Where the server can't be reached (offline, or a host that blocks it), the
// page keeps showing the full code instead.

const URL = import.meta.env?.VITE_SUPABASE_URL || 'https://zbdtqcywshyxgttumzov.supabase.co';
const KEY = import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_Tn2I9ya4ID_ObzDksfgGzQ_kZWzLPqR';

export const SHORT = /^C-([a-z0-9]{6})$/i;
export const isShort = (s) => SHORT.test(String(s).trim());

async function rpc(fn, args) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify(args),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`server said ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Full code -> short code ("C-xxxxxx"). The same map always gets the same short code.
const cache = new Map();
export async function shortCodeFor(fullCode) {
  if (!cache.has(fullCode)) {
    const p = rpc('save_map', { map_code: fullCode }).then((id) => {
      if (typeof id !== 'string' || !/^[a-z0-9]{6}$/.test(id)) throw new Error('bad answer');
      return `C-${id}`;
    });
    cache.set(fullCode, p);
    p.catch(() => cache.delete(fullCode));
  }
  return cache.get(fullCode);
}

// Short code -> full code, or null if no map has that code.
export async function fullCodeFor(shortCode) {
  const m = SHORT.exec(String(shortCode).trim());
  if (!m) return null;
  const code = await rpc('get_map', { map_id: m[1].toLowerCase() });
  return typeof code === 'string' ? code : null;
}
