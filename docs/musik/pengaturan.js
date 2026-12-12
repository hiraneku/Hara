/* Layar "Pengaturan Musik" (view 'musik-set'). Berisi:
   - Sleep timer (waktu, setelah lagu ini, setelah daftar habis), dengan pilihan lanjutan.
   - Crossfade (saklar dan durasi 1–10 detik).
   Pengaturan disimpan lewat set.js; keadaan sleep timer hanya di memori (tidur.js). */

import { cur, go } from '../core/router.js?v=20261212095459';
import { esc } from '../core/dom.js?v=20261212095459';
import { t as tr } from '../core/i18n.js?v=20261212095459';
import { toast } from '../core/toast.js?v=20261212095459';
import * as M from './mesin.js?v=20261212095459';
import * as A from './aksi.js?v=20261212095459';
import * as S from './simpan.js?v=20261212095459';
import * as T from './tidur.js?v=20261212095459';
import { ambilSet, ubahSet } from './set.js?v=20261212095459';
import { ikon } from './ikon.js?v=20261212095459';
import { unduhCadanganMusik, pulihkanCadangan } from './cadangan.js?v=20261212095459';
import { TIDUR_MODE, TIDUR_PRESET, TIDUR_MENIT_MAKS, CROSSFADE_MIN, CROSSFADE_MAKS, FILTER_DURASI_PRESET } from './logika.js?v=20261212095459';

/* Label singkat agar muat dalam tiga kolom pada layar kecil. */
const LABEL_TIDUR = { waktu: 'Waktu', lagu: 'Lagu ini', daftar: 'Daftar habis' };
let modeCadangan = 'gabung';

function segar() {
  if (cur === 'musik-set') go('musik-set', { segar: true });
}

function keteranganTidur() {
  const ti = T.tidurInfo();
  if (!ti.aktif) return tr('Mati');
  if (ti.mode === 'waktu') return `${tr('Berhenti sekitar pukul')} ${T.jamBerhenti()}`;
  if (ti.mode === 'lagu') return tr('Berhenti setelah lagu ini selesai');
  return `${tr('Berhenti setelah daftar habis')} (${ti.hitung} ${tr('dari')} ${ti.panjang} ${tr('lagu')})`;
}

function kartuTidur(set) {
  const ti = T.tidurInfo();
  const mode = TIDUR_MODE.map(m => `<button type="button" class="mus-pg-opsi${set.tidurMode === m ? ' on' : ''}" data-set="tidur-mode" data-nilai="${m}" aria-pressed="${set.tidurMode === m}">${tr(LABEL_TIDUR[m])}</button>`).join('');
  const lanjutan = set.tidurMode === 'waktu' ? `
    <div class="mus-pg-baris mus-pg-baris-label"><span class="mus-pg-label">${tr('Durasi')}</span><span class="mus-pg-sub">${tr('menit')}</span></div>
    <div class="mus-pg-grid4" role="group" aria-label="${tr('Menit')}">
      ${TIDUR_PRESET.map(m => `<button type="button" class="mus-pg-opsi${set.tidurMenit === m ? ' on' : ''}" data-set="tidur-menit" data-nilai="${m}" aria-pressed="${set.tidurMenit === m}">${m}</button>`).join('')}
    </div>
    <div class="mus-pg-baris">
      <span>${tr('Menit kustom')}</span>
      <span class="mus-pg-input"><input type="number" class="mus-angka" min="1" max="${TIDUR_MENIT_MAKS}" step="1" value="${set.tidurMenit}" data-set-input="tidur-menit" aria-label="${tr('Menit kustom')}"><em>${tr('menit')}</em></span>
    </div>
    <div class="mus-pg-baris"><label for="mus-fade-detik">${tr('Fade-out sebelum berhenti')}</label><output data-set-out="fade">${set.tidurFadeDetik} ${tr('detik')}</output></div>
    <input id="mus-fade-detik" type="range" class="mus-range" min="0" max="30" step="5" value="${set.tidurFadeDetik}" data-set-input="tidur-fade" aria-label="${tr('Durasi fade-out')}" aria-valuetext="${set.tidurFadeDetik} ${tr('detik')}">
    <div class="mus-pg-skala"><span>${tr('Mati')}</span><span>30 ${tr('detik')}</span></div>` : '';
  const tombol = ti.aktif
    ? `<button type="button" class="mus-pg-tombol" data-set="tidur-batal">${ikon('x')}<span>${tr('Batalkan timer')}</span></button>`
    : `<button type="button" class="mus-pg-tombol utama" data-set="tidur-mulai">${ikon('play')}<span>${tr('Mulai')}</span></button>`;
  return `<section class="mus-kartu mus-set-kartu mus-pg-kartu">
    <h3 class="mus-pg-judul">${tr('Sleep timer')}</h3>
    <p class="mus-pg-desc${ti.aktif ? ' aktif' : ''}" role="status" data-set-status="tidur">${tr('Status')}: ${keteranganTidur()}</p>
    <div class="mus-pg-baris mus-pg-baris-label"><span class="mus-pg-label">${tr('Berhenti')}</span></div>
    <div class="mus-pg-seg" role="group" aria-label="${tr('Mode sleep timer')}">${mode}</div>
    ${lanjutan}
    ${tombol}
    <p class="mus-pg-desc mus-pg-catatan">${tr('Fade-out dapat diatur untuk timer berbatas waktu. Timer bisa tertunda jika aplikasi berjalan di latar.')}</p>
  </section>`;
}

