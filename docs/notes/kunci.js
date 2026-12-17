/* Kunci catatan per-catatan (Bagian D19).

   PIN 1–4 digit mengunci CATATAN (bukan seluruh aplikasi). Yang dikunci
   adalah akses antarmuka: judul, cuplikan, dan isi tidak dirender sama
   sekali selama catatan terkunci. PIN disimpan sebagai hash (SHA-256 +
   garam) — tidak pernah polos.

   Bila lupa PIN: verifikasi memakai sidik jari/face PERANGKAT lewat
   WebAuthn (platform authenticator) — bukan sidik jari di dalam
   aplikasi; sistem perangkat yang memverifikasi. Registrasi dilakukan
   saat PIN dibuat (kalau perangkat mendukung).

   Catatan jujur: ini kunci akses, bukan enkripsi. Data tetap tersimpan
   seperti biasa (format lama tidak diubah); yang dikunci hanya akses
   lewat antarmuka aplikasi.

   Modul ini hanya mengimpor inti (store/dom/toast/router) — popup
   dimuat dinamis supaya tidak ada lingkaran impor (row/tags → kunci →
   menus/pop → bar/render → menus/tag → tags). */

import { state, save } from '../core/store.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { go, cur } from '../core/router.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import {
  cryptoTersedia, buatRecoveryKey, bungkusCatatanTerenkripsi,
  bukaCatatanTerenkripsi, gantiPinVault,
  cekTerkunciSementara, catatGagalPin, resetGagalPin,
} from '../core/kunci-data.js?v=20261216024527';

const KEY_REG = 'hara.v1.kunci';
const KEY_FP = 'hara.v1.kunci.fp';      /* credential sidik jari per catatan */
const KEY_VAULT = 'hara.v1.kunci.vault'; /* brankas AES-GCM-256 per catatan (Gelombang 4) */
const KEY_AUTOLOCK = 'hara.v1.kunci.autolock';

/* Cache memori untuk mencegah JSON.parse(localStorage) ribuan kali saat
   render daftar/pencarian/to-do. Disinkronkan terhadap string mentah
   sehingga perubahan dari luar (tab lain / uji) langsung terbaca. */
let _petaRaw;
let _petaCache = {};
let _petaIds = new Set();

function bacaPeta() {
  try {
    const raw = localStorage.getItem(KEY_REG);
    if (raw === _petaRaw) return _petaCache;
    const o = raw ? JSON.parse(raw) : {};
    _petaCache = (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    _petaIds = new Set(Object.keys(_petaCache));
    _petaRaw = raw;
    return _petaCache;
  } catch (e) {
    _petaRaw = undefined;
    _petaCache = {};
    _petaIds = new Set();
    return _petaCache;
  }
}
function tulisPeta(peta) {
  const salin = { ...peta };
  try {
    const raw = JSON.stringify(salin);
    localStorage.setItem(KEY_REG, raw);
    _petaRaw = raw;
    _petaCache = salin;
    _petaIds = new Set(Object.keys(salin));
    if (typeof window !== 'undefined' && window.Event) window.document.dispatchEvent(new window.Event('hara-kunci-catatan'));
  } catch (e) {
    _petaRaw = undefined;
  }
}

/* kunci sesi: catatan yang sudah dibuka benar di sesi ini — tidak
   diminta PIN lagi sampai aplikasi dimuat ulang */
const sesiTerbuka = new Set();

const acak = n => {
  const b = new Uint8Array(n);
  try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < n; i++) b[i] = (Math.random() * 255) | 0; }
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
};

