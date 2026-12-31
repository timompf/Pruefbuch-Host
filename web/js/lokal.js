// BMA Servicebuch – Zugangswert der Android-App (seit 1.5.2). Die App lädt die Oberfläche mit „#lk=<Wert>“; der Dienst auf dem Handy beantwortet
// /api/ und /geraet/ nur mit diesem Wert (andere Apps erreichen 127.0.0.1 ebenfalls, kennen ihn aber nicht).
// Danach beginnt die App immer mit „Mein Bereich“ (30.12.2026; „#/“ wäre die Übersicht). Klassisches Skript: läuft vor app.js.
(() => {
  let lk = '';
  const m = location.hash.match(/^#lk=([A-Za-z0-9_-]+)/);
  if (m) { lk = m[1]; try { sessionStorage.setItem('sb-lk', lk); } catch (e) { /* ohne Speicher: nur bis zum Neuladen */ } history.replaceState(null, '', location.pathname + location.search + '#/mein'); }
  else { try { lk = sessionStorage.getItem('sb-lk') || ''; } catch (e) { lk = ''; } }
  if (!lk) return;
  const f = window.fetch.bind(window);
  window.fetch = (u, o = {}) => {
    const url = new URL(typeof u === 'string' ? u : u instanceof URL ? u.href : u.url, location.href);
    if (url.origin === location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/geraet/'))) {
      const h = new Headers(o.headers || (typeof u === 'string' ? undefined : u.headers)); h.set('X-SB-Lokal', lk); o = { ...o, headers: h };
    }
    return f(u, o);
  };
})();
