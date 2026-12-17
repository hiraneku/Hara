import { pantauProses } from '../core/proses.js?v=20261216024527';
/* Pembaruan isi aplikasi otomatis di dalam APK (Capacitor Updater, mode "No Cloud").

   Kode Hara dibundel di dalam APK. Saat aplikasi dibuka / kembali aktif:
   1. Memberi tahu plugin bahwa bundel berjalan dengan baik (notifyAppReady).
      Tanpa ini plugin mengembalikan aplikasi ke versi sebelumnya.
   2. Mengambil version.json terbaru dari rilis GitHub "web-latest"
      (dengan parsing aman untuk objek maupun string JSON dari CapacitorHttp,
       fallback fetch(), dan fallback GitHub Releases API).
   3. Jika versinya berbeda, mengunduh zip-nya otomatis di latar belakang.
   4. Auto-apply cerdas:
      - Bila pengguna berada di Beranda tanpa modal aktif, langsung pasang &
        muat ulang aplikasi agar selalu memakai versi terbaru tanpa repot.
      - Bila pengguna sedang bekerja di editor/studio/musik, tampilkan dialog
        "Perbarui sekarang / Nanti" supaya pekerjaan tidak terputus.

   Di web (GitHub Pages / browser) plugin tidak ada, jadi pengecekan OTA dilewati. */

import { toast } from './toast.js?v=20261216024527';
import { t as tr } from './i18n.js?v=20261216024527';
import { cur } from './router.js?v=20261216024527';

const RILIS = 'https://github.com/hiraneku/Hara/releases/download/web-latest';
const URL_VERSI = RILIS + '/version.json';
const URL_API_RILIS = 'https://api.github.com/repos/hiraneku/Hara/releases/tags/web-latest';
const KUNCI_DICOBA = 'hara.pembaruanDicoba';
const KUNCI_TERPASANG = 'hara.versiTerpasang';
const KUNCI_SIAP = 'hara.pembaruanSiap';
const JEDA_CEK_RESUME_MS = 5 * 60 * 1000;

let sedangMengecek = false;
let terakhirCekMs = 0;

function plugin(nama) {
  const c = typeof window !== 'undefined' ? window.Capacitor : null;
  return (c && c.Plugins && c.Plugins[nama]) || null;
}

/** Parsing aman payload JSON pembaruan dari CapacitorHttp (sering berupa string
 *  ketika GitHub Releases mengirim Content-Type: application/octet-stream)
 *  maupun dari fetch().json(). */