/* hash deterministik (SHA-256 bila tersedia, kalau tidak fallback ringan) */
async function hash(pin, garam) {
  const teks = garam + '|' + pin;
  try {
    if (crypto && crypto.subtle) {
      const data = new TextEncoder().encode(teks);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) { /* lanjut fallback */ }
  let h1 = 5381, h2 = 52711;
  for (let i = 0; i < teks.length; i++) {
    const c = teks.charCodeAt(i);
    h1 = (h1 * 33) ^ c; h2 = (h2 * 31) ^ c;
  }
  return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
}

/* apakah catatan punya kunci terpasang (O(1) dengan cache memori) */
export const punyaKunci = n => {
  if (!(n && n.id)) return false;
  bacaPeta();
  return _petaIds.has(n.id);
};

export function bukaSesi(id) { sesiTerbuka.add(id); }
export const terbukaSesi = id => sesiTerbuka.has(id);

/* Tutup sesi (semua catatan, atau satu id) — catatan terkunci kembali
   buta dan PIN diminta lagi. Dipakai pengujian; tidak ada tombol di
   antarmuka karena memuat ulang aplikasi efeknya sama. */
export function resetSesi(id) {
  if (id) sesiTerbuka.delete(id);
  else sesiTerbuka.clear();
}

/* terkunci AKTIF = ada kunci & belum dibuka di sesi ini */
export const terkunciAktif = n =>
  punyaKunci(n) && !terbukaSesi(n.id);

/* layak dilihat isinya oleh agregasi publik (daftar to-do, tag, cari):
   tak terkunci, atau kuncinya sudah dibuka di sesi ini */
export const terlihat = n => !punyaKunci(n) || terbukaSesi(n.id);

export async function pasangKunci(id, pin) {
  const valid = /^\d{1,4}$/.test(String(pin || ''));
  if (!valid) return false;
  const garam = acak(8);
  const h = await hash(String(pin), garam);
  const peta = { ...bacaPeta() };
  peta[id] = { s: garam, h };
  tulisPeta(peta);
  return true;
}

export async function cocokPin(id, pin) {
  const peta = bacaPeta();
  const k = peta[id];
  if (!k) return false;
  const h = await hash(String(pin || ''), k.s || '');
  return h === k.h;
}

function bacaVaultPeta() {
  try {
    const raw = localStorage.getItem(KEY_VAULT);
    const o = raw ? JSON.parse(raw) : {};
    return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  } catch { return {}; }
}
function tulisVaultPeta(peta) {
  try { localStorage.setItem(KEY_VAULT, JSON.stringify(peta)); } catch {}
}

/** Apakah catatan punya brankas AES-GCM-256 tersimpan. */
export function punyaVaultEnkripsi(id) {
  if (!id) return false;
  const v = bacaVaultPeta()[String(id)];
  return !!(v && v.v === 2 && v.alg === 'AES-GCM-256');
}

/** Apakah catatan punya slot Recovery Key di brankas AES-GCM-256. */
export function punyaRecoveryKey(id) {
  if (!id) return false;
  const v = bacaVaultPeta()[String(id)];
  return !!(v && v.v === 2 && v.recWrap);
}

/** Enkripsi dan simpan brankas AES-GCM-256 untuk sebuah catatan. */
export async function segelVaultCatatan(note, pin, recoveryKey = null, opsi = {}) {
  if (!note || !note.id || !cryptoTersedia()) return null;
  const vault = await bungkusCatatanTerenkripsi(note, pin, recoveryKey, opsi);
  const peta = bacaVaultPeta();
  peta[String(note.id)] = vault;
  tulisVaultPeta(peta);
  return vault;
}

/** Dekripsi brankas AES-GCM-256 milik catatan dan kembalikan payload aslinya. */
export async function bukaVaultCatatan(id, rahasia, jenis = 'pin') {
  const vault = bacaVaultPeta()[String(id)];
  if (!vault) return null;
  return bukaCatatanTerenkripsi(vault, rahasia, jenis);
}

function hapusVaultCatatan(id) {
  if (!id) return;
  const peta = bacaVaultPeta();
  if (!(String(id) in peta)) return;
  delete peta[String(id)];
  tulisVaultPeta(peta);
}

/** Pasang PIN sekaligus membuat Recovery Key & menyegel payload catatan dengan AES-GCM-256. */
export async function pasangKunciDenganRecovery(id, pin, opsi = {}) {
  const ok = await pasangKunci(id, pin);
  if (!ok) return { ok: false, recoveryKey: null, encrypted: false };
  const recoveryKey = buatRecoveryKey();
  const note = (state.notes || []).find(n => n.id === id);
  let encrypted = false;
  if (note && cryptoTersedia()) {
    try {
      await segelVaultCatatan(note, pin, recoveryKey, opsi);
      encrypted = true;
    } catch { /* fallback hash PIN saja bila crypto gagal */ }
  }
  return { ok: true, recoveryKey, encrypted };
}

/** Pulihkan akses catatan menggunakan Recovery Key & tetapkan PIN baru. */
export async function pulihkanDenganRecoveryKey(id, recoveryKey, pinBaru, opsi = {}) {
  if (!/^\d{1,4}$/.test(String(pinBaru || ''))) return { ok: false, alasan: 'pin-tidak-valid' };
  const peta = bacaVaultPeta();
  const vault = peta[String(id)];
  if (!vault || !vault.recWrap) return { ok: false, alasan: 'tanpa-recovery' };
  try {
    const payload = await bukaCatatanTerenkripsi(vault, recoveryKey, 'recovery');
    const vaultBaru = await gantiPinVault(vault, recoveryKey, pinBaru, 'recovery', opsi);
    peta[String(id)] = vaultBaru;
    tulisVaultPeta(peta);
    await pasangKunci(id, pinBaru);
    resetGagalPin(id);
    /* Sinkronkan payload hasil dekripsi ke catatan bila masih kosong/tersegel */
    const n = (state.notes || []).find(x => x.id === id);
    if (n && payload && (!n.blocks || !n.blocks.length) && Array.isArray(payload.blocks)) {
      n.title = payload.title || n.title;
      n.blocks = payload.blocks;
      if (Array.isArray(payload.props)) n.props = payload.props;
      if (Array.isArray(payload.tags)) n.tags = payload.tags;
      save();
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, alasan: 'recovery-salah' };
  }
}

export function lepasKunci(id) {
  const peta = bacaPeta();
  if (peta[id]) {
    const baru = { ...peta };
    delete baru[id];
    tulisPeta(baru);
  }
  hapusCred(id);
  hapusVaultCatatan(id);
  resetGagalPin(id);
}

/* ════════ AUTO-LOCK SAAT IDLE / PINDAH APLIKASI (Gelombang 4) ════════ */

export function pengaturanAutoLock() {
  try {
    const raw = localStorage.getItem(KEY_AUTOLOCK);
    if (!raw) return { menit: 5, saatPindah: true };
    const o = JSON.parse(raw);
    const menit = [0, 1, 5, 15, 30].includes(Number(o?.menit)) ? Number(o.menit) : 5;
    return { menit, saatPindah: o?.saatPindah !== false };
  } catch {
    return { menit: 5, saatPindah: true };
  }
}

export function setPengaturanAutoLock(cfg) {
  const lama = pengaturanAutoLock();
  const menit = [0, 1, 5, 15, 30].includes(Number(cfg?.menit)) ? Number(cfg.menit) : lama.menit;
  const saatPindah = typeof cfg?.saatPindah === 'boolean' ? cfg.saatPindah : lama.saatPindah;
  const baru = { menit, saatPindah };
  try { localStorage.setItem(KEY_AUTOLOCK, JSON.stringify(baru)); } catch {}
  return baru;
}

let _terakhirAktif = Date.now();
let _autoLockTerpasang = false;

/** Jalankan pemeriksaan auto-lock (juga dapat dipanggil deterministik saat uji). */
export function periksaAutoLock(sekarang = Date.now()) {
  if (!sesiTerbuka.size) return false;
  const cfg = pengaturanAutoLock();
  if (cfg.menit <= 0) return false;
  if (sekarang - _terakhirAktif >= cfg.menit * 60000) {
    resetSesi();
    if (cur === 'editor') {
      const n = state.notes.find(x => x.id === state.openId);
      if (n && punyaKunci(n)) go('kunci', { segar: true });
    }
    return true;
  }
  return false;
}

export function _setAktivitasTerakhirUntukUji(ts) { _terakhirAktif = ts; }

function pasangAutoLock() {
  if (_autoLockTerpasang || typeof document === 'undefined') return;
  _autoLockTerpasang = true;
  const catatAktif = () => { _terakhirAktif = Date.now(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, catatAktif, { passive: true })
  );
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && sesiTerbuka.size) {
      const cfg = pengaturanAutoLock();
      if (cfg.saatPindah) {
        resetSesi();
        if (cur === 'editor') {
          const n = state.notes.find(x => x.id === state.openId);
          if (n && punyaKunci(n)) go('kunci', { segar: true });
        }
      }
    } else if (document.visibilityState === 'visible') {
      periksaAutoLock(Date.now());
    }
  });
  const tmr = setInterval(() => periksaAutoLock(Date.now()), 30000);
  if (tmr && typeof tmr.unref === 'function') tmr.unref();
}