function kartuCrossfade(set) {
  const cf = set.crossfade;
  return `<section class="mus-kartu mus-set-kartu mus-pg-kartu">
    <div class="mus-pg-head">
      <div>
        <h3 class="mus-pg-judul">${tr('Crossfade')}</h3>
        <p class="mus-pg-desc">${tr('Memudarkan audio yang sedang diputar sambil menaikkan volume audio berikutnya agar transisinya halus.')}</p>
      </div>
      <button type="button" class="mus-saklar${cf.aktif ? ' on' : ''}" role="switch" aria-checked="${cf.aktif}" aria-label="${tr('Crossfade')}" data-set="cf-aktif"><span></span></button>
    </div>
    <div class="mus-pg-baris mus-pg-baris-label">
      <span class="mus-pg-label">${tr('Durasi')}</span>
      <output class="mus-pg-nilai" data-set-out="cf-detik">${cf.detik} ${tr('detik')}</output>
    </div>
    <div class="mus-pg-geser${cf.aktif ? '' : ' mati'}">
      <input type="range" class="mus-range" min="${CROSSFADE_MIN}" max="${CROSSFADE_MAKS}" step="1" value="${cf.detik}" data-set-input="cf-detik" aria-label="${tr('Durasi crossfade')}"${cf.aktif ? '' : ' disabled'}>
      <div class="mus-pg-skala"><span>${CROSSFADE_MIN} ${tr('detik')}</span><span>${CROSSFADE_MAKS} ${tr('detik')}</span></div>
    </div>
    <div class="mus-pg-head mus-pg-pisah">
      <div>
        <h4 class="mus-pg-subjudul">${tr('Transisi gapless')}</h4>
        <p class="mus-pg-desc">${tr('Siapkan trek berikutnya lebih awal agar perpindahan album live tanpa jeda.')}</p>
      </div>
      <button type="button" class="mus-saklar${set.gapless ? ' on' : ''}" role="switch" aria-checked="${set.gapless}" aria-label="${tr('Transisi gapless')}" data-set="gapless"><span></span></button>
    </div>
    <p class="mus-pg-desc mus-pg-catatan">${tr('Berlaku saat pindah ke lagu berikutnya, baik otomatis maupun lewat tombol Berikutnya.')}</p>
  </section>`;
}

function labelBalance(v) {
  const n = Math.round(Number(v) || 0);
  if (n === 0) return tr('Tengah');
  return n < 0 ? `${tr('Kiri')} ${Math.abs(n)}%` : `${tr('Kanan')} ${n}%`;
}

