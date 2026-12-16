/* Arsip Bulan — pintu masuk tersembunyi untuk akses pemilik Hira.
   Tidak ada kode asli di berkas ini. Verifikasi memakai verifier PBKDF2
   dari `verifier-arsip-hira.js`; keberhasilan disimpan per perangkat oleh
   `owner-bond.js`. UI sengaja netral dan tidak muncul di layar chat. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { pilihKarakter } from './karakter.js?v=20261216024527';
import { pilihSesiUntukKarakter } from './simpan.js?v=20261216024527';
import { bersihkanKvCacheLokal } from './mesin-llm.js?v=20261216024527';
import { bukaArsipHira } from './owner-bond.js?v=20261216024527';

export const DURASI_TEKAN_ARSIP_MS = 1500;
const ID_KARAKTER_HIRA = 'maou-sylvaine';

let overlay = null;
let elemenSebelumnya = null;
let sedangMemeriksa = false;
let terakhirTerpicu = 0;
let dibukaPada = 0;

export function tutupPanelArsipHira() {
  if (!overlay) return false;
  overlay.remove();
  overlay = null;
  sedangMemeriksa = false;
  dibukaPada = 0;
  if (elemenSebelumnya && typeof elemenSebelumnya.focus === 'function') {
    try { elemenSebelumnya.focus(); } catch { /* fokus boleh gagal setelah render */ }
  }
  elemenSebelumnya = null;
  return true;
}

function tampilkanGalat(pesan) {
  const el = overlay?.querySelector('[data-arsip-galat]');
  if (!el) return;
  el.textContent = pesan;
  el.hidden = !pesan;
}

function aturSedangMemeriksa(aktif) {
  sedangMemeriksa = !!aktif;
  const btn = overlay?.querySelector('[data-arsip-kirim]');
  const input = overlay?.querySelector('[name="kode-arsip"]');
  if (btn) {
    btn.disabled = sedangMemeriksa;
    btn.textContent = sedangMemeriksa ? tr('Memeriksa…') : tr('Buka Arsip');
  }
  if (input) input.readOnly = sedangMemeriksa;
}

async function kirimKode(event) {
  event.preventDefault();
  if (sedangMemeriksa || !overlay) return;
  const input = overlay.querySelector('[name="kode-arsip"]');
  const kode = String(input?.value || '');
  if (!kode.trim()) {
    tampilkanGalat(tr('Masukkan kode arsip.'));
    input?.focus();
    return;
  }

  aturSedangMemeriksa(true);
  tampilkanGalat('');
  try {
    const hasil = await bukaArsipHira(ID_KARAKTER_HIRA, kode);
    if (!hasil.ok) {
      const pesan = hasil.ditunda
        ? tr('Coba lagi dalam {n} detik.', { n: hasil.sisaDetik || 15 })
        : (hasil.galat
          ? tr('Arsip belum dapat dibuka di perangkat ini.')
          : tr('Kode arsip tidak sesuai.'));
      tampilkanGalat(pesan);
      aturSedangMemeriksa(false);
      input?.focus();
      input?.select();
      return;
    }

    tutupPanelArsipHira();
    pilihKarakter(ID_KARAKTER_HIRA);
    pilihSesiUntukKarakter(ID_KARAKTER_HIRA, { kompartemen: 'owner' });
    bersihkanKvCacheLokal();
    toast(tr('Arsip terbuka'));
    go('asisten', { arah: 'balik' });
  } catch {
    tampilkanGalat(tr('Arsip belum dapat dibuka di perangkat ini.'));
    aturSedangMemeriksa(false);
  }
}

