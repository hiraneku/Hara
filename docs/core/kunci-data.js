/**
 * Kunci data catatan terkunci (MB3 · K17 + Gelombang 4).
 *
 * Model:
 *  - Setiap perangkat/catatan memakai KUNCI DATA (DEK) acak 256-bit (AES-GCM-256).
 *  - Mode perangkat (WebAuthn PRF, `kunci-perangkat.js`): DEK dibungkus oleh kunci
 *    pembungkus autentikator perangkat (`bungkusKunciData` / `bukaKunciData`).
 *  - Mode PIN + Recovery Key (Gelombang 4): DEK dibungkus dua kali secara terpisah
 *    menggunakan PBKDF2-SHA256 (`pinWrap` & `recWrap`), sehingga ganti PIN tidak
 *    merusak Recovery Key dan lupa PIN dapat dipulihkan tanpa backdoor.
 *  - Rate limit eksponensial percobaan PIN salah di localStorage.
 */

export const FORMAT_KUNCI = 'AES-GCM-256';
export const ITERASI_CATATAN = 120000;

const KUNCI_RL = 'hara.v1.kunci.rl';
const ALFABET_REC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; /* tanpa 0/O/1/I */

const enc = new TextEncoder();
const dec = new TextDecoder();
const cr = () => globalThis.crypto;

export function kebase64(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return globalThis.btoa(s);
}
export function daribase64(str) {
  const s = globalThis.atob(String(str));
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

export function cryptoTersedia() {
  return !!(cr() && cr().subtle && typeof cr().getRandomValues === 'function');
}

/** Kunci AES-GCM 256-bit dari 32 byte mentah (dipakai untuk pembungkus & data). */
export async function kunciDariBytes(bytes, { extractable = false } = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) {
    throw new Error('kunci harus 32 byte');
  }
  return cr().subtle.importKey('raw', bytes, { name: 'AES-GCM' }, extractable, ['encrypt', 'decrypt']);
}

/** Kunci data acak baru (32 byte). Mengembalikan bytes mentah. */
export function buatKunciDataBytes() {
  return cr().getRandomValues(new Uint8Array(32));
}

/* ── bungkus / buka kunci data (MB3 WebAuthn PRF) ── */

/** Membungkus bytes kunci data dengan kunci pembungkus (CryptoKey AES-GCM). */
export async function bungkusKunciData(kunciDataBytes, kunciPembungkus) {
  const iv = cr().getRandomValues(new Uint8Array(12));
  const data = await cr().subtle.encrypt({ name: 'AES-GCM', iv }, kunciPembungkus, kunciDataBytes);
  return { v: 1, alg: FORMAT_KUNCI, iv: kebase64(iv), data: kebase64(data) };
}

/** Membuka bungkus. Kunci pembungkus salah atau paket dirusak → error. */
export async function bukaKunciData(paket, kunciPembungkus) {
  if (!paket || paket.v !== 1 || paket.alg !== FORMAT_KUNCI) throw new Error('format kunci tidak dikenal');
  try {
    const plain = await cr().subtle.decrypt(
      { name: 'AES-GCM', iv: daribase64(paket.iv) }, kunciPembungkus, daribase64(paket.data));
    const bytes = new Uint8Array(plain);
    if (bytes.length !== 32) throw new Error('panjang kunci tidak valid');
    return bytes;
  } catch (e) {
    throw new Error('kunci perangkat tidak cocok atau data rusak');
  }
}

/* ── segel / buka isi catatan (MB3) ── */

/** Menyegel objek (mis. { title, blocks }) dengan kunci data. Mengembalikan paket JSON-able. */
export async function segelCatatan(objek, kunciData) {
  const iv = cr().getRandomValues(new Uint8Array(12));
  const data = await cr().subtle.encrypt({ name: 'AES-GCM', iv }, kunciData, enc.encode(JSON.stringify(objek)));
  return { v: 1, alg: FORMAT_KUNCI, iv: kebase64(iv), data: kebase64(data) };
}

/** Membuka segel catatan. Kunci salah atau data dirusak → error. */
export async function bukaCatatanSegel(paket, kunciData) {
  if (!paket || paket.v !== 1 || paket.alg !== FORMAT_KUNCI) throw new Error('format segel tidak dikenal');
  try {
    const plain = await cr().subtle.decrypt(
      { name: 'AES-GCM', iv: daribase64(paket.iv) }, kunciData, daribase64(paket.data));
    return JSON.parse(dec.decode(plain));
  } catch (e) {
    throw new Error('segel tidak bisa dibuka');
  }
}

/* ════════ GELOMBANG 4: BRANKAS CATATAN PIN + RECOVERY KEY (PBKDF2-SHA256) ════════ */