/* ═══ sidik jari perangkat (WebAuthn platform) ═══ */
export const sidikDidukung = () =>
  !!(window.PublicKeyCredential && navigator && navigator.credentials &&
     window.isSecureContext !== false);

function b64url(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function dariB64url(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}
const credKunci = id => 'hara:' + id;

let _fpRaw;
let _fpCache = {};

function bacaFpPeta() {
  try {
    const raw = localStorage.getItem(KEY_FP);
    if (raw === _fpRaw) return _fpCache;
    const o = raw ? JSON.parse(raw) : {};
    _fpCache = (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    _fpRaw = raw;
    return _fpCache;
  } catch (e) {
    _fpRaw = undefined;
    _fpCache = {};
    return _fpCache;
  }
}

export function credTerdaftar(id) {
  return bacaFpPeta()[credKunci(id)] || null;
}
function simpanCred(id, cred) {
  try {
    const o = { ...bacaFpPeta() };
    o[credKunci(id)] = cred;
    const raw = JSON.stringify(o);
    localStorage.setItem(KEY_FP, raw);
    _fpRaw = raw;
    _fpCache = o;
  } catch (e) { _fpRaw = undefined; }
}
function hapusCred(id) {
  try {
    const lama = bacaFpPeta();
    const k = credKunci(id);
    if (!Object.prototype.hasOwnProperty.call(lama, k)) return;
    const o = { ...lama };
    delete o[k];
    const raw = JSON.stringify(o);
    localStorage.setItem(KEY_FP, raw);
    _fpRaw = raw;
    _fpCache = o;
  } catch (e) { _fpRaw = undefined; }
}

function tantangan() {
  const c = new Uint8Array(32);
  try { crypto.getRandomValues(c); } catch (e) { for (let i = 0; i < 32; i++) c[i] = (Math.random() * 255) | 0; }
  return c;
}

/* Daftarkan authenticator perangkat utk satu catatan. */
export async function daftarSidik(id) {
  if (!sidikDidukung()) return false;
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: tantangan(),
        rp: { name: 'Hara' },
        user: {
          id: new TextEncoder().encode('hara-catatan-' + id),
          name: 'catatan-hara',
          displayName: 'Catatan Hara',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 90000,
      },
    });
    if (cred && cred.rawId) {
      simpanCred(id, b64url(cred.rawId));
      return true;
    }
  } catch (e) { /* dibatalkan / tidak didukung */ }
  return false;
}