export function parseJsonPembaruan(raw) {
  if (raw == null) return null;
  let obj = raw;
  if (typeof raw === 'string') {
    const bersih = raw.replace(/^\uFEFF/, '').trim();
    if (!bersih) return null;
    try { obj = JSON.parse(bersih); } catch { return null; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  return obj;
}

/** Normalisasi data versi remote agar selalu punya { versi, url, dibuat }. */
export function normalisasiDataPembaruan(raw) {
  const obj = parseJsonPembaruan(raw);
  if (!obj) return null;
  const versi = typeof obj.versi === 'string' ? obj.versi.trim()
    : (typeof obj.version === 'string' ? obj.version.trim() : '');
  const url = typeof obj.url === 'string' ? obj.url.trim() : '';
  if (!versi || !url) return null;
  return {
    versi,
    url,
    dibuat: typeof obj.dibuat === 'string' ? obj.dibuat : '',
  };
}

async function ambilJsonMentah(url) {
  const urlSegar = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
  const http = plugin('CapacitorHttp');
  if (http && typeof http.get === 'function') {
    try {
      const r = await http.get({
        url: urlSegar,
        headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
      });
      if (r && r.status >= 200 && r.status < 300) {
        const hasil = parseJsonPembaruan(r.data);
        if (hasil) return hasil;
      }
    } catch { /* lanjut ke fallback fetch */ }
  }
  if (typeof fetch === 'function') {
    try {
      const r = await fetch(urlSegar, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (r && r.ok) {
        const teks = await r.text();
        const hasil = parseJsonPembaruan(teks);
        if (hasil) return hasil;
      }
    } catch { /* abaikan, kembalikan null */ }
  }
  return null;
}

/** Ambil metadata pembaruan: langsung dari rilis web-latest, dengan fallback API GitHub. */
export async function ambilDataPembaruan() {
  const langsung = normalisasiDataPembaruan(await ambilJsonMentah(URL_VERSI));
  if (langsung) return langsung;

  /* Fallback: baca daftar aset rilis web-latest lewat GitHub API bila redirect langsung bermasalah. */
  const rilis = await ambilJsonMentah(URL_API_RILIS);
  if (rilis && Array.isArray(rilis.assets)) {
    const asetVersi = rilis.assets.find(a => a && a.name === 'version.json' && a.browser_download_url);
    if (asetVersi) {
      const dariAset = normalisasiDataPembaruan(await ambilJsonMentah(asetVersi.browser_download_url));
      if (dariAset) return dariAset;
    }
    const asetZip = rilis.assets.find(a => a && a.name === 'hara-web.zip' && a.browser_download_url);
    if (asetZip) {
      const stempel = String(asetZip.updated_at || rilis.published_at || rilis.target_commitish || '').trim();
      if (stempel) {
        return {
          versi: 'ota-' + stempel.replace(/[^0-9A-Za-z_-]/g, '').slice(0, 18),
          url: asetZip.browser_download_url,
          dibuat: stempel,
        };
      }
    }
  }
  return null;
}

export async function versiLokal() {
  try {
    if (typeof fetch !== 'function') return null;
    const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r || !r.ok) return null;
    const data = parseJsonPembaruan(await r.text());
    return (data && typeof data.versi === 'string' && data.versi.trim()) || null;
  } catch { return null; }
}

function bacaSiap() {
  try { return JSON.parse(localStorage.getItem(KUNCI_SIAP) || 'null'); } catch { return null; }
}

function adaModalTerbuka() {
  if (typeof document === 'undefined') return false;
  return !!(
    document.getElementById('ft-modal') ||
    document.getElementById('pmb-latar') ||
    document.querySelector('#pal.on, #sheet.on, #scrim.on, .pop.on, [role="dialog"]:not([hidden])')
  );
}

const GAYA = `
.pmb-latar{position:fixed;inset:0;z-index:200;background:rgba(10,10,12,.5);display:flex;align-items:center;justify-content:center;padding:24px;opacity:0;transition:opacity .18s}
.pmb-latar.on{opacity:1}
.pmb-kartu{width:100%;max-width:340px;background:var(--surface,#1E1D19);color:var(--text,#F3F2EC);border:1px solid var(--border,rgba(255,255,255,.12));border-radius:22px;padding:22px 20px 16px;box-shadow:0 18px 48px rgba(0,0,0,.35);font-family:var(--sans,system-ui)}
.pmb-kartu h3{margin:0 0 8px;font-family:var(--serif,serif);font-weight:400;font-size:22px}
.pmb-kartu p{margin:0 0 18px;font-size:14.5px;line-height:1.5;color:var(--muted,rgba(243,242,236,.72))}
.pmb-aksi{display:flex;gap:10px;justify-content:flex-end}
.pmb-aksi button{border:0;border-radius:999px;padding:10px 16px;font:inherit;font-size:14px;font-weight:500;cursor:pointer}
.pmb-nanti{background:transparent;color:var(--muted,rgba(243,242,236,.72))}
.pmb-ya{background:var(--accent,#A9CFA6);color:#13201A}
`;

async function pasangPembaruan(versi, id, up) {
  localStorage.setItem(KUNCI_DICOBA, versi);
  await up.set({ id });
  if (typeof up.reload === 'function') {
    await up.reload();
    return true;
  }
  toast(tr('Tutup lalu buka lagi Hara untuk memakai versi {v}', { v: versi }));
  return false;
}

export function tutupDialogPembaruan() {
  const latar = typeof document !== 'undefined' ? document.getElementById('pmb-latar') : null;
  if (!latar) return false;
  latar.classList.remove('on');
  setTimeout(() => latar.remove(), 200);
  return true;
}

function tampilkanDialog(versi, id, up) {
  if (typeof document === 'undefined' || document.getElementById('pmb-latar')) return;
  if (!document.getElementById('pmb-gaya')) {
    const st = document.createElement('style');
    st.id = 'pmb-gaya';
    st.textContent = GAYA;
    document.head.appendChild(st);
  }
  const latar = document.createElement('div');
  latar.id = 'pmb-latar';
  latar.className = 'pmb-latar';
  latar.innerHTML = `<div class="pmb-kartu" role="dialog" aria-modal="true" aria-labelledby="pmb-judul">
    <h3 id="pmb-judul">${tr('Pembaruan tersedia')}</h3>
    <p>${tr('Hara versi {v} sudah diunduh. Pasang sekarang? Aplikasi akan dibuka ulang otomatis.', { v: versi })}</p>
    <div class="pmb-aksi">
      <button type="button" class="pmb-nanti" id="pmb-nanti">${tr('Nanti')}</button>
      <button type="button" class="pmb-ya" id="pmb-ya">${tr('Perbarui sekarang')}</button>
    </div></div>`;
  document.body.appendChild(latar);
  requestAnimationFrame(() => latar.classList.add('on'));

  latar.addEventListener('click', e => {
    if (e.target === latar) tutupDialogPembaruan();
  });
  document.getElementById('pmb-nanti').onclick = tutupDialogPembaruan;
  document.getElementById('pmb-ya').onclick = async () => {
    try {
      await pasangPembaruan(versi, id, up);
    } catch {
      toast(tr('Pembaruan gagal dipasang. Coba lagi nanti.'));
      tutupDialogPembaruan();
    }
  };
}

/** Cek & unduh pembaruan dari GitHub.
 *  opsi.manual: true ketika ditekan dari tombol Pengaturan (melewati lock gagal sebelumnya).
 *  opsi.autoTerapkan: true untuk langsung menerapkan pembaruan otomatis saat aman di Beranda. */
export async function cekDanUnduh(up, opsi = {}) {
  const manual = !!opsi.manual;
  const autoTerapkan = opsi.autoTerapkan !== false;
  const lokal = await versiLokal();
  const remote = await ambilDataPembaruan();
  if (!remote || !remote.versi || !remote.url) {
    throw new Error(tr('Data pembaruan tidak terbaca'));
  }
  if (lokal && remote.versi === lokal) {
    return { status: 'terbaru', versi: lokal };
  }

  /* Sudah pernah dipasang tapi dikembalikan oleh plugin (gagal) — jangan ulangi otomatis,
     tetapi izinkan pengguna mencoba lagi saat klik "Cek sekarang" manual. */
  if (!manual && localStorage.getItem(KUNCI_DICOBA) === remote.versi) {
    return { status: 'gagal-sebelumnya', versi: remote.versi };
  }
  if (manual) {
    try { localStorage.removeItem(KUNCI_DICOBA); } catch {}
  }

  const siap = bacaSiap();
  let bundleId = (siap && siap.versi === remote.versi && siap.id) ? siap.id : null;
  let statusAwal = bundleId ? 'siap' : 'diunduh';

  if (!bundleId) {
    await pantauProses('pembaruan',async()=>{
      const info = await up.download({ version: remote.versi, url: remote.url });
      bundleId = info && info.id;
      if (!bundleId) throw new Error(tr('Bundel pembaruan tidak valid'));
      localStorage.setItem(KUNCI_SIAP, JSON.stringify({ versi: remote.versi, id: bundleId }));
    });
  }

  /* Auto-update langsung tanpa klik repot saat pengguna berada di Beranda dan tidak ada modal terbuka. */
  if (autoTerapkan && !manual && cur === 'home' && !adaModalTerbuka()) {
    try {
      toast(tr('Memasang pembaruan {v}…', { v: remote.versi }));
      await new Promise(r => setTimeout(r, 750));
      await pasangPembaruan(remote.versi, bundleId, up);
      return { status: 'dipasang-otomatis', versi: remote.versi };
    } catch {
      /* Bila auto-reload gagal, jatuh ke dialog manual */
    }
  }

  tampilkanDialog(remote.versi, bundleId, up);
  return { status: statusAwal, versi: remote.versi };
}

/* Tombol "Cek sekarang" di Pengaturan. */
async function cekManual(btn) {
  const up = plugin('CapacitorUpdater');
  if (!up) { toast(tr('Pembaruan hanya ada di aplikasi Android')); return; }
  if (sedangMengecek) return;
  sedangMengecek = true;
  const labelLama = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = tr('Mengecek…');
  }
  try {
    const hasil = await cekDanUnduh(up, { manual: true, autoTerapkan: false });
    const pesan = {
      terbaru: tr('Hara sudah versi terbaru ({v})', { v: hasil.versi }),
      siap: tr('Pembaruan {v} siap dipasang', { v: hasil.versi }),
      diunduh: tr('Pembaruan {v} sudah diunduh', { v: hasil.versi }),
      'gagal-sebelumnya': tr('Pembaruan {v} sebelumnya gagal dipasang', { v: hasil.versi }),
    }[hasil.status];
    if (pesan) toast(pesan);
  } catch (e) {
    toast(tr('Cek pembaruan gagal: {err}', { err: (e && e.message) ? e.message : tr('jaringan bermasalah') }));
  } finally {
    sedangMengecek = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = labelLama || tr('Cek sekarang');
    }
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest && e.target.closest('[data-cek-pembaruan]');
    if (btn) cekManual(btn);
  });
}