/** Buat Recovery Key acak kriptografis berformat HARA-XXXX-XXXX-XXXX-XXXX (~80 bit entropi). */
export function buatRecoveryKey() {
  const bytes = new Uint8Array(16);
  if (cr() && typeof cr().getRandomValues === 'function') {
    cr().getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = (Math.random() * 256) | 0;
  }
  const grup = [];
  for (let g = 0; g < 4; g++) {
    let s = '';
    for (let j = 0; j < 4; j++) {
      s += ALFABET_REC[bytes[g * 4 + j] % ALFABET_REC.length];
    }
    grup.push(s);
  }
  return 'HARA-' + grup.join('-');
}

/** Normalisasi input Recovery Key pengguna (abaikan spasi, tanda hubung, kapitalisasi). */
export function normalisasiRecoveryKey(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

async function turunkanKunci(rahasia, salt, iterasi = ITERASI_CATATAN) {
  const bahan = await cr().subtle.importKey('raw', enc.encode(String(rahasia)), 'PBKDF2', false, ['deriveKey']);
  return cr().subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: iterasi, hash: 'SHA-256' },
    bahan,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function bungkusBytesDenganRahasia(plainBytes, rahasia, iterasi = ITERASI_CATATAN) {
  const salt = cr().getRandomValues(new Uint8Array(16));
  const iv = cr().getRandomValues(new Uint8Array(12));
  const key = await turunkanKunci(rahasia, salt, iterasi);
  const cipher = await cr().subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);
  return {
    v: 1,
    alg: FORMAT_KUNCI,
    kdf: 'PBKDF2-SHA256',
    iterasi,
    salt: kebase64(salt),
    iv: kebase64(iv),
    data: kebase64(cipher),
  };
}

async function bukaBytesDenganRahasia(paket, rahasia) {
  if (!paket || paket.v !== 1 || paket.alg !== FORMAT_KUNCI || paket.kdf !== 'PBKDF2-SHA256') {
    throw new Error('Format paket enkripsi catatan tidak dikenal');
  }
  const iter = Number(paket.iterasi);
  if (!Number.isInteger(iter) || iter < 1 || iter > 5000000) {
    throw new Error('Iterasi PBKDF2 tidak valid');
  }
  try {
    const key = await turunkanKunci(rahasia, daribase64(paket.salt), iter);
    const plain = await cr().subtle.decrypt({ name: 'AES-GCM', iv: daribase64(paket.iv) }, key, daribase64(paket.data));
    return new Uint8Array(plain);
  } catch {
    throw new Error('Kunci salah atau data catatan rusak');
  }
}

/** Ekstrak bagian sensitif catatan yang dienkripsi. */
export function ekstrakPayloadSensitif(note) {
  if (!note || typeof note !== 'object') return null;
  return {
    title: String(note.title || ''),
    blocks: Array.isArray(note.blocks) ? note.blocks : [],
    props: Array.isArray(note.props) ? note.props : [],
    tags: Array.isArray(note.tags) ? note.tags : [],
    tagsManual: Array.isArray(note.tagsManual) ? note.tagsManual : [],
    cover: note.cover || null,
    stickers: Array.isArray(note.stickers) ? note.stickers : [],
  };
}

/** Enkripsi payload catatan dengan DEK acak 256-bit, dibungkus PIN dan (opsional) Recovery Key. */
export async function bungkusCatatanTerenkripsi(note, pin, recoveryKey = null, opsi = {}) {
  if (!cryptoTersedia()) throw new Error('WebCrypto tidak tersedia');
  if (!pin) throw new Error('PIN tidak boleh kosong');
  const iterasi = Number.isInteger(opsi.iterasi) && opsi.iterasi >= 1 ? opsi.iterasi : ITERASI_CATATAN;
  const dekBytes = buatKunciDataBytes();
  const dekKey = await kunciDariBytes(dekBytes);
  const segel = await segelCatatan(ekstrakPayloadSensitif(note), dekKey);

  const pinWrap = await bungkusBytesDenganRahasia(dekBytes, String(pin), iterasi);
  const recWrap = recoveryKey
    ? await bungkusBytesDenganRahasia(dekBytes, normalisasiRecoveryKey(recoveryKey), iterasi)
    : null;

  return {
    v: 2,
    alg: FORMAT_KUNCI,
    iv: segel.iv,
    data: segel.data,
    pinWrap,
    recWrap,
  };
}