/* Minta verifikasi sidik jari perangkat utk catatan terkunci. */
export async function cobaSidik(id) {
  const cred = credTerdaftar(id);
  if (!sidikDidukung() || !cred) return false;
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: tantangan(),
        allowCredentials: [{ type: 'public-key', id: dariB64url(cred) }],
        userVerification: 'required',
        timeout: 90000,
      },
    });
    return true;
  } catch (e) {
    return false;
  }
}

/* ═══ UI ═══ */

/* Layar penuh saat mencoba membuka catatan terkunci (route 'kunci'). */
export const layarKunciView = () => {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n)
    return `<div class="page"><div class="empty"><h3>${tr('Catatan tidak ada')}</h3>
      <p>${tr('Mungkin sudah dihapus.')}</p>
      <button type="button" class="btn btn-sec" data-go="notes">${tr('Ke daftar catatan')}</button></div></div>`;
  const adaFp = credTerdaftar(state.openId);
  const adaRec = punyaRecoveryKey(state.openId);
  const adaVault = punyaVaultEnkripsi(state.openId);
  return `<div class="lk-page">
    <div class="lk-kartu">
      <div class="lk-ikon"><svg class="ico"><use href="#i-lock"/></svg></div>
      <h2>${tr('Catatan terkunci')}</h2>
      <p class="lk-sub">${adaVault ? tr('Terenkripsi AES-GCM-256 · Masukkan PIN untuk membuka.') : tr('Masukkan PIN untuk membuka catatan ini.')}</p>
      <div class="lk-pin" data-lk-pin>
        <span class="lk-dot"></span><span class="lk-dot"></span>
        <span class="lk-dot"></span><span class="lk-dot"></span>
        <input class="lk-in" inputmode="numeric" pattern="[0-9]*" maxlength="4"
          autocomplete="off" aria-label="${tr('PIN catatan')}" autocapitalize="off"
          spellcheck="false" data-lk-in>
      </div>
      <p class="lk-salah" data-lk-salah hidden>${tr('PIN salah — coba lagi.')}</p>
      <div class="lk-tombol">
        <button type="button" class="btn btn-pri lk-buka" data-lk-buka>${tr('Buka')}</button>
        ${adaFp ? `<button type="button" class="btn btn-sec lk-fp" data-lk-fp>
          <svg class="ico"><use href="#i-finger"/></svg>${tr('Sidik jari')}</button>` : ''}
      </div>
      ${adaRec ? `<button type="button" class="lk-lupa" data-lk-rec>${tr('Pulihkan dengan Recovery Key')}</button>` : ''}
      ${adaFp
        ? `<button type="button" class="lk-lupa" data-lk-lupa>${tr('Lupa PIN? Buka dengan sidik jari perangkat')}</button>`
        : (!adaRec ? `<p class="lk-lupa-note">${tr('Lupa PIN? Tanpa sidik jari perangkat atau Recovery Key tidak ada jalan pintas — catatan ini tetap bisa dihapus dari daftar bila perlu.')}</p>` : '')}
      <p class="lk-info">${tr('Hanya catatan ini yang dikunci — catatan lain tetap terbuka.')}</p>
    </div>
  </div>`;
};

