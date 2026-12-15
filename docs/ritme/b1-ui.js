/* Ritme Harian — Komponen UI Batch 1 (modular renderer, 0 mutasi state).
   - #2 Grafik SVG Kurva Ganda Mood & Energi (7 / 30 / 90 hari)
   - #3 Pattern Finder (Korelasi Tag -> Mood & Energi)
   - #4 Year in Pixels (12 bulan × 31 hari)
   - #5 Kartu Keamanan AES-256 & Cadangan/Pulihkan JSON */

import { esc } from '../core/dom.js?v=20261215142330';
import { t as tr } from '../core/i18n.js?v=20261215142330';
import {
  infoMood, tanggalHariIniISO, geserTanggalISO,
  seriKurvaMoodEnergi, hitungKorelasiTag, bangunYearInPixels,
} from './logika.js?v=20261215142330';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderKurvaMoodEnergi(data, rentangHari = 30) {
  const seri = seriKurvaMoodEnergi(data, tanggalHariIniISO(), rentangHari, geserTanggalISO, infoMood);
  const isi = seri.filter(s => s.moodSkor !== null);
  const W = 560, H = 160, padL = 26, padR = 10, padT = 14, padB = 24;
  const cW = W - padL - padR, cH = H - padT - padB;
  const xAt = i => padL + (seri.length > 1 ? (i / (seri.length - 1)) * cW : cW / 2);
  const yAt = v => padT + ((5 - v) / 4) * cH;

  const buatPath = key => {
    let d = '';
    let mulai = true;
    seri.forEach((p, i) => {
      if (p[key] === null) { mulai = true; return; }
      d += `${mulai ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p[key]).toFixed(1)} `;
      mulai = false;
    });
    return d.trim();
  };

  const grid = [1, 2, 3, 4, 5].map(v => `<line x1="${padL}" y1="${yAt(v).toFixed(1)}" x2="${W - padR}" y2="${yAt(v).toFixed(1)}" stroke="var(--border)" stroke-width="1"/>
    <text x="${padL - 7}" y="${(yAt(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--muted)">${v}</text>`).join('');

  const titik = seri.map((p, i) => {
    if (p.moodSkor === null) return '';
    const tip = `${p.tanggal} · Mood ${p.moodSkor}/5 · Energi ${p.energi}/5`;
    return `<g><title>${esc(tip)}</title>
      <circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.moodSkor).toFixed(1)}" r="${rentangHari <= 30 ? 3.2 : 2}" fill="var(--accent)"/>
      <circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.energi).toFixed(1)}" r="${rentangHari <= 30 ? 2.6 : 1.6}" fill="#B5723A"/>
    </g>`;
  }).join('');

  return `<section class="rt-card">
    <div class="rt-card-head">
      <div>
        <h3 class="rt-card-title">${esc(tr('Kurva Mood & Energi'))}</h3>
        <span class="rt-sub">${esc(tr('Hijau: Mood · Oranye: Energi ({n} hari)', { n: rentangHari }))}</span>
      </div>
      <div class="rt-seg-mini">
        ${[7, 30, 90].map(n => `<button type="button" class="${rentangHari === n ? 'on' : ''}" data-rt-rentang="${n}">${n}</button>`).join('')}
      </div>
    </div>
    ${isi.length >= 2
      ? `<div class="rt-heat-wrap"><svg class="rt-curve-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Grafik kurva mood dan energi'))}">
          ${grid}
          <path d="${buatPath('moodSkor')}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${buatPath('energi')}" fill="none" stroke="#B5723A" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round" stroke-linejoin="round"/>
          ${titik}
        </svg></div>`
      : `<div class="rt-empty">${esc(tr('Catat minimal 2 hari untuk melihat kurva mood & energi.'))}</div>`}
  </section>`;
}

export function renderPatternFinder(data) {
  const list = hitungKorelasiTag(data, infoMood, tanggalHariIniISO(), geserTanggalISO, 90);
  if (!list.length) {
    return `<section class="rt-card">
      <h3 class="rt-card-title">${esc(tr('Pattern Finder (Tag → Mood)'))}</h3>
      <span class="rt-sub">${esc(tr('Gunakan tag saat check-in minimal beberapa hari untuk melihat pola pengaruh terhadap mood & energimu.'))}</span>
    </section>`;
  }
  const fmt = v => `${v > 0 ? '+' : ''}${v}`;
  return `<section class="rt-card">
    <h3 class="rt-card-title">${esc(tr('Pattern Finder (Tag → Mood)'))}</h3>
    <div class="rt-pattern-list">
      ${list.slice(0, 6).map(p => `<div class="rt-pattern-row">
        <span class="rt-tag on">${esc(tr(p.tag))} <small>(${p.jumlah}×)</small></span>
        <span class="rt-pattern-vals">
          <b class="${p.deltaMood >= 0 ? 'pos' : 'neg'}">Mood ${fmt(p.deltaMood)}</b>
          <b class="${p.deltaEnergi >= 0 ? 'pos' : 'neg'}">${esc(tr('Energi'))} ${fmt(p.deltaEnergi)}</b>
        </span>
      </div>`).join('')}
    </div>
  </section>`;
}

