/* C3.6 · Blok Grafik & Chart Otomatis Offline (/chart):
   Render SVG tajam 100% lokal (Bar, Line, Pie/Donut, Horizontal Progress) dari:
   - Data "Label: Nilai" per baris (mendukung 28rb / 1,5jt / Rp 45.000)
   - Atau ditarik 1-ketuk langsung dari blok Tabel di catatan yang sama! */

import { esc } from '../../core/dom.js?v=20261215052722';
import { t as tr } from '../../core/i18n.js?v=20261215052722';
import { parseAngkaPintar } from './blok-calc.js?v=20261215052722';

export const TIPE_CHART = Object.freeze(['bar', 'line', 'pie', 'progress']);

const PALET = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#FF375F', '#64D2FF', '#AC8E68', '#5E5CE6'];

/** Parse teks "Label: Nilai" atau "Label, Nilai" menjadi daftar { label, nilai }. */
export function parseDataChart(teks) {
  const hasil = [];
  for (const baris of String(teks || '').split('\n')) {
    const s = baris.trim();
    if (!s || s.startsWith('#') || s.startsWith('//')) continue;
    const m = /^(.+?)\s*[:=,\t|]\s*(?:rp\.?\s*|\$)?([-\d.,]+(?:rb|jt|ribu|juta|k|miliar)?)\s*%?$/i.exec(s);
    if (!m) continue;
    const label = m[1].trim();
    const nilai = parseAngkaPintar(m[2]);
    if (label && Number.isFinite(nilai)) hasil.push({ label, nilai });
  }
  return hasil;
}

/** Konversi struktur blok tabel (`{ rows }` dengan baris 0 = header) menjadi daftar { label, nilai }. */
export function dataChartDariTabel(tabelMeta) {
  if (!tabelMeta || !Array.isArray(tabelMeta.rows)) return [];
  const dataRows = tabelMeta.rows.length > 1 ? tabelMeta.rows.slice(1) : tabelMeta.rows;
  const items = [];
  for (const row of dataRows) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const label = String(row[0] || '').trim();
    if (!label) continue;
    /* Cari kolom numerik pertama mulai dari indeks 1 */
    let angka = NaN;
    for (let c = 1; c < row.length; c++) {
      const bersih = String(row[c] || '').replace(/^rp\.?\s*/i, '').replace(/%$/, '').trim();
      const v = parseAngkaPintar(bersih);
      if (Number.isFinite(v)) { angka = v; break; }
    }
    if (Number.isFinite(angka)) items.push({ label, nilai: angka });
  }
  return items;
}