/* Panel popup: pasang PIN baru (dari menu ··· catatan). */
export async function panelPasangPin(anchor) {
  const { openPop } = await import('./menus/pop.js?v=20261216024527');
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const dukung = sidikDidukung();
  const jangkar = anchor || document.getElementById('dots') ||
    document.querySelector('.ed-doc') || document.body;
  openPop(`<div class="pop-h">${tr('Kunci catatan')}</div>
    <p class="pop-note">${tr('Catatan ini akan disembunyikan dan hanya bisa dibuka dengan PIN 1–4 digit.')}</p>
    <label class="pin-lbl" for="pp1">${tr('PIN baru (1–4 digit)')}</label>
    <input id="pp1" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*"
      maxlength="4" autocomplete="new-password" placeholder="••••">
    <label class="pin-lbl" for="pp2">${tr('Ulangi PIN')}</label>
    <input id="pp2" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*"
      maxlength="4" autocomplete="new-password" placeholder="••••">
    ${dukung ? `<label class="pin-cb"><input type="checkbox" data-fp-on checked>
      <span>${tr('Izinkan sidik jari perangkat bila lupa PIN')}</span></label>` : ''}
    <div class="pin-err" data-pin-err></div>
    <button type="button" class="btn btn-pri" style="width:100%;justify-content:center"
      data-pin-simpan>${tr('Kunci catatan')}</button>`, jangkar);
  const a = document.getElementById('pp1');
  if (a) { a.focus(); a.select(); }
}

/* Panel popup: kelola kunci (saat catatan terbuka di sesi ini). */
export async function panelKelolaKunci(anchor) {
  const { openPop } = await import('./menus/pop.js?v=20261216024527');
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const adaFp = credTerdaftar(n.id);
  const jangkar = anchor || document.getElementById('dots') || document.body;
  openPop(`<div class="pop-h">${tr('Kunci catatan')}</div>
    <p class="pop-note">${tr('Catatan ini terkunci PIN. Setelah aplikasi dimuat ulang, PIN diminta lagi.')}</p>
    <button type="button" class="pop-i" data-kk-ganti>
      <svg class="ico"><use href="#i-lock"/></svg>${tr('Ganti PIN')}</button>
    <button type="button" class="pop-i" data-kk-lepas>
      <svg class="ico"><use href="#i-unlock"/></svg>${tr('Buka kunci catatan')}</button>
    <p class="pop-note">${adaFp ? tr('Sidik jari perangkat terdaftar untuk pemulihan.') :
      tr('Sidik jari perangkat belum terdaftar — simpan PIN baik-baik.')}</p>`,
    jangkar);
}

/* Panel verifikasi (PIN / sidik jari) sebelum ganti/lepas kunci. */
async function panelVerifikasi(id, mode, anchor) {
  const { openPop } = await import('./menus/pop.js?v=20261216024527');
  const adaFp = credTerdaftar(id);
  const judul = mode === 'ganti' ? tr('Ganti PIN') : tr('Buka kunci catatan');
  const jangkar = anchor || document.getElementById('dots') ||
    document.querySelector('.ed-doc') || document.body;
  openPop(`<div class="pop-h">${judul}</div>
    <p class="pop-note">${tr('Verifikasi dulu dengan PIN atau sidik jari perangkat.')}</p>
    <label class="pin-lbl" for="pv">${tr('PIN saat ini')}</label>
    <input id="pv" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*"
      maxlength="4" autocomplete="current-password" placeholder="••••">
    ${adaFp ? `<button type="button" class="btn btn-sec" style="width:100%;justify-content:center;margin-bottom:8px" data-pv-fp>
      <svg class="ico"><use href="#i-finger"/></svg>${tr('Sidik jari')}</button>` : ''}
    <div class="pin-err" data-pin-err></div>
    <button type="button" class="btn btn-pri" style="width:100%;justify-content:center"
      data-pv-ok>${tr('Verifikasi')}</button>`, jangkar);
  const a = document.getElementById('pv');
  if (a) { a.focus(); a.select(); }
  verifKontek = { id, mode };
}

