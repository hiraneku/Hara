/* Transport WebDAV N6 (Gelombang 4: mendukung CapacitorHttp di Android WebView agar bebas CORS).
   Endpoint berupa URL file, semua permintaan tulis bersyarat dengan ETag agar perangkat
   lain tidak tertimpa diam-diam. Kredensial hanya dipakai selama permintaan dan tidak disimpan. */

export function validasiEndpointWebdav(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch { throw new Error('URL WebDAV tidak valid.'); }
  const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && localhost)) throw new Error('WebDAV harus memakai HTTPS (HTTP hanya di localhost).');
  if (u.username || u.password || u.search || u.hash) throw new Error('URL endpoint tidak boleh berisi kredensial, kueri, atau fragmen.');
  return u.href.replace(/\/$/, '');
}

function authHeader(kredensial) {
  if (!kredensial) return {};
  const raw = `${String(kredensial.username || '')}:${String(kredensial.password || '')}`;
  const bytes = new TextEncoder().encode(raw);
  let biner = ''; for (const b of bytes) biner += String.fromCharCode(b);
  return { Authorization: `Basic ${btoa(biner)}` };
}

function ambilHeaderInsensitive(headers, nama) {
  if (!headers) return null;
  if (typeof headers.get === 'function') return headers.get(nama) || null;
  const target = nama.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v == null ? null : String(v);
  }
  return null;
}

/** Deteksi plugin CapacitorHttp native (Android/iOS) untuk melewati CORS WebView. */
function ambilCapacitorHttp() {
  const cap = globalThis.Capacitor;
  const http = cap && cap.Plugins && cap.Plugins.CapacitorHttp;
  return (http && typeof http.request === 'function') ? http : null;
}

/** Laporkan transport yang aktif dipakai ('capacitor-http' atau 'fetch'). */
export function transportWebdavAktif(fetchFn) {
  if (fetchFn && fetchFn !== globalThis.fetch) return 'custom-fetch';
  return ambilCapacitorHttp() ? 'capacitor-http' : 'fetch';
}

async function kirimHttp(url, { method, headers, body }, fetchFn) {
  const pakaiCap = (!fetchFn || fetchFn === globalThis.fetch) && ambilCapacitorHttp();
  if (pakaiCap) {
    const res = await pakaiCap.request({
      url,
      method,
      headers,
      ...(body !== undefined ? { data: body } : {}),
    });
    const status = Number(res?.status) || 0;
    return {
      status,
      ok: status >= 200 && status < 300,
      etag: ambilHeaderInsensitive(res?.headers, 'ETag'),
      json: async () => {
        if (typeof res?.data === 'string') return JSON.parse(res.data);
        if (res?.data && typeof res.data === 'object') return res.data;
        throw new Error('Data kosong');
      },
    };
  }
  const fn = fetchFn || globalThis.fetch;
  const res = await fn(url, { method, headers, ...(body !== undefined ? { body } : {}), cache: 'no-store' });
  return {
    status: res.status,
    ok: !!res.ok,
    etag: ambilHeaderInsensitive(res.headers, 'ETag'),
    json: () => res.json(),
  };
}

export async function bacaWebdav(endpoint, kredensial, fetchFn = globalThis.fetch) {
  const url = validasiEndpointWebdav(endpoint);
  const res = await kirimHttp(url, {
    method: 'GET',
    headers: { Accept: 'application/json', ...authHeader(kredensial) },
  }, fetchFn);
  if (res.status === 404) return { ada: false, etag: null, envelope: null };
  if (!res.ok) throw new Error(`WebDAV gagal membaca data (HTTP ${res.status}).`);
  let envelope;
  try { envelope = await res.json(); } catch { throw new Error('Data WebDAV bukan JSON yang valid.'); }
  return { ada: true, etag: res.etag, envelope };
}

export async function tulisWebdav(endpoint, kredensial, envelope, etag = null, fetchFn = globalThis.fetch) {
  const url = validasiEndpointWebdav(endpoint);
  const headers = { 'Content-Type': 'application/json', ...authHeader(kredensial) };
  headers[etag ? 'If-Match' : 'If-None-Match'] = etag || '*';
  const res = await kirimHttp(url, {
    method: 'PUT',
    headers,
    body: JSON.stringify(envelope),
  }, fetchFn);
  if (res.status === 409 || res.status === 412) return { konflik: true, etag: res.etag };
  if (!res.ok) throw new Error(`WebDAV gagal menulis data (HTTP ${res.status}).`);
  return { konflik: false, etag: res.etag };
}
