/**
 * Fase E — Hara Vault Backup Terpadu (.hara-vault.json) & Pusat Kesehatan Penyimpanan.
 *
 * Fitur:
 *  1. Ekspor/impor terpadu seluruh modul Hara dalam satu berkas dengan pilihan modul selektif:
 *     - catatan (state.notes, state.acara, ruang/pengaturan catatan)
 *     - beranda (tema, layout bento, Top 3 Fokus, nama, aksen)
 *     - asisten (karakter, memori, sesi, pengaturan AI)
 *     - musik (daftar putar, riwayat, preferensi audio)
 *     - studio (preset Foto, Pixel, Renamer)
 *  2. Enkripsi opsional AES-GCM-256 melalui docs/core/enkripsi.js.
 *  3. Analisis pemakaian penyimpanan lokal per modul + pembersih cache aman 1-ketuk.
 */
import { state, save } from './store.js?v=20261216024527';
import { esc } from './dom.js?v=20261216024527';
import { t as tr } from './i18n.js?v=20261216024527';
import { toast } from './toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from './unduh-berkas.js?v=20261216024527';

/* Selaras dengan docs/core/enkripsi.js (dimuat lazy agar cold start ringan). */
const MIN_FRASA = 8;
const FORMAT_CADANGAN_ENK = 'hara-cadangan-terenkripsi';
function adalahCadanganTerenkripsi(teks) {
  try {
    const d = JSON.parse(String(teks));
    return !!(d && d.format === FORMAT_CADANGAN_ENK && d.paket);
  } catch {
    return false;
  }
}
const muatEnkripsi = () => import('./enkripsi.js?v=20261216024527');

export const FORMAT_VAULT_TERPADU = 'hara-vault-terpadu-v1';

export const MODUL_VAULT = [
  { id: 'catatan', nama: 'Catatan & Kalender', ket: 'Catatan, arsip, sampah, ruang, & jadwal acara', warna: '#38bdf8' },
  { id: 'beranda', nama: 'Beranda & Fokus', ket: 'Tema Beranda, widget, Top 3 Fokus, & aksen', warna: '#a78bfa' },
  { id: 'asisten', nama: 'Asisten Hara', ket: 'Karakter, persona, memori, & percakapan AI', warna: '#f472b6' },
  { id: 'musik', nama: 'Musik & Ambience', ket: 'Daftar putar, favorit, & riwayat dengar', warna: '#34d399' },
  { id: 'studio', nama: 'Studio & Utilitas', ket: 'Preset Studio Foto, Piksel, & Renamer', warna: '#fbbf24' },
];

/** Klasifikasi kunci localStorage ke kategori modul atau cache aman. */
// Izin dan titik pemulihan hanya berlaku di perangkat yang membuatnya.
const khususPerangkat = k=>/^(?:hara\.beranda\.(?:privat|pemulihan|standby|lokasi)\.|hara\.(?:privat|sahabat\.izin|dunia\.atur|vault\.ekspor-waktu)(?:\.|$))/.test(k);

export function klasifikasiKunciStorage(kunci) {
  const k = String(kunci || '');
  if (/^(hara_cache_|hara_tmp_|hara_log_ketik|hara_riwayat_cari|hara_diag_|hara_preview_)/i.test(k)) {
    return 'cache';
  }
  if (/^hara\.(beranda|dunia|home|kilas|sahabat|nama|studio\.pustaka)\./.test(k)) return 'beranda';
  if (/^(hara_beranda|hara_fokus|hara_standby|hara_nama|hara_tema|hara_aksen|hara_bahasa|hara_home|bh_)/i.test(k)) {
    return 'beranda';
  }
  if (/^(hara_asisten|hara_ai|hara_karakter|hara_memori|asisten_)/i.test(k)) {
    return 'asisten';
  }
  if (/^(hara_musik|hara_audio|hara_ambience|hara_wrapped|musik_)/i.test(k)) {
    return 'musik';
  }
  if (/^(hara_foto|hara_pixel|hara_renamer|foto_|pixel_|renamer_)/i.test(k)) {
    return 'studio';
  }
  return 'catatan';
}