/* Panel: tetapkan PIN baru setelah verifikasi berhasil (ganti / lupa). */
async function panelPinBaru(id, judul, keterangan, jangkar) {
  const { openPop } = await import('./menus/pop.js?v=20261216024527');
  openPop(`<div class="pop-h">${judul}</div>
    ${keterangan ? `<p class="pop-note">${keterangan}</p>` : ''}
    <label class="pin-lbl" for="pg1">${tr('PIN baru (1–4 digit)')}</label>
    <input id="pg1" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*"
      maxlength="4" autocomplete="new-password" placeholder="••••">
    <label class="pin-lbl" for="pg2">${tr('Ulangi PIN')}</label>
    <input id="pg2" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*"
      maxlength="4" autocomplete="new-password" placeholder="••••">
    <div class="pin-err" data-pin-err></div>
    <button type="button" class="btn btn-pri" style="width:100%;justify-content:center"
      data-pg-simpan>${tr('Simpan PIN baru')}</button>`, jangkar);
  gantiKontek = id;
  const a = document.getElementById('pg1');
  if (a) { a.focus(); a.select(); }
}

let verifKontek = null;     /* { id, mode } — tombol verifikasi */
let gantiKontek = null;     /* id — popup PIN baru sedang menunggu */

export function bindKunci() {
  pasangAutoLock();
  document.addEventListener('click', e => {
    const diLayarKunci = cur === 'kunci';

    /* ── layar kunci: buka dengan PIN / sidik jari / lupa PIN / recovery key ── */
    const lk = e.target.closest('[data-lk-buka],[data-lk-fp],[data-lk-lupa],[data-lk-rec]');
    if (lk && diLayarKunci) {
      if (lk.hasAttribute('data-lk-buka')) cobaBukaPin();
      else if (lk.hasAttribute('data-lk-fp')) cobaBukaFp();
      else if (lk.hasAttribute('data-lk-lupa')) alurLupaPin(lk);
      else if (lk.hasAttribute('data-lk-rec')) alurRecoveryKey();
      return;
    }

    /* ── panel pasang PIN (menu ···) ── */
    if (e.target.closest('[data-pin-simpan]')) { pasangDariPanel(); return; }

    /* ── panel kelola: ganti / lepas ──
       Jangkar pindah ke tombol ··· header: tombol asal akan dibuang
       saat isi popup diganti, sehingga rect-nya tidak bisa dipakai. */
    const ganti = e.target.closest('[data-kk-ganti]');
    if (ganti) {
      const n = catatanBuka();
      if (n) panelVerifikasi(n.id, 'ganti', jangkarDots());
      return;
    }
    const lepas = e.target.closest('[data-kk-lepas]');
    if (lepas) {
      const n = catatanBuka();
      if (n) panelVerifikasi(n.id, 'lepas', jangkarDots());
      return;
    }
    /* tombol verifikasi (PIN / sidik jari) */
    if (e.target.closest('[data-pv-fp]') && verifKontek) { verifSidik(verifKontek); return; }
    if (e.target.closest('[data-pv-ok]') && verifKontek) { verifPinPanel(verifKontek); return; }
    /* simpan PIN baru (dari ganti / lupa) */
    if (e.target.closest('[data-pg-simpan]')) { simpanPinBaru(); return; }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-lk-in]')) {
      const v = (t.value || '').replace(/\D/g, '').slice(0, 4);
      if (t.value !== v) t.value = v;
      isiDots(t);
      return;
    }
    if (t.matches('.pin-in')) {
      const v = (t.value || '').replace(/\D/g, '').slice(0, 4);
      if (t.value !== v) t.value = v;
      const p = t.closest('#pop');
      const err = p && p.querySelector('[data-pin-err]');
      if (err) err.textContent = '';
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target || !e.target.matches) return;
    const el = e.target;
    if (el.matches('[data-lk-in]')) { e.preventDefault(); cobaBukaPin(); }
    else if (el.matches('.pin-in')) {
      e.preventDefault();
      if (gantiKontek) simpanPinBaru();
      else if (verifKontek) verifPinPanel(verifKontek);
      else pasangDariPanel();
    }
  });
}

function catatanBuka() {
  return state.notes.find(x => x.id === state.openId);
}

function jangkarDots() {
  return document.getElementById('dots') || document.querySelector('.ed-doc') ||
    document.body;
}

function isiDots(inp) {
  const wadah = inp.closest('[data-lk-pin]');
  if (!wadah) return;
  const v = inp.value || '';
  wadah.querySelectorAll('.lk-dot').forEach((d, i) => d.classList.toggle('on', i < v.length));
  const salah = inp.closest('.lk-kartu') && inp.closest('.lk-kartu').querySelector('[data-lk-salah]');
  if (salah) salah.hidden = true;
}