export function renderYearInPixels(data, tahun, tanggalAktif) {
  const yip = bangunYearInPixels(data, tahun);
  const blnSingkat = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  return `<section class="rt-card">
    <div class="rt-card-head">
      <div>
        <h3 class="rt-card-title">${esc(tr('Year in Pixels'))} · ${yip.tahun}</h3>
        <span class="rt-sub">${esc(tr('Satu tahun penuh dalam matriks mood harian. Ketuk sel untuk melompat ke tanggal.'))}</span>
      </div>
      <div style="display:flex;gap:5px">
        <button type="button" class="rt-icon-btn" data-rt-yip-geser="-1" aria-label="${esc(tr('Tahun sebelumnya'))}">‹</button>
        <button type="button" class="rt-icon-btn" data-rt-yip-geser="1" aria-label="${esc(tr('Tahun berikutnya'))}">›</button>
      </div>
    </div>
    <div class="rt-yip-wrap">
      <div class="rt-yip-grid">
        <span class="rt-yip-hdr"></span>
        ${blnSingkat.map(b => `<span class="rt-yip-hdr">${b}</span>`).join('')}
        ${Array.from({ length: 31 }, (_, dIdx) => {
          const dNum = dIdx + 1;
          return `<span class="rt-yip-day">${dNum}</span>` + yip.bulan.map(m => {
            const c = m.sel[dIdx];
            if (!c.ada) return `<span class="rt-yip-empty"></span>`;
            const bg = c.mood ? infoMood(c.mood).warna : (c.istirahat ? '#6A8EC2' : 'var(--sunken)');
            const ket = c.mood ? `${c.tanggal} · ${tr(infoMood(c.mood).nama)} (${c.energi}/5)` : (c.istirahat ? `${c.tanggal} · ${tr('Hari istirahat')}` : c.tanggal);
            return `<button type="button" class="rt-yip-cell ${c.tanggal === tanggalAktif ? 'now' : ''}" style="background:${bg}" data-rt-pilih-tgl="${c.tanggal}" title="${esc(ket)}" aria-label="${esc(ket)}"></button>`;
          }).join('');
        }).join('')}
      </div>
    </div>
  </section>`;
}

export function renderKartuKeamananRitme(data, terenkripsi) {
  return `<section class="rt-card">
    <div class="rt-card-head">
      <h3 class="rt-card-title">${esc(tr('Keamanan & Data'))}</h3>
      <span class="rt-tag ${terenkripsi ? 'on' : ''}">${ico(terenkripsi ? 'i-lock' : 'i-unlock', 'ico-sm')} ${esc(terenkripsi ? tr('Terenkripsi AES-256') : tr('Belum dikunci'))}</span>
    </div>
    <span class="rt-sub">${esc(tr('Saat dienkripsi, jurnal mood disimpan lokal dengan AES-GCM 256-bit dan berhenti menyalin isi mentah ke Beranda.'))}</span>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${terenkripsi
        ? `<button type="button" class="rt-btn soft sm" data-rt-kunci-sekarang>${ico('i-lock')} ${esc(tr('Kunci Sekarang'))}</button>
           <button type="button" class="rt-btn soft sm" data-rt-buka-ganti-kunci>${ico('i-key')} ${esc(tr('Ganti Frasa'))}</button>
           <button type="button" class="rt-btn soft sm" data-rt-buka-nonaktif>${ico('i-unlock')} ${esc(tr('Hapus Kunci'))}</button>`
        : `<button type="button" class="rt-btn primary sm" data-rt-buka-kunci-baru>${ico('i-lock')} ${esc(tr('Aktifkan Kunci Sandi'))}</button>`}
    </div>
    ${terenkripsi ? `<div class="rt-energy-row" style="font-size:12.5px">
      <label for="rt-autolock">${esc(tr('Kunci otomatis saat diam'))}</label>
      <select id="rt-autolock" class="rt-select" data-rt-autolock style="height:34px">
        ${[[0, tr('Mati')], [5, '5 m'], [15, '15 m'], [30, '30 m']].map(([v, l]) => `<option value="${v}" ${data.autoLockMenit === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
      </select>
    </div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type="button" class="rt-btn soft sm" data-rt-ekspor-csv>${ico('i-dl')} ${esc(tr('Ekspor CSV'))}</button>
      <button type="button" class="rt-btn soft sm" data-rt-ekspor-json>${ico('i-save')} ${esc(tr('Cadangkan JSON'))}</button>
      <button type="button" class="rt-btn primary sm" data-rt-buka-ekspor-enc>${ico('i-lock')} ${esc(tr('Cadangan Terenkripsi'))}</button>
      <button type="button" class="rt-btn soft sm" data-rt-impor-json-btn>${ico('i-folder')} ${esc(tr('Pulihkan JSON'))}</button>
    </div>
  </section>`;
}