function kartuKeluaranAudio(set) {
  return `<section class="mus-kartu mus-set-kartu mus-pg-kartu">
    <div class="mus-pg-head">
      <div>
        <h3 class="mus-pg-judul">${tr('Kenyaringan & pembatas puncak')}</h3>
        <p class="mus-pg-desc">${tr('Normalisasi lokal menyeimbangkan tingkat lagu secara konservatif. Pembatas puncak tetap aktif untuk mengurangi risiko clipping; indikator tampil di pemutar.')}</p>
      </div>
      <button type="button" class="mus-saklar${set.normalisasiKenyaringan ? ' on' : ''}" role="switch" aria-checked="${set.normalisasiKenyaringan}" aria-label="${tr('Normalisasi kenyaringan')}" data-set="normalisasi"><span></span></button>
    </div>
    <div class="mus-pg-pisah">
      <div class="mus-pg-baris"><span class="mus-pg-label">${tr('Volume aplikasi')}</span><output class="mus-pg-nilai" data-set-out="volume-app">${set.volumeApp}%</output></div>
      <input type="range" class="mus-range" min="0" max="100" step="1" value="${set.volumeApp}" data-set-input="volume-app" aria-label="${tr('Volume aplikasi')}">
      <div class="mus-pg-baris mus-pg-baris-label"><span class="mus-pg-label">${tr('Keseimbangan stereo (L/R)')}</span><div class="mus-pg-inline"><output class="mus-pg-nilai" data-set-out="balance">${labelBalance(set.balance)}</output>${set.balance !== 0 ? `<button type="button" class="mus-chip mus-chip-hantu mus-chip-kecil" data-set="balance-reset">${tr('Tengah')}</button>` : ''}</div></div>
      <input type="range" class="mus-range" min="-100" max="100" step="1" value="${set.balance}" data-set-input="balance" aria-label="${tr('Keseimbangan stereo (L/R)')}"${set.audioMono ? ' disabled' : ''}>
      <div class="mus-pg-skala"><span>${tr('Kiri')}</span><span>${tr('Tengah')}</span><span>${tr('Kanan')}</span></div>
      <div class="mus-pg-head mus-pg-baris-label">
        <div>
          <h4 class="mus-pg-subjudul">${tr('Mode audio mono')}</h4>
          <p class="mus-pg-desc">${tr('Gabungkan kanal kiri dan kanan; berguna saat memakai satu earphone.')}</p>
        </div>
        <button type="button" class="mus-saklar${set.audioMono ? ' on' : ''}" role="switch" aria-checked="${set.audioMono}" aria-label="${tr('Mode audio mono')}" data-set="audio-mono"><span></span></button>
      </div>
      <div class="mus-pg-head mus-pg-baris-label">
        <div>
          <h4 class="mus-pg-subjudul">${tr('Mode hemat RAM (audio panjang)')}</h4>
          <p class="mus-pg-desc">${tr('Putar rekaman panjang (>15 menit) atau berkas besar lewat streaming agar memori tetap ringan.')}</p>
        </div>
        <button type="button" class="mus-saklar${set.hematRam ? ' on' : ''}" role="switch" aria-checked="${set.hematRam}" aria-label="${tr('Mode hemat RAM (audio panjang)')}" data-set="hemat-ram"><span></span></button>
      </div>
    </div>
    <p class="mus-pg-desc mus-pg-catatan">${tr('Analisis dilakukan saat lagu dimuat; tidak mengubah berkas asli.')}</p>
  </section>`;
}

function kartuFilterPerangkat(set) {
  const durasiBtn = FILTER_DURASI_PRESET.map(d => {
    const label = d === 0 ? tr('Semua') : `≥ ${d} ${tr('detik')}`;
    const on = set.filterDurasiMin === d;
    return `<button type="button" class="mus-pg-opsi${on ? ' on' : ''}" data-set="filter-durasi" data-nilai="${d}" aria-pressed="${on}">${label}</button>`;
  }).join('');
  const folderDaftar = S.semuaFolderPerangkat().slice(0, 8);
  const saranFolder = folderDaftar.length
    ? `<p class="mus-pg-desc mus-pg-catatan">${tr('Folder terdeteksi')}: ${esc(folderDaftar.join(', '))}</p>`
    : '';
  return `<section class="mus-kartu mus-set-kartu mus-pg-kartu">
    <h3 class="mus-pg-judul">${tr('Filter pustaka perangkat')}</h3>
    <p class="mus-pg-desc">${tr('Sembunyikan rekaman suara singkat atau batasi folder yang tampil dari penyimpanan Android.')}</p>
    <div class="mus-pg-baris mus-pg-baris-label"><span class="mus-pg-label">${tr('Durasi minimum')}</span></div>
    <div class="mus-pg-grid4" role="group" aria-label="${tr('Durasi minimum')}">${durasiBtn}</div>
    <div class="mus-pg-baris mus-pg-baris-label"><label class="mus-pg-label" for="mus-filter-folder">${tr('Filter folder')}</label></div>
    <input id="mus-filter-folder" type="text" class="mus-teks" maxlength="240" value="${esc(set.filterFolder || '')}" data-set-input="filter-folder" placeholder="${tr('Mis. Music, Download atau -WhatsApp, -Notifications')}" aria-label="${tr('Filter folder')}">
    <p class="mus-pg-desc mus-pg-catatan">${tr('Pisahkan dengan koma. Pakai awalan tanda minus (-) untuk mengecualikan folder; kosongkan untuk semua folder.')}</p>
    ${saranFolder}
  </section>`;
}