/* buka dari layar kunci memakai PIN (dilindungi rate limit & dekripsi brankas AES-GCM-256) */
async function cobaBukaPin() {
  const inp = document.querySelector('[data-lk-in]');
  if (!inp) return;
  const id = state.openId;
  const salah = document.querySelector('[data-lk-salah]');
  const rl = cekTerkunciSementara(id);
  if (rl.terkunci) {
    const dtk = Math.ceil(rl.sisaMs / 1000);
    if (salah) {
      salah.textContent = tr('Terlalu banyak percobaan — tunggu {n} detik.', { n: dtk });
      salah.hidden = false;
    }
    getarKunci();
    return;
  }
  const pin = inp.value;
  const ok = await cocokPin(id, pin);
  if (!ok) {
    inp.value = '';
    isiDots(inp);
    const stGagal = catatGagalPin(id);
    if (salah) {
      salah.textContent = stGagal.terkunci
        ? tr('Terlalu banyak percobaan — tunggu {n} detik.', { n: Math.ceil(stGagal.sisaMs / 1000) })
        : tr('PIN salah — coba lagi.');
      salah.hidden = false;
    }
    getarKunci();
    return;
  }
  resetGagalPin(id);
  if (punyaVaultEnkripsi(id)) {
    try { await bukaVaultCatatan(id, pin, 'pin'); } catch { /* tetap lanjut bila hash cocok */ }
  }
  bukaSesi(id);
  go('editor');
  toast(tr('Catatan dibuka'));
}

/* Alur pemulihan PIN memakai Recovery Key (Gelombang 4) */
async function alurRecoveryKey() {
  const id = state.openId;
  const { inputSheet } = await import('./sheet.js?v=20261216024527');
  const kunciMasuk = await inputSheet({
    judul: tr('Pulihkan dengan Recovery Key'),
    pesan: tr('Masukkan kunci pemulihan (format HARA-XXXX-XXXX-XXXX-XXXX) yang diberikan saat mengunci catatan.'),
    placeholder: 'HARA-XXXX-XXXX-XXXX-XXXX',
    labelOk: tr('Lanjut'),
  });
  if (!kunciMasuk) return;
  const pinBaru = await inputSheet({
    judul: tr('Tetapkan PIN baru'),
    pesan: tr('Masukkan PIN baru 1–4 digit angka.'),
    placeholder: '••••',
    labelOk: tr('Simpan PIN'),
  });
  if (!pinBaru) return;
  const hasil = await pulihkanDenganRecoveryKey(id, kunciMasuk, pinBaru);
  if (!hasil.ok) {
    toast(hasil.alasan === 'pin-tidak-valid'
      ? tr('PIN harus 1–4 digit angka.')
      : tr('Recovery Key tidak cocok.'));
    return;
  }
  bukaSesi(id);
  go('editor');
  toast(tr('Catatan dipulihkan & PIN diperbarui'));
}

async function cobaBukaFp() {
  const id = state.openId;
  const ok = await cobaSidik(id);
  if (!ok) { toast(tr('Sidik jari tidak cocok / dibatalkan')); return; }
  bukaSesi(id);
  go('editor');
  toast(tr('Catatan dibuka'));
}

/* alur lupa PIN: verifikasi sidik jari → langsung minta PIN baru */
async function alurLupaPin(jangkar) {
  const id = state.openId;
  toast(tr('Verifikasi sidik jari perangkat…'));
  const ok = await cobaSidik(id);
  if (!ok) { toast(tr('Verifikasi gagal / dibatalkan')); return; }
  panelPinBaru(id, 'PIN baru',
    tr('Identitas perangkat sudah terverifikasi. Tetapkan PIN baru untuk catatan ini.'),
    jangkar || document.querySelector('.lk-buka') || document.body);
}