/** Dekripsi brankas catatan dengan PIN atau Recovery Key. */
export async function bukaCatatanTerenkripsi(vault, rahasia, jenis = 'pin') {
  if (!cryptoTersedia()) throw new Error('WebCrypto tidak tersedia');
  if (!vault || vault.v !== 2 || vault.alg !== FORMAT_KUNCI) {
    throw new Error('Format brankas catatan tidak dikenal');
  }
  const slot = jenis === 'recovery' ? vault.recWrap : vault.pinWrap;
  if (!slot) throw new Error(jenis === 'recovery' ? 'Recovery Key tidak terdaftar' : 'Slot PIN hilang');
  const kunciMasuk = jenis === 'recovery' ? normalisasiRecoveryKey(rahasia) : String(rahasia || '');
  const dekBytes = await bukaBytesDenganRahasia(slot, kunciMasuk);
  const dekKey = await kunciDariBytes(dekBytes);
  return bukaCatatanSegel({ v: 1, alg: FORMAT_KUNCI, iv: vault.iv, data: vault.data }, dekKey);
}

/** Perbarui ciphertext payload brankas memakai PIN saat catatan disimpan kembali. */
export async function perbaruiCipherCatatan(vaultLama, note, pin, opsi = {}) {
  if (!vaultLama || vaultLama.v !== 2 || !vaultLama.pinWrap) {
    return bungkusCatatanTerenkripsi(note, pin, null, opsi);
  }
  const dekBytes = await bukaBytesDenganRahasia(vaultLama.pinWrap, String(pin));
  const dekKey = await kunciDariBytes(dekBytes);
  const segel = await segelCatatan(ekstrakPayloadSensitif(note), dekKey);
  return {
    ...vaultLama,
    iv: segel.iv,
    data: segel.data,
  };
}

/** Ganti PIN pada brankas (dari PIN lama atau Recovery Key) tanpa merusak `recWrap`. */
export async function gantiPinVault(vault, rahasiaLama, pinBaru, jenisLama = 'pin', opsi = {}) {
  if (!vault || vault.v !== 2) throw new Error('Brankas tidak valid');
  const iterasi = Number.isInteger(opsi.iterasi) && opsi.iterasi >= 1 ? opsi.iterasi : ITERASI_CATATAN;
  const slot = jenisLama === 'recovery' ? vault.recWrap : vault.pinWrap;
  const kunciMasuk = jenisLama === 'recovery' ? normalisasiRecoveryKey(rahasiaLama) : String(rahasiaLama || '');
  const dekBytes = await bukaBytesDenganRahasia(slot, kunciMasuk);
  const pinWrapBaru = await bungkusBytesDenganRahasia(dekBytes, String(pinBaru), iterasi);
  return { ...vault, pinWrap: pinWrapBaru };
}

/* ════════ RATE LIMIT / BACKOFF PERCOBAAN PIN SALAH ════════
   3 salah → 15 dtk, 4 salah → 30 dtk, 5 salah → 60 dtk, 6+ salah → 120..300 dtk. */

function bacaRl() {
  try {
    const raw = localStorage.getItem(KUNCI_RL);
    const o = raw ? JSON.parse(raw) : {};
    return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  } catch { return {}; }
}

function tulisRl(o) {
  try { localStorage.setItem(KUNCI_RL, JSON.stringify(o)); } catch {}
}

/** Hitung sisa waktu tunggu (ms) jika catatan sedang dalam masa jeda percobaan PIN. */
export function cekTerkunciSementara(id, sekarang = Date.now()) {
  if (!id) return { terkunci: false, sisaMs: 0, gagal: 0 };
  const entri = bacaRl()[String(id)];
  if (!entri) return { terkunci: false, sisaMs: 0, gagal: 0 };
  const sisaMs = Math.max(0, (Number(entri.sampai) || 0) - sekarang);
  return { terkunci: sisaMs > 0, sisaMs, gagal: Number(entri.gagal) || 0 };
}

/** Catat satu percobaan PIN gagal dan hitung jeda backoff eksponensial bila >= 3 kali. */
export function catatGagalPin(id, sekarang = Date.now()) {
  if (!id) return { terkunci: false, sisaMs: 0, gagal: 0 };
  const peta = bacaRl();
  const prev = peta[String(id)] || { gagal: 0, sampai: 0 };
  const gagal = (Number(prev.gagal) || 0) + 1;
  let jedaMs = 0;
  if (gagal >= 3) {
    jedaMs = Math.min(300000, 15000 * Math.pow(2, gagal - 3));
  }
  const sampai = jedaMs ? sekarang + jedaMs : 0;
  peta[String(id)] = { gagal, sampai };
  tulisRl(peta);
  return { terkunci: jedaMs > 0, sisaMs: jedaMs, gagal };
}

/** Hapus catatan kegagalan PIN setelah berhasil membuka kunci. */
export function resetGagalPin(id) {
  if (!id) return;
  const peta = bacaRl();
  if (!(String(id) in peta)) return;
  delete peta[String(id)];
  tulisRl(peta);
}