function byteSize(str) {
  return String(str || '').length * 2;
}

export function formatUkuranByte(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Kumpulkan snapshot seluruh modul yang dipilih ke objek JSON Hara Vault Terpadu.
 */
export function bangunSnapshotVault(opsi = {}) {
  const pilih = new Set(Array.isArray(opsi.modul) && opsi.modul.length
    ? opsi.modul
    : MODUL_VAULT.map(m => m.id));

  const storageByModul = {
    catatan: {},
    beranda: {},
    asisten: {},
    musik: {},
    studio: {},
  };

  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || khususPerangkat(k)) continue;
        const kat = klasifikasiKunciStorage(k);
        if (kat === 'cache') continue;
        if (!pilih.has(kat)) continue;
        storageByModul[kat][k] = localStorage.getItem(k);
      }
    }
  } catch {}

  const modulData = {};
  if (pilih.has('catatan')) {
    modulData.catatan = {
      notes: Array.isArray(state.notes) ? JSON.parse(JSON.stringify(state.notes)) : [],
      acara: Array.isArray(state.acara) ? JSON.parse(JSON.stringify(state.acara)) : [],
      ruang: Array.isArray(state.ruang) ? JSON.parse(JSON.stringify(state.ruang)) : [],
      storage: storageByModul.catatan,
    };
  }
  for (const id of ['beranda', 'asisten', 'musik', 'studio']) {
    if (pilih.has(id)) {
      modulData[id] = { storage: storageByModul[id] };
    }
  }

  return {
    format: FORMAT_VAULT_TERPADU,
    versi: 1,
    dibuat: Date.now(),
    modul: [...pilih],
    ringkasan: {
      catatan: modulData.catatan ? modulData.catatan.notes.length : 0,
      acara: modulData.catatan ? modulData.catatan.acara.length : 0,
      kunciStorage: Object.values(storageByModul).reduce((s, obj) => s + Object.keys(obj).length, 0),
    },
    data: modulData,
  };
}

/**
 * Bungkus snapshot Vault sebagai string JSON (polos atau terenkripsi AES-GCM-256).
 */
export async function serialisasiVaultTerpadu(opsi = {}) {
  const snap = bangunSnapshotVault(opsi);
  const raw = JSON.stringify(snap, null, 2);
  const frasa = String(opsi.frasa || '').trim();
  if (frasa) {
    if (frasa.length < MIN_FRASA) {
      throw new Error(tr('Frasa sandi minimal {n} karakter', { n: MIN_FRASA }));
    }
    const { buatCadanganTerenkripsi } = await muatEnkripsi();
    const terenkripsi = await buatCadanganTerenkripsi(raw, frasa);
    return {
      isi: terenkripsi,
      terenkripsi: true,
      snapshot: snap,
      namaBerkas: `hara-vault-${new Date().toISOString().slice(0, 10)}.enc.hara-vault.json`,
    };
  }
  return {
    isi: raw,
    terenkripsi: false,
    snapshot: snap,
    namaBerkas: `hara-vault-${new Date().toISOString().slice(0, 10)}.hara-vault.json`,
  };
}

/**
 * Urai string berkas `.hara-vault.json` (baik polos maupun terenkripsi).
 */
