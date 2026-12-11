/* Helper tunggal gulir halaman (Gelombang 5).
   Seluruh aplikasi memakai satu scroll container native (document / window)
   sehingga Android WebView tidak terjebak nested overflow-y + overscroll-behavior.
   Helper tetap menyinkronkan #wrap.scrollTop agar tes jsdom lama tetap kompatibel. */

export function bacaGulir() {
  const winY = (typeof window !== 'undefined' && typeof window.scrollY === 'number')
    ? window.scrollY : 0;
  const docY = (typeof document !== 'undefined' && document.documentElement)
    ? (document.documentElement.scrollTop || 0) : 0;
  const bodyY = (typeof document !== 'undefined' && document.body)
    ? (document.body.scrollTop || 0) : 0;
  const wrap = (typeof document !== 'undefined') ? document.getElementById('wrap') : null;
  const wrapY = wrap ? (wrap.scrollTop || 0) : 0;
  return Math.max(0, winY, docY, bodyY, wrapY);
}

export function aturGulir(y = 0) {
  const target = Math.max(0, Number(y) || 0);
  if (typeof document !== 'undefined') {
    const wrap = document.getElementById('wrap');
    if (wrap) wrap.scrollTop = target;
    if (document.documentElement) document.documentElement.scrollTop = target;
    if (document.body) document.body.scrollTop = target;
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
    if (!isJsdom) {
      try { window.scrollTo(0, target); } catch {}
    }
  }
}

export function pasangPantauGulir(fn) {
  if (typeof fn !== 'function') return () => {};
  const wrap = (typeof document !== 'undefined') ? document.getElementById('wrap') : null;
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', fn, { passive: true });
  }
  if (wrap) {
    wrap.addEventListener('scroll', fn, { passive: true });
  }
  return () => {
    if (typeof window !== 'undefined') window.removeEventListener('scroll', fn);
    if (wrap) wrap.removeEventListener('scroll', fn);
  };
}