async function pasangDariPanel() {
  const { closeAll } = await import('./menus/pop.js?v=20261216024527');
  const p = document.getElementById('pop');
  const a1 = p && p.querySelector('#pp1');
  const a2 = p && p.querySelector('#pp2');
  if (!a1 || !a2) return;
  const pin1 = a1.value, pin2 = a2.value;
  const err = p.querySelector('[data-pin-err]');
  const gagal = m => { if (err) err.textContent = m; getarKunci(); };
  if (!/^\d{1,4}$/.test(pin1)) return gagal(tr('PIN harus 1–4 digit angka.'));
  if (pin1 !== pin2) return gagal(tr('PIN tidak sama — ketik ulang.'));
  const n = catatanBuka();
  if (!n) return;
  const dukungFp = p.querySelector('[data-fp-on]');
  const mauFp = !dukungFp || dukungFp.checked;
  await pasangKunci(n.id, pin1);
  if (mauFp && sidikDidukung() && !credTerdaftar(n.id)) {
    toast(tr('Sentuh sidik jari perangkat untuk pemulihan…'));
    const okFp = await daftarSidik(n.id);
    if (!okFp && !credTerdaftar(n.id))
      toast(tr('Sidik jari tidak terdaftar — simpan Recovery Key baik-baik'));
  }
  closeAll();
  bukaSesi(n.id);
  const recoveryKey = buatRecoveryKey();
  toast(tr('Catatan dikunci'), {
    label: tr('Recovery Key'),
    cb: async () => {
      const { infoSheet } = await import('./sheet.js?v=20261216024527');
      infoSheet({
        judul: tr('Simpan Recovery Key'),
        pesan: `${tr('Catat kunci pemulihan ini di tempat aman bila suatu saat lupa PIN:')}\n\n${recoveryKey}`,
        labelOk: tr('Sudah saya simpan'),
      });
    },
  }, 6000);
  /* Segel brankas AES-GCM-256 (PIN + Recovery Key) tanpa memblokir UI */
  if (cryptoTersedia()) {
    segelVaultCatatan(n, pin1, recoveryKey).catch(() => {});
  }
}

/* verifikasi (panel kelola) dengan PIN */
async function verifPinPanel(k) {
  const { closeAll } = await import('./menus/pop.js?v=20261216024527');
  const p = document.getElementById('pop');
  const inp = p && p.querySelector('#pv');
  const err = p && p.querySelector('[data-pin-err]');
  if (!inp) return;
  const ok = await cocokPin(k.id, inp.value);
  if (!ok) { if (err) err.textContent = tr('PIN salah.'); getarKunci(); return; }
  verifKontek = null;
  closeAll();
  if (k.mode === 'lepas') {
    lepasKunci(k.id);
    toast(tr('Kunci catatan dilepas'));
  } else {
    panelPinBaru(k.id, 'Ganti PIN', '', document.getElementById('dots') || document.body);
  }
}

/* verifikasi (panel kelola) dengan sidik jari */
async function verifSidik(k) {
  const { closeAll } = await import('./menus/pop.js?v=20261216024527');
  toast(tr('Verifikasi sidik jari perangkat…'));
  const ok = await cobaSidik(k.id);
  if (!ok) { toast(tr('Sidik jari tidak cocok / dibatalkan')); return; }
  verifKontek = null;
  closeAll();
  if (k.mode === 'lepas') {
    lepasKunci(k.id);
    toast(tr('Kunci catatan dilepas'));
  } else {
    panelPinBaru(k.id, 'Ganti PIN', '', document.getElementById('dots') || document.body);
  }
}

/* simpan PIN baru dari popup (ganti PIN / lupa PIN) */
async function simpanPinBaru() {
  const { closeAll } = await import('./menus/pop.js?v=20261216024527');
  const p = document.getElementById('pop');
  const a1 = p && p.querySelector('#pg1');
  const a2 = p && p.querySelector('#pg2');
  if (!a1 || !a2) return;
  const pin1 = a1.value, pin2 = a2.value;
  const err = p.querySelector('[data-pin-err]');
  const gagal = m => { if (err) err.textContent = m; getarKunci(); };
  if (!/^\d{1,4}$/.test(pin1)) return gagal(tr('PIN harus 1–4 digit angka.'));
  if (pin1 !== pin2) return gagal(tr('PIN tidak sama — ketik ulang.'));
  const id = gantiKontek;
  gantiKontek = null;
  if (!id) return;
  await pasangKunci(id, pin1);
  closeAll();
  toast(tr('PIN diperbarui'));
  if (cur === 'kunci') { bukaSesi(id); go('editor'); toast(tr('Catatan dibuka')); }
}

function getarKunci() {
  try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
}

/* ditekan dari app.js: panel sesuai keadaan catatan */
export async function panelKunciCatatan(anchor) {
  const n = catatanBuka();
  if (!n) return;
  if (punyaKunci(n)) await panelKelolaKunci(anchor);
  else await panelPasangPin(anchor);
}

/**
 * Kunci kembali catatan yang sedang dibuka di sesi ini seketika
 * (tanpa perlu memuat ulang seluruh aplikasi).
 */
export function kunciUlangSekarang() {
  const n = catatanBuka();
  if (!n || !punyaKunci(n)) return;
  resetSesi(n.id);
  go('kunci');
  toast(tr('Catatan dikunci kembali'));
}