function fmtRingkas(n) {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (abs >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'jt';
  if (abs >= 10_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'rb';
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Render grafik SVG 100% offline & responsif. */
export function renderSvgChart({ tipe = 'bar', items = [] }) {
  const jenis = TIPE_CHART.includes(tipe) ? tipe : 'bar';
  const data = Array.isArray(items) ? items.filter(x => x && Number.isFinite(x.nilai)) : [];
  if (!data.length) {
    return `<div class="chart-empty">${esc(tr('Tambahkan data "Label: Angka" untuk menampilkan grafik.'))}</div>`;
  }

  if (jenis === 'progress') {
    const maks = Math.max(...data.map(d => Math.abs(d.nilai)), 1);
    return `<div class="chart-prog-list">${data.map((d, i) => {
      const pct = Math.max(0, Math.min(100, Math.round((Math.max(0, d.nilai) / maks) * 100)));
      const col = PALET[i % PALET.length];
      return `<div class="chart-prog-row">
        <div class="chart-prog-hd"><span>${esc(d.label)}</span><b>${esc(fmtRingkas(d.nilai))}</b></div>
        <div class="chart-prog-track"><div class="chart-prog-fill" style="width:${pct}%;background:${col}"></div></div>
      </div>`;
    }).join('')}</div>`;
  }

  if (jenis === 'pie') {
    const pos = data.filter(d => d.nilai > 0);
    const total = pos.reduce((a, b) => a + b.nilai, 0) || 1;
    const r = 68, cx = 86, cy = 86, kel = 2 * Math.PI * r;
    let offset = 0;
    const segs = pos.map((d, i) => {
      const frak = d.nilai / total;
      const len = frak * kel;
      const col = PALET[i % PALET.length];
      const svgSeg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col}" stroke-width="26"
        stroke-dasharray="${len.toFixed(2)} ${(kel - len).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      offset += len;
      return { svgSeg, col, d, pct: Math.round(frak * 100) };
    });
    return `<div class="chart-pie-wrap">
      <svg class="chart-svg chart-svg-pie" viewBox="0 0 172 172" role="img" aria-label="${esc(tr('Grafik donat'))}">
        ${segs.map(s => s.svgSeg).join('')}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="chart-pie-t">${esc(fmtRingkas(total))}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" class="chart-pie-s">${esc(tr('Total'))}</text>
      </svg>
      <div class="chart-leg">${segs.map(s => `<div class="chart-leg-i">
        <i style="background:${s.col}"></i><span class="chart-leg-n">${esc(s.d.label)}</span>
        <b>${s.pct}%</b>
      </div>`).join('')}</div>
    </div>`;
  }

  /* Bar Chart atau Line Chart */
  const W = 440, H = 200, padL = 42, padR = 16, padT = 20, padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maks = Math.max(...data.map(d => d.nilai), 1);
  const min = Math.min(0, ...data.map(d => d.nilai));
  const rentang = (maks - min) || 1;
  const yUntuk = v => padT + plotH - ((v - min) / rentang) * plotH;

  /* 3 garis grid horizontal */
  const grids = [0, 0.5, 1].map(f => {
    const val = min + f * rentang;
    const y = yUntuk(val);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" class="chart-grid"/>
      <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="chart-ax">${esc(fmtRingkas(val))}</text>`;
  }).join('');

  let isiPlot = '';
  if (jenis === 'bar') {
    const step = plotW / data.length;
    const bw = Math.min(44, Math.max(12, step * 0.58));
    const y0 = yUntuk(0);
    isiPlot = data.map((d, i) => {
      const x = padL + i * step + (step - bw) / 2;
      const y = yUntuk(d.nilai);
      const bh = Math.max(2, Math.abs(y0 - y));
      const yt = Math.min(y, y0);
      const col = PALET[i % PALET.length];
      const lbl = d.label.length > 9 ? d.label.slice(0, 8) + '…' : d.label;
      return `<rect x="${x.toFixed(1)}" y="${yt.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${col}"/>
        <text x="${(x + bw / 2).toFixed(1)}" y="${(yt - 5).toFixed(1)}" text-anchor="middle" class="chart-val">${esc(fmtRingkas(d.nilai))}</text>
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" class="chart-ax">${esc(lbl)}</text>`;
    }).join('');
  } else {
    /* Line chart */
    const step = data.length > 1 ? plotW / (data.length - 1) : 0;
    const pts = data.map((d, i) => ({
      x: data.length > 1 ? padL + i * step : padL + plotW / 2,
      y: yUntuk(d.nilai),
      d,
    }));
    const poly = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = `${padL},${yUntuk(0).toFixed(1)} ${poly} ${pts[pts.length - 1].x.toFixed(1)},${yUntuk(0).toFixed(1)}`;
    isiPlot = `<polygon points="${area}" fill="#0A84FF" opacity="0.14"/>
      <polyline points="${poly}" fill="none" stroke="#0A84FF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map(p => {
        const lbl = p.d.label.length > 9 ? p.d.label.slice(0, 8) + '…' : p.d.label;
        return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" fill="#0A84FF" stroke="var(--bg,#fff)" stroke-width="2"/>
          <text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" class="chart-val">${esc(fmtRingkas(p.d.nilai))}</text>
          <text x="${p.x.toFixed(1)}" y="${H - 12}" text-anchor="middle" class="chart-ax">${esc(lbl)}</text>`;
      }).join('')}`;
  }

  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Grafik data'))}">${grids}${isiPlot}</svg>`;
}

export const CONTOH_CHART = `Makan: 850rb\nTransport: 320rb\nBelajar: 450rb\nTabungan: 1.2jt`;

export function renderHtmlBlokChart({ tipe = 'bar', judul = '', data = CONTOH_CHART } = {}) {
  const j = TIPE_CHART.includes(tipe) ? tipe : 'bar';
  const items = parseDataChart(data);
  const labelTipe = { bar: tr('Batang'), line: tr('Garis'), pie: tr('Donat'), progress: tr('Progres') };
  return `<div class="chart-hd" contenteditable="false">
      <span class="chart-title" data-chart-title>${esc(judul || tr('Grafik Data'))}</span>
      <div class="chart-tabs">${TIPE_CHART.map(t =>
        `<button type="button" class="chart-tab${t === j ? ' on' : ''}" data-chart-tipe="${t}">${esc(labelTipe[t])}</button>`
      ).join('')}
        <button type="button" class="chart-tab" data-chart-edit>${esc(tr('Data'))}</button>
      </div>
    </div>
    <div class="chart-body" data-chart-body contenteditable="false">${renderSvgChart({ tipe: j, items })}</div>
    <div class="chart-ed" data-chart-ed hidden contenteditable="false">
      <input type="text" class="chart-in-j" data-chart-in-j value="${esc(judul)}" placeholder="${esc(tr('Judul grafik (opsional)'))}">
      <textarea class="chart-ta" data-chart-ta rows="4" spellcheck="false" placeholder="${esc(tr('Format per baris: Label: Nilai'))}">${esc(data)}</textarea>
    </div>`;
}