export async function uraiVaultTerpadu(teks, frasa = '') {
  const s = String(teks || '').trim();
  if (!s) throw new Error(tr('Berkas cadangan kosong'));

  let isiJson = s;
  let terenkripsi = false;
  if (adalahCadanganTerenkripsi(s)) {
    terenkripsi = true;
    if (!String(frasa || '').trim()) {
      const err = new Error(tr('Cadangan ini terenkripsi — masukkan frasa sandi'));
      err.butuhFrasa = true;
      throw err;
    }
    const { bukaCadanganTerenkripsi } = await muatEnkripsi();
    isiJson = await bukaCadanganTerenkripsi(s, String(frasa).trim());
  }

  let obj;
  try { obj = JSON.parse(isiJson); } catch {
    throw new Error(tr('Format berkas Hara Vault tidak valid'));
  }
  if (!obj || obj.format !== FORMAT_VAULT_TERPADU || !obj.data || typeof obj.data !== 'object') {
    throw new Error(tr('Bukan berkas Hara Vault Terpadu'));
  }

  const modulTersedia = MODUL_VAULT
    .map(m => m.id)
    .filter(id => obj.data[id] && typeof obj.data[id] === 'object');

  return {
    terenkripsi,
    dibuat: obj.dibuat || 0,
    modulTersedia,
    ringkasan: obj.ringkasan || {},
    obj,
  };
}

/**
 * Terapkan pemulihan Vault ke state & localStorage.
 * mode: 'gabung' (default, aman) | 'timpa'
 */
export function terapkanPulihVault(hasilUrai, opsi = {}) {
  const obj = hasilUrai?.obj || hasilUrai;
  if (!obj || obj.format !== FORMAT_VAULT_TERPADU || !obj.data) {
    throw new Error(tr('Data Vault tidak valid'));
  }
  const mode = opsi.mode === 'timpa' ? 'timpa' : 'gabung';
  const pilih = new Set(Array.isArray(opsi.modul) && opsi.modul.length
    ? opsi.modul
    : Object.keys(obj.data));

  let jumlahCatatan = 0;
  let jumlahAcara = 0;
  let jumlahKunci = 0;

  if (pilih.has('catatan') && obj.data.catatan) {
    const dc = obj.data.catatan;
    const notesMasuk = Array.isArray(dc.notes) ? dc.notes : [];
    const acaraMasuk = Array.isArray(dc.acara) ? dc.acara : [];

    if (mode === 'timpa') {
      state.notes = JSON.parse(JSON.stringify(notesMasuk));
      state.acara = JSON.parse(JSON.stringify(acaraMasuk));
      if (Array.isArray(dc.ruang)) state.ruang = JSON.parse(JSON.stringify(dc.ruang));
      jumlahCatatan = notesMasuk.length;
      jumlahAcara = acaraMasuk.length;
    } else {
      const petaNotes = new Map((state.notes || []).map(n => [n.id, n]));
      for (const n of notesMasuk) {
        if (!n || !n.id) continue;
        const lama = petaNotes.get(n.id);
        if (!lama || (n.updatedAt || 0) >= (lama.updatedAt || 0)) {
          petaNotes.set(n.id, JSON.parse(JSON.stringify(n)));
          jumlahCatatan++;
        }
      }
      state.notes = [...petaNotes.values()];

      const petaAcara = new Map((state.acara || []).map(a => [a.id, a]));
      for (const a of acaraMasuk) {
        if (!a || !a.id) continue;
        petaAcara.set(a.id, JSON.parse(JSON.stringify(a)));
        jumlahAcara++;
      }
      state.acara = [...petaAcara.values()];
    }
    try { save(); } catch {}
  }

  if (typeof localStorage !== 'undefined') {
    for (const id of pilih) {
      const bag = obj.data[id];
      const st = bag && bag.storage;
      if (!st || typeof st !== 'object') continue;
      for (const [k, v] of Object.entries(st)) {
        if (typeof v !== 'string' || khususPerangkat(k)) continue;
        // Berkas lama menyertakan kunci Beranda bertitik di bagian Catatan.
        const tujuan = klasifikasiKunciStorage(k);
        if (tujuan!==id && !(id==='catatan' && tujuan==='beranda' && pilih.has('beranda'))) continue;
        try {
          if (mode==='gabung' && localStorage.getItem(k)!==null) continue;
          localStorage.setItem(k, v);
          jumlahKunci++;
        } catch {}
      }
    }
  }

  return { ok: true, mode, jumlahCatatan, jumlahAcara, jumlahKunci };
}

/**
 * Analisis kesehatan & pemakaian penyimpanan lokal per modul + cache sementara.
 */