function kartuCadanganData() {
  return `<section class="mus-kartu mus-pg-kartu mus-cadangan-kartu" data-musik-cadangan>
    <h3 class="mus-pg-judul">${tr('Cadangan & pulihkan data Musik')}</h3>
    <p class="mus-pg-desc">${tr('Simpan atau pulihkan daftar putar, favorit, lirik, offset LRC, penanda, segmen loop, EQ, efek, dan riwayat dalam satu berkas JSON ringan (tanpa berkas audio).')}</p>
    <div class="mus-pg-baris mus-pg-baris-label"><span class="mus-pg-label">${tr('Mode pemulihan')}</span></div>
    <div class="mus-pg-seg mus-pg-seg2" role="group" aria-label="${tr('Mode pemulihan')}">
      <button type="button" class="mus-pg-opsi${modeCadangan === 'gabung' ? ' on' : ''}" data-set="cadangan-mode" data-nilai="gabung" aria-pressed="${modeCadangan === 'gabung'}">${tr('Gabung')}</button>
      <button type="button" class="mus-pg-opsi${modeCadangan === 'timpa' ? ' on' : ''}" data-set="cadangan-mode" data-nilai="timpa" aria-pressed="${modeCadangan === 'timpa'}">${tr('Timpa')}</button>
    </div>
    <div class="mus-cadangan-aksi">
      <button type="button" class="mus-pg-tombol utama" data-set="cadangan-ekspor">${ikon('ekspor')}<span>${tr('Ekspor cadangan JSON')}</span></button>
      <button type="button" class="mus-pg-tombol" data-set="cadangan-impor">${ikon('impor')}<span>${tr('Impor cadangan JSON')}</span></button>
      <input type="file" accept=".json,application/json" data-set-input="cadangan-berkas" hidden>
    </div>
  </section>`;
}

export function pengaturanView() {
  const set = ambilSet();
  return `<div class="mus mus-set" data-mus-root>
    <header class="mus-set-kepala">
      <span class="mus-set-ikon">${ikon('sliders')}</span>
      <div><h2 class="mus-set-h">${tr('Pengaturan Musik')}</h2>
      <p class="mus-catatan">${tr('Perilaku pemutar dan tampilan Musik')}</p></div>
    </header>
    <div class="mus-pg">
      ${kartuTidur(set)}
      ${kartuCrossfade(set)}
      ${kartuKeluaranAudio(set)}
      ${kartuFilterPerangkat(set)}
      ${kartuCadanganData()}
    </div>
  </div>`;
}

function mulaiTidurDariLayar() {
  const set = ambilSet();
  if (set.tidurMode !== 'waktu' && !M.keadaan().id) {
    toast(tr('Putar lagu dulu, lalu pilih mode ini'));
    return;
  }
  const ok = T.mulaiTidur({ mode: set.tidurMode, menit: set.tidurMenit, panjang: A.jumlahDaftarAktif(), fadeDetik: set.tidurFadeDetik });
  if (!ok) toast(tr('Daftar putar kosong'));
}