export function bukaPanelArsipHira() {
  if (typeof document === 'undefined') return false;
  if (overlay) {
    overlay.querySelector('[name="kode-arsip"]')?.focus();
    return true;
  }
  elemenSebelumnya = document.activeElement;
  dibukaPada = Date.now();
  overlay = document.createElement('div');
  overlay.className = 'as-overlay arsip-bulan-overlay';
  overlay.innerHTML = `<section class="arsip-bulan-modal" role="dialog" aria-modal="true"
    aria-labelledby="arsip-bulan-judul" aria-describedby="arsip-bulan-desc">
    <header class="arsip-bulan-hd">
      <div>
        <span class="arsip-bulan-kicker">${esc(tr('Arsip pribadi'))}</span>
        <h2 id="arsip-bulan-judul">${esc(tr('Buka Arsip'))}</h2>
      </div>
      <button type="button" class="arsip-bulan-tutup" data-arsip-tutup aria-label="${esc(tr('Tutup'))}">✕</button>
    </header>
    <form class="as-form" id="form-arsip-bulan" autocomplete="off">
      <p class="arsip-bulan-desc" id="arsip-bulan-desc">${esc(tr('Masukkan kode untuk membuka arsip yang tersimpan di perangkat ini.'))}</p>
      <label class="as-field">
        <span>${esc(tr('Kode arsip'))}</span>
        <input type="password" name="kode-arsip" required maxlength="80" autocomplete="off"
          autocapitalize="off" spellcheck="false" inputmode="text" enterkeyhint="done"
          data-lpignore="true" data-1p-ignore="true" data-bwignore="true" placeholder="••••••••">
      </label>
      <p class="arsip-bulan-galat" data-arsip-galat role="alert" hidden></p>
      <div class="arsip-bulan-acts">
        <button type="button" class="as-btn-sek-pill" data-arsip-tutup>${esc(tr('Batal'))}</button>
        <button type="submit" class="as-btn-utama" data-arsip-kirim>${esc(tr('Buka Arsip'))}</button>
      </div>
    </form>
  </section>`;
  document.body.appendChild(overlay);

  overlay.addEventListener('click', e => {
    if (sedangMemeriksa) return;
    if (e.target.closest?.('[data-arsip-tutup]')) {
      tutupPanelArsipHira();
      return;
    }
    /* Abaikan klik backdrop sesaat setelah tekan-tahan selesai agar panel
       tidak langsung tertutup oleh pointerup/click yang sama. */
    if (e.target === overlay && Date.now() - dibukaPada >= 300) {
      tutupPanelArsipHira();
    }
  });
  overlay.querySelector('#form-arsip-bulan')?.addEventListener('submit', kirimKode);
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !sedangMemeriksa) {
      e.preventDefault();
      tutupPanelArsipHira();
      return;
    }
    if (e.key !== 'Tab') return;
    const fokus = [...overlay.querySelectorAll('button:not([disabled]), input:not([disabled])')]
      .filter(el => el.offsetParent !== null);
    if (!fokus.length) return;
    const pertama = fokus[0];
    const terakhir = fokus[fokus.length - 1];
    if (e.shiftKey && document.activeElement === pertama) {
      e.preventDefault();
      terakhir.focus();
    } else if (!e.shiftKey && document.activeElement === terakhir) {
      e.preventDefault();
      pertama.focus();
    }
  });

  const fokusAwal = () => overlay?.querySelector('[name="kode-arsip"]')?.focus();
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fokusAwal);
  else setTimeout(fokusAwal, 0);
  return true;
}

/* Pasang gestur tekan-tahan pada ornamen bulan. `root` dapat dirender ulang;
   dataset guard mencegah listener ganda pada node yang sama. */
export function pasangPemicuArsipHira(root = document, { durasiMs = DURASI_TEKAN_ARSIP_MS } = {}) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-arsip-hira]').forEach(target => {
    if (target.dataset.arsipBound === '1') return;
    target.dataset.arsipBound = '1';

    let timer = 0;
    let mulaiX = 0;
    let mulaiY = 0;
    let terpicu = false;

    const bersihkanTimer = () => {
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
    };
    const picu = () => {
      bersihkanTimer();
      terpicu = true;
      terakhirTerpicu = Date.now();
      bukaPanelArsipHira();
    };
    const mulai = (x = 0, y = 0) => {
      bersihkanTimer();
      terpicu = false;
      mulaiX = x;
      mulaiY = y;
      timer = setTimeout(picu, Math.max(10, Number(durasiMs) || DURASI_TEKAN_ARSIP_MS));
    };

    target.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      mulai(e.clientX || 0, e.clientY || 0);
    });
    target.addEventListener('pointermove', e => {
      if (!timer) return;
      if (Math.hypot((e.clientX || 0) - mulaiX, (e.clientY || 0) - mulaiY) > 10) {
        bersihkanTimer();
      }
    });
    target.addEventListener('pointerup', e => {
      bersihkanTimer();
      if (terpicu) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
    target.addEventListener('pointercancel', bersihkanTimer);
    target.addEventListener('pointerleave', bersihkanTimer);
    target.addEventListener('contextmenu', e => e.preventDefault());
    target.addEventListener('click', e => {
      if (Date.now() - terakhirTerpicu < 900) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    target.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        mulai();
      }
    });
    target.addEventListener('keyup', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      bersihkanTimer();
      if (terpicu) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
    target.addEventListener('blur', bersihkanTimer);
  });
}