export async function analisisPenyimpananLokal() {
  const kategori = {
    catatan: { id: 'catatan', nama: tr('Catatan & Kalender'), warna: '#38bdf8', bytes: 0, kunci: 0 },
    beranda: { id: 'beranda', nama: tr('Beranda & Fokus'), warna: '#a78bfa', bytes: 0, kunci: 0 },
    asisten: { id: 'asisten', nama: tr('Asisten Hara'), warna: '#f472b6', bytes: 0, kunci: 0 },
    musik: { id: 'musik', nama: tr('Musik & Ambience'), warna: '#34d399', bytes: 0, kunci: 0 },
    studio: { id: 'studio', nama: tr('Studio & Utilitas'), warna: '#fbbf24', bytes: 0, kunci: 0 },
    cache: { id: 'cache', nama: tr('Cache Sementara (aman dibersihkan)'), warna: '#94a3b8', bytes: 0, kunci: 0 },
  };

  /* Hitung estimasi data state di memori / IndexedDB (catatan & acara) */
  try {
    const stateStr = JSON.stringify({ notes: state.notes || [], acara: state.acara || [] });
    kategori.catatan.bytes += byteSize(stateStr);
  } catch {}

  let totalLocalStorage = 0;
  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const v = localStorage.getItem(k) || '';
        const b = byteSize(k) + byteSize(v);
        const kat = klasifikasiKunciStorage(k);
        kategori[kat].bytes += b;
        kategori[kat].kunci += 1;
        totalLocalStorage += b;
      }
    }
  } catch {}

  let quota = 0;
  let usage = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      quota = Number(est.quota) || 0;
      usage = Number(est.usage) || 0;
    }
  } catch {}

  const daftar = Object.values(kategori);
  const totalTerukur = daftar.reduce((s, d) => s + d.bytes, 0);
  const sehat = quota > 0 ? (usage / quota) < 0.8 : totalLocalStorage < 4 * 1024 * 1024;

  return {
    kategori: daftar,
    totalTerukur,
    totalLocalStorage,
    cacheBytes: kategori.cache.bytes,
    cacheKunci: kategori.cache.kunci,
    quota,
    usage,
    sehat,
  };
}

/**
 * Pembersih Cache Aman 1-Ketuk: hanya menghapus kunci cache/diagnosis/riwayat pencarian
 * sementara. Tidak pernah menyentuh catatan, kalender, fokus, tema, atau data asisten.
 */
export function bersihkanCacheAman() {
  let terhapus = 0;
  let byteDibebaskan = 0;
  try {
    if (typeof localStorage !== 'undefined') {
      const target = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && klasifikasiKunciStorage(k) === 'cache') target.push(k);
      }
      for (const k of target) {
        const v = localStorage.getItem(k) || '';
        byteDibebaskan += byteSize(k) + byteSize(v);
        localStorage.removeItem(k);
        terhapus++;
      }
    }
  } catch {}
  return { terhapus, byteDibebaskan };
}

/* ═════════ UI MODAL HARA VAULT & KESEHATAN PENYIMPANAN ═════════ */

let modalAktif = null;

export function tutupModalVault() {
  if (modalAktif) {
    modalAktif.remove();
    modalAktif = null;
  }
}