let _mulaiDipasang = false;

export function mulaiPembaruan() {
  const up = plugin('CapacitorUpdater');
  if (!up) return;

  up.notifyAppReady().catch(() => {});

  // Versi baru sudah aktif: beri tahu sekali, lalu bersihkan status unduhan.
  versiLokal().then(v => {
    if (!v) return;
    const terakhir = localStorage.getItem(KUNCI_TERPASANG);
    localStorage.setItem(KUNCI_TERPASANG, v);
    const siap = bacaSiap();
    if (siap && siap.versi === v) localStorage.removeItem(KUNCI_SIAP);
    if (terakhir && terakhir !== v) toast(tr('Hara diperbarui ke versi {v}', { v }));
  });

  const jalankanCekLatar = () => {
    if (sedangMengecek) return;
    terakhirCekMs = Date.now();
    sedangMengecek = true;
    cekDanUnduh(up, { manual: false, autoTerapkan: true })
      .catch(() => {})
      .finally(() => { sedangMengecek = false; });
  };

  setTimeout(jalankanCekLatar, 2000);

  if (!_mulaiDipasang && typeof document !== 'undefined') {
    _mulaiDipasang = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - terakhirCekMs >= JEDA_CEK_RESUME_MS) {
        jalankanCekLatar();
      }
    });
  }
}