function onClick(e) {
  if (cur !== 'musik-set') return;
  const b = e.target.closest('[data-set]');
  if (!b || b.disabled) return;
  const set = ambilSet();
  switch (b.dataset.set) {
    case 'tidur-mode':
      ubahSet({ tidurMode: b.dataset.nilai });
      segar();
      return;
    case 'tidur-menit':
      ubahSet({ tidurMenit: Number(b.dataset.nilai) });
      segar();
      return;
    case 'tidur-mulai':
      mulaiTidurDariLayar();
      segar();
      return;
    case 'tidur-batal':
      T.batalTidur();
      segar();
      return;
    case 'cf-aktif':
      ubahSet({ crossfade: { aktif: !set.crossfade.aktif, detik: set.crossfade.detik } });
      A.batalRencana();
      segar();
      return;
    case 'normalisasi': {
      const normalisasiKenyaringan = !set.normalisasiKenyaringan;
      ubahSet({ normalisasiKenyaringan });
      M.aturNormalisasiKenyaringan(normalisasiKenyaringan);
      segar();
      return;
    }
    case 'gapless': {
      const gapless = !set.gapless;
      ubahSet({ gapless });
      A.batalRencana();
      segar();
      return;
    }
    case 'audio-mono': {
      const audioMono = !set.audioMono;
      ubahSet({ audioMono });
      M.aturKeluaranAudio({ audioMono });
      segar();
      return;
    }
    case 'hemat-ram': {
      ubahSet({ hematRam: !set.hematRam });
      segar();
      return;
    }
    case 'cadangan-mode': {
      modeCadangan = b.dataset.nilai === 'timpa' ? 'timpa' : 'gabung';
      segar();
      return;
    }
    case 'cadangan-ekspor': {
      unduhCadanganMusik();
      toast(tr('Cadangan data Musik diekspor'));
      return;
    }
    case 'cadangan-impor': {
      document.querySelector('[data-set-input="cadangan-berkas"]')?.click();
      return;
    }
    case 'balance-reset':
      ubahSet({ balance: 0 });
      M.aturKeluaranAudio({ balance: 0 });
      segar();
      return;
    case 'filter-durasi':
      ubahSet({ filterDurasiMin: Number(b.dataset.nilai) });
      A.batalRencana();
      segar();
      return;
    default:
  }
}

function onChange(e) {
  const t = e.target;
  if (!t || !t.matches) return;
  if (t.matches('[data-set-input="tidur-menit"]')) {
    const n = Math.round(Number(t.value));
    if (Number.isFinite(n) && n >= 1) ubahSet({ tidurMenit: Math.min(TIDUR_MENIT_MAKS, n) });
    segar();
    return;
  }
  if (t.matches('[data-set-input="tidur-fade"]')) { ubahSet({ tidurFadeDetik: Number(t.value) }); segar(); return; }
  if (t.matches('[data-set-input="cf-detik"]')) {
    const set = ambilSet();
    ubahSet({ crossfade: { aktif: set.crossfade.aktif, detik: Math.round(Number(t.value)) } });
    segar();
    return;
  }
  if (t.matches('[data-set-input="volume-app"]')) {
    const v = ubahSet({ volumeApp: Number(t.value) }).volumeApp;
    M.aturKeluaranAudio({ volumeApp: v });
    segar();
    return;
  }
  if (t.matches('[data-set-input="balance"]')) {
    const b = ubahSet({ balance: Number(t.value) }).balance;
    M.aturKeluaranAudio({ balance: b });
    segar();
    return;
  }
  if (t.matches('[data-set-input="filter-folder"]')) {
    ubahSet({ filterFolder: t.value });
    A.batalRencana();
    segar();
    return;
  }
  if (t.matches('[data-set-input="cadangan-berkas"]')) {
    const berkas = t.files && t.files[0];
    t.value = '';
    if (!berkas) return;
    berkas.text().then(teks => {
      const hasil = pulihkanCadangan(teks, { mode: modeCadangan });
      if (!hasil.ok) {
        toast(tr(hasil.alasan || 'Gagal memulihkan cadangan Musik'));
        return;
      }
      toast(`${tr('Cadangan Musik dipulihkan')} (${hasil.laguCocok} ${tr('lagu')})`);
      segar();
    }).catch(() => toast(tr('Gagal membaca berkas cadangan')));
  }
}

function onInput(e) {
  const t = e.target;
  if (t && t.matches && t.matches('[data-set-input="tidur-fade"]')) { const out = document.querySelector('[data-set-out="fade"]'); if (out) out.textContent = `${t.value} ${tr('detik')}`; t.setAttribute('aria-valuetext', `${t.value} ${tr('detik')}`); return; }
  if (t && t.matches && t.matches('[data-set-input="cf-detik"]')) {
    const out = document.querySelector('[data-set-out="cf-detik"]');
    if (out) out.textContent = `${t.value} ${tr('detik')}`;
    return;
  }
  if (t && t.matches && t.matches('[data-set-input="volume-app"]')) {
    const out = document.querySelector('[data-set-out="volume-app"]');
    if (out) out.textContent = `${t.value}%`;
    M.aturKeluaranAudio({ volumeApp: Number(t.value) });
    return;
  }
  if (t && t.matches && t.matches('[data-set-input="balance"]')) {
    const out = document.querySelector('[data-set-out="balance"]');
    if (out) out.textContent = labelBalance(Number(t.value));
    M.aturKeluaranAudio({ balance: Number(t.value) });
  }
}

export function pasangPengaturan() {
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  T.saatTidurBerubah(segar);
}