export function bukaModalVaultTerpadu() {
  tutupModalVault();
  const root = document.createElement('div');
  root.className = 'hv-ov';
  root.id = 'hv-vault-modal';
  root.innerHTML = `
    <div class="hv-box" role="dialog" aria-modal="true" aria-label="${esc(tr('Hara Vault Terpadu'))}">
      <div class="hv-hd">
        <div>
          <h3>${esc(tr('Hara Vault Terpadu'))}</h3>
          <p class="hv-sub">${esc(tr('Satu berkas untuk mencadangkan & memulihkan seluruh ekosistem Hara'))}</p>
        </div>
        <button type="button" class="hv-x" data-hv-tutup aria-label="${esc(tr('Tutup'))}">✕</button>
      </div>

      <div class="hv-sec">
        <div class="hv-lbl">${esc(tr('Pilih modul untuk dicadangkan'))}</div>
        <div class="hv-mods">
          ${MODUL_VAULT.map(m => `
            <label class="hv-mod">
              <input type="checkbox" data-hv-mod="${m.id}" checked>
              <span class="hv-dot" style="background:${m.warna}"></span>
              <span class="hv-mod-b">
                <strong>${esc(tr(m.nama))}</strong>
                <small>${esc(tr(m.ket))}</small>
              </span>
            </label>`).join('')}
        </div>
      </div>

      <div class="hv-sec">
        <label class="hv-lbl" for="hv-frasa">${esc(tr('Enkripsi AES-256 (opsional)'))}</label>
        <input id="hv-frasa" type="password" class="hv-inp" autocomplete="new-password"
          placeholder="${esc(tr('Kosongkan untuk JSON polos, atau isi frasa sandi min. {n} karakter', { n: MIN_FRASA }))}">
      </div>

      <div class="hv-acts">
        <button type="button" class="btn btn-pri" data-hv-ekspor>${esc(tr('Unduh Hara Vault'))}</button>
        <label class="btn btn-sec hv-impor-lbl">
          ${esc(tr('Pulihkan dari berkas…'))}
          <input type="file" data-hv-impor accept=".json,application/json" hidden>
        </label>
      </div>
      <div class="hv-status" id="hv-status" aria-live="polite"></div>
    </div>`;

  document.body.appendChild(root);
  modalAktif = root;

  root.addEventListener('click', async e => {
    if (e.target === root || e.target.closest('[data-hv-tutup]')) return tutupModalVault();
    if (e.target.closest('[data-hv-ekspor]')) {
      const modul = [...root.querySelectorAll('[data-hv-mod]:checked')].map(el => el.dataset.hvMod);
      if (!modul.length) return toast(tr('Pilih minimal satu modul'));
      const frasa = root.querySelector('#hv-frasa')?.value || '';
      const stEl = root.querySelector('#hv-status');
      try {
        const res = await serialisasiVaultTerpadu({ modul, frasa });
        const hasil = await simpanBerkasPerangkat(res.namaBerkas, res.isi, 'application/json');
        if (hasil?.metode==='tidak-tersedia') throw new Error(tr('Gagal membuat Hara Vault'));
        try {
          localStorage.setItem('hara.vault.ekspor-waktu', String(Date.now()));
          window.dispatchEvent(new Event('hara:vault-ekspor'));
        } catch { /* Riwayat lokal opsional. */ }
        if (stEl) {
          stEl.textContent = res.terenkripsi
            ? tr('Vault terenkripsi AES-256 berhasil diunduh ({n} modul)', { n: modul.length })
            : tr('Vault terpadu berhasil diunduh ({n} modul)', { n: modul.length });
        }
        toast(tr('Hara Vault berhasil diunduh'));
      } catch (err) {
        if (stEl) stEl.textContent = err?.message || tr('Gagal membuat Hara Vault');
      }
    }
  });

  root.querySelector('[data-hv-impor]')?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const stEl = root.querySelector('#hv-status');
    try {
      const teks = await file.text();
      const frasa = root.querySelector('#hv-frasa')?.value || '';
      const urai = await uraiVaultTerpadu(teks, frasa);
      const modulDipilih = [...root.querySelectorAll('[data-hv-mod]:checked')].map(el => el.dataset.hvMod);
      const targetModul = urai.modulTersedia.filter(id => modulDipilih.includes(id));
      if (!targetModul.length) throw new Error(tr('Pilih minimal satu modul'));
      const res = terapkanPulihVault(urai, { modul: targetModul, mode: 'gabung' });
      const pesan = tr('Vault dipulihkan: {c} catatan, {a} acara, {k} pengaturan', {
        c: res.jumlahCatatan, a: res.jumlahAcara, k: res.jumlahKunci,
      });
      if (stEl) stEl.textContent = pesan;
      toast(pesan);
    } catch (err) {
      if (stEl) stEl.textContent = err?.message || tr('Gagal memulihkan Vault');
    }
    e.target.value = '';
  });
}

export async function bukaModalKesehatanPenyimpanan() {
  tutupModalVault();
  const root = document.createElement('div');
  root.className = 'hv-ov';
  root.id = 'hv-storage-modal';

  async function renderIsi() {
    const data = await analisisPenyimpananLokal();
    const total = Math.max(1, data.totalTerukur);
    const barHtml = data.kategori.map(k => {
      const pct = Math.max(k.bytes > 0 ? 3 : 0, Math.round((k.bytes / total) * 100));
      return pct > 0
        ? `<span class="hv-bar-seg" style="width:${pct}%;background:${k.warna}" title="${esc(k.nama)}: ${formatUkuranByte(k.bytes)}"></span>`
        : '';
    }).join('');

    const barisHtml = data.kategori.map(k => `
      <div class="hv-st-row">
        <span class="hv-dot" style="background:${k.warna}"></span>
        <span class="hv-st-nama">${esc(k.nama)}</span>
        <span class="hv-st-val">${esc(formatUkuranByte(k.bytes))}</span>
      </div>`).join('');

    const badgeSehat = data.sehat
      ? `<span class="hv-badge ok">${esc(tr('Penyimpanan Sehat'))}</span>`
      : `<span class="hv-badge warn">${esc(tr('Ruang Mulai Padat'))}</span>`;

    root.innerHTML = `
      <div class="hv-box" role="dialog" aria-modal="true" aria-label="${esc(tr('Kesehatan Penyimpanan'))}">
        <div class="hv-hd">
          <div>
            <h3>${esc(tr('Kesehatan Penyimpanan'))}</h3>
            <p class="hv-sub">${esc(tr('Pemakaian ruang lokal per modul & pembersihan cache aman'))}</p>
          </div>
          <button type="button" class="hv-x" data-hv-tutup aria-label="${esc(tr('Tutup'))}">✕</button>
        </div>

        <div class="hv-st-ringkas">
          ${badgeSehat}
          <span class="hv-st-tot">${esc(tr('Terukur'))}: <strong>${esc(formatUkuranByte(data.totalTerukur))}</strong>${data.quota ? ` · ${esc(tr('Kuota'))}: ${esc(formatUkuranByte(data.quota))}` : ''}</span>
        </div>

        <div class="hv-bar" aria-label="${esc(tr('Grafik pemakaian penyimpanan'))}">${barHtml || '<span class="hv-bar-seg" style="width:100%;background:#334155"></span>'}</div>

        <div class="hv-st-list">${barisHtml}</div>

        <div class="hv-acts">
          <button type="button" class="btn btn-pri" data-hv-bersih-cache>
            ${esc(tr('Bersihkan Cache Aman'))}${data.cacheKunci ? ` (${formatUkuranByte(data.cacheBytes)})` : ''}
          </button>
          <button type="button" class="btn btn-sec" data-hv-buka-vault>${esc(tr('Hara Vault Terpadu'))}</button>
        </div>
        <div class="hv-status" id="hv-st-msg" aria-live="polite"></div>
      </div>`;
  }

  await renderIsi();
  document.body.appendChild(root);
  modalAktif = root;

  root.addEventListener('click', async e => {
    if (e.target === root || e.target.closest('[data-hv-tutup]')) return tutupModalVault();
    if (e.target.closest('[data-hv-buka-vault]')) return bukaModalVaultTerpadu();
    if (e.target.closest('[data-hv-bersih-cache]')) {
      const res = bersihkanCacheAman();
      await renderIsi();
      const msg = res.terhapus > 0
        ? tr('Cache aman dibersihkan: {n} item ({s} dibebaskan)', { n: res.terhapus, s: formatUkuranByte(res.byteDibebaskan) })
        : tr('Tidak ada cache sementara yang perlu dibersihkan');
      const el = root.querySelector('#hv-st-msg');
      if (el) el.textContent = msg;
      toast(msg);
    }
  });
}
