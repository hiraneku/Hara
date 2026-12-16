/* ══ Antarmuka 4-Tab Calculator Suite Hara (Fokus Aplikasi Android & WebView) ══
   Kontrak router.js: renderKalkulator() wajib mengembalikan string HTML (<div class="kl-root" id="kl-root">...</div>). */

import { esc } from '../core/dom.js?v=20261216013918';
import { t as tr } from '../core/i18n.js?v=20261216013918';
import { toast } from '../core/toast.js?v=20261216013918';
import { state, save } from '../core/store.js?v=20261216013918';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216013918';
import { apakahDompetTerkunci, tambahTransaksi } from '../dompet/simpan.js?v=20261216013918';

import { hitungEkspresi, formatAngka } from './mesin.js?v=20261216013918';
import {
  hitungPersentase, hitungDiskon, hitungTip, hitungSplitBill,
  hitungSelisihTanggal, tambahKurangTanggal, hitungUsia,
  hitungPinjaman, hitungBungaSederhana, hitungBungaMajemukPro,
  hitungBbm, hitungBmi, hitungRasio, hitungIpk,
} from './khusus.js?v=20261216013918';
import { KATEGORI_KONVERTER, konversiDariSatuan, cariSatuan } from './konverter.js?v=20261216013918';
import {
  muatStateKalkulator, simpanPrefKalkulator,
  catatRiwayatKalkulator, beriLabelRiwayat, hapusRiwayatItem, bersihkanRiwayatKalkulator,
  operasiMemori, ubahKursOffline, toggleFavoritUnit,
  simpanSnapshotKalkulator, hapusSnapshotKalkulator, ambilRingkasanKalkulator,
} from './simpan.js?v=20261216013918';

let terpasang = false;

const todayIso = () => new Date().toISOString().slice(0, 10);
const rp = n => `Rp${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;

const ui = {
  tab: 'basic',        /* basic | sci | khusus | konverter */
  subKhusus: 'diskon', /* persen | diskon | tip | split | tanggal | usia | pinjaman | bunga | harian */
  ekspresi: '',
  secondFn: false,
  editLabelId: '',
  showAmortisasi: false,

  /* State input kalkulator khusus */
  persen: { mode: 'dari', a: 15, b: 200000 },
  diskon: { hargaAwal: 250000, diskon1: 30, diskon2: 10, ppnPersen: 11 },
  tip: { tagihan: 150000, tipPersen: 10, pajakPersen: 11, orang: 2 },
  split: { judul: 'Makan Bareng', mode: 'rata', subtotal: 240000, orang: 4, pajakPersen: 11, servicePersen: 5, tipPersen: 0, pembulatanRp: 500, customTeks: 'Raka: 65000\nNisa: 55000\nBima: 70000' },
  tanggal: { mode: 'selisih', dari: todayIso(), ke: '2027-01-01', tambahHari: 30, tambahMinggu: 0, tambahBulan: 0 },
  usia: { lahir: '2000-01-01' },
  pinjaman: { pokok: 100000000, bungaTahunan: 8.5, tenorBulan: 36, metode: 'anuitas' },
  bunga: { pokok: 10000000, bungaTahunan: 6, tahun: 5, setoranBulanan: 500000 },
  harian: { jarakKm: 120, konsumsi: 14, hargaBbm: 10000, beratKg: 65, tinggiCm: 170, ra: 2, rb: 3, rna: 5, ipkTeks: 'Algoritma, 3, A\nBasis Data, 3, B+\nMatematika, 4, A-' },

  /* State live two-way converter */
  katKonv: 'length',
  unitAsal: 'm',
  nilaiAsal: '1',
  cariUnit: '',
};

function getar() {
  const pref = muatStateKalkulator().pref;
  if (pref.haptic && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(10); } catch { /* ok */ }
  }
}

/* ── Panel Riwayat / Tape Kalkulator ── */
function renderTape() {
  const st = muatStateKalkulator();
  return `
    <section class="kl-card">
      <div class="kl-between">
        <strong>${esc(tr('Riwayat Hitung'))} (${st.riwayat.length})</strong>
        <div class="kl-row">
          ${st.riwayat.length ? `<button class="kl-btn" data-kl="tape-notes">${esc(tr('Ke Notes'))}</button>` : ''}
          ${st.riwayat.length ? `<button class="kl-btn danger" data-kl="tape-bersih">${esc(tr('Bersihkan'))}</button>` : ''}
        </div>
      </div>
      ${st.riwayat.length
        ? `<div class="kl-tape">
            ${st.riwayat.slice(0, 40).map(item => `
              <div class="kl-tape-item">
                ${ui.editLabelId === item.id
                  ? `<div class="kl-row" style="flex-wrap:nowrap">
                       <input class="kl-in" id="kl-label-in" value="${esc(item.label || '')}" placeholder="${esc(tr('Beri label catatan'))}">
                       <button class="kl-btn pri" data-kl="label-simpan" data-id="${esc(item.id)}">${esc(tr('Simpan'))}</button>
                     </div>`
                  : (item.label ? `<span class="kl-badge ok">${esc(item.label)}</span>` : '')}
                <div class="kl-tape-expr" data-kl-pakai="${esc(item.ekspresi)}">${esc(item.ekspresi)}</div>
                <div class="kl-between">
                  <div class="kl-tape-val" data-kl-pakai="${esc(String(item.nilai))}">= ${esc(item.hasil)}</div>
                  <div class="kl-row" style="gap:4px">
                    <button class="kl-btn" data-kl="label-buka" data-id="${esc(item.id)}" style="min-height:30px;padding:0 8px;font-size:11px">${esc(tr('Label'))}</button>
                    <button class="kl-btn" data-kl="salin-val" data-val="${esc(String(item.nilai))}" style="min-height:30px;padding:0 8px;font-size:11px">${esc(tr('Salin'))}</button>
                    <button class="kl-btn danger" data-kl="tape-hapus" data-id="${esc(item.id)}" style="min-height:30px;padding:0 8px;font-size:11px">✕</button>
                  </div>
                </div>
              </div>`).join('')}
          </div>`
        : `<div class="kl-sub">${esc(tr('Belum ada riwayat perhitungan. Tekan = untuk mencatat ke kertas hitung.'))}</div>`}
    </section>
  `;
}

/* ── TAB 1 & 2: BASIC & SCIENTIFIC ── */
function renderTabKeypad(isSci) {
  const st = muatStateKalkulator();
  const res = ui.ekspresi ? hitungEkspresi(ui.ekspresi, { sudut: st.pref.sudut, ans: st.ans, sci: st.pref.sciMode }) : null;
  const inv = ui.secondFn;

  const sciKeys = isSci ? `
    <div class="kl-row" style="justify-content:space-between">
      <div class="kl-row">
        <button class="kl-chip ${st.pref.sudut === 'deg' ? 'on' : ''}" data-kl="toggle-sudut">${st.pref.sudut.toUpperCase()}</button>
        <button class="kl-chip ${inv ? 'on' : ''}" data-kl="toggle-2nd">2nd</button>
        <button class="kl-chip ${st.pref.sciMode ? 'on' : ''}" data-kl="toggle-sci">SCI</button>
      </div>
      <span class="kl-badge mono">Ans: ${esc(formatAngka(st.ans, { sci: st.pref.sciMode }))}</span>
    </div>
    <div class="kl-sci-pad">
      <button class="kl-key fn" data-kl-ins="${inv ? 'asin(' : 'sin('}">${inv ? 'sin⁻¹' : 'sin'}</button>
      <button class="kl-key fn" data-kl-ins="${inv ? 'acos(' : 'cos('}">${inv ? 'cos⁻¹' : 'cos'}</button>
      <button class="kl-key fn" data-kl-ins="${inv ? 'atan(' : 'tan('}">${inv ? 'tan⁻¹' : 'tan'}</button>
      <button class="kl-key fn" data-kl-ins="π">π</button>
      <button class="kl-key fn" data-kl-ins="e">e</button>

      <button class="kl-key fn" data-kl-ins="${inv ? 'pow10(' : 'log('}">${inv ? '10ˣ' : 'log'}</button>
      <button class="kl-key fn" data-kl-ins="${inv ? 'exp(' : 'ln('}">${inv ? 'eˣ' : 'ln'}</button>
      <button class="kl-key fn" data-kl-ins="${inv ? 'cbrt(' : 'sqrt('}">${inv ? '∛' : '√'}</button>
      <button class="kl-key fn" data-kl-ins="${inv ? '^3' : '^2'}">${inv ? 'x³' : 'x²'}</button>
      <button class="kl-key fn" data-kl-ins="^">xʸ</button>

      <button class="kl-key fn" data-kl-ins="(">(</button>
      <button class="kl-key fn" data-kl-ins=")">)</button>
      <button class="kl-key fn" data-kl-ins="!">n!</button>
      <button class="kl-key fn" data-kl-ins="sinh(">sinh</button>
      <button class="kl-key fn" data-kl-ins="Ans">Ans</button>
    </div>
  ` : '';

  return `
    <div class="kl-grid2">
      <section class="kl-card">
        <div class="kl-display">
          <div class="kl-display-meta">
            <span>${isSci ? esc(st.pref.sudut.toUpperCase()) : esc(tr('Dasar'))}${st.memori !== 0 ? ` · <strong class="mono">M=${esc(formatAngka(st.memori))}</strong>` : ''}</span>
            <button class="kl-chip ${st.pref.haptic ? 'on' : ''}" data-kl="toggle-haptic" style="min-height:24px;padding:0 8px;font-size:10.5px">${st.pref.haptic ? esc(tr('Getar On')) : esc(tr('Getar Off'))}</button>
          </div>
          <input class="kl-expr" id="kl-expr-input" value="${esc(ui.ekspresi)}" placeholder="0" inputmode="text" autocomplete="off" aria-label="${esc(tr('Ekspresi kalkulator'))}">
          <div class="kl-live ${res && !res.ok && res.galat ? 'err' : ''}" id="kl-live-out">${res ? (res.ok ? `= ${esc(res.format)}` : esc(res.galat)) : ''}</div>
        </div>

        <div class="kl-mem-row">
          <button class="kl-mem-btn" data-kl-mem="MC">MC</button>
          <button class="kl-mem-btn ${st.memori !== 0 ? 'active' : ''}" data-kl-mem="MR">MR</button>
          <button class="kl-mem-btn" data-kl-mem="M+">M+</button>
          <button class="kl-mem-btn" data-kl-mem="M-">M−</button>
          <button class="kl-mem-btn" data-kl-mem="MS">MS</button>
        </div>

        ${sciKeys}

        <div class="kl-pad">
          <button class="kl-key clr" data-kl="clear">C</button>
          <button class="kl-key op" data-kl="back">⌫</button>
          <button class="kl-key op" data-kl-ins="%">%</button>
          <button class="kl-key op" data-kl-ins="÷">÷</button>

          <button class="kl-key" data-kl-ins="7">7</button>
          <button class="kl-key" data-kl-ins="8">8</button>
          <button class="kl-key" data-kl-ins="9">9</button>
          <button class="kl-key op" data-kl-ins="×">×</button>

          <button class="kl-key" data-kl-ins="4">4</button>
          <button class="kl-key" data-kl-ins="5">5</button>
          <button class="kl-key" data-kl-ins="6">6</button>
          <button class="kl-key op" data-kl-ins="−">−</button>

          <button class="kl-key" data-kl-ins="1">1</button>
          <button class="kl-key" data-kl-ins="2">2</button>
          <button class="kl-key" data-kl-ins="3">3</button>
          <button class="kl-key op" data-kl-ins="+">+</button>

          <button class="kl-key" data-kl-ins="00">00</button>
          <button class="kl-key" data-kl-ins="0">0</button>
          <button class="kl-key" data-kl-ins=",">,</button>
          <button class="kl-key eq" data-kl="hitung">=</button>
        </div>
      </section>
      ${renderTape()}
    </div>
  `;
}

/* ── TAB 3: SPECIALIZED CALCULATORS ── */
function renderTabKhusus() {
  const subs = [
    ['diskon', tr('Diskon')],
    ['persen', tr('Persen')],
    ['tip', 'Tip'],
    ['split', 'Split Bill'],
    ['pinjaman', tr('Pinjaman')],
    ['bunga', tr('Bunga')],
    ['tanggal', tr('Tanggal')],
    ['usia', tr('Usia')],
    ['harian', tr('BBM, BMI & IPK')],
  ];
  let isi = '';

  if (ui.subKhusus === 'persen') {
    const p = ui.persen;
    const r = hitungPersentase(p);
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Mode'))}</label>
          <select class="kl-sel" data-kl-k="persen.mode">
            <option value="dari" ${p.mode === 'dari' ? 'selected' : ''}>${esc(tr('A% dari B'))}</option>
            <option value="berapa" ${p.mode === 'berapa' ? 'selected' : ''}>${esc(tr('A berapa % dari B'))}</option>
            <option value="ubah" ${p.mode === 'ubah' ? 'selected' : ''}>${esc(tr('Perubahan % dari A ke B'))}</option>
            <option value="tambah" ${p.mode === 'tambah' ? 'selected' : ''}>${esc(tr('B ditambah A%'))}</option>
            <option value="kurang" ${p.mode === 'kurang' ? 'selected' : ''}>${esc(tr('B dikurangi A%'))}</option>
          </select>
        </div>
        <div class="kl-field"><label>A</label><input class="kl-in mono" type="number" step="any" data-kl-k="persen.a" value="${esc(p.a)}"></div>
        <div class="kl-field"><label>B</label><input class="kl-in mono" type="number" step="any" data-kl-k="persen.b" value="${esc(p.b)}"></div>
      </div>
      <div class="kl-result-box">
        <div class="kl-result-big">${r.ok ? `${esc(formatAngka(r.hasil))}${esc(r.satuan)}` : esc(r.galat)}</div>
        ${r.ok ? `<div class="kl-sub">${esc(r.ringkas)}</div>` : ''}
      </div>`;
  } else if (ui.subKhusus === 'diskon') {
    const d = ui.diskon;
    const r = hitungDiskon(d);
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Harga Awal (Rp)'))}</label><input class="kl-in mono" type="number" data-kl-k="diskon.hargaAwal" value="${esc(d.hargaAwal)}"></div>
        <div class="kl-field"><label>${esc(tr('Diskon 1 (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="diskon.diskon1" value="${esc(d.diskon1)}"></div>
        <div class="kl-field"><label>${esc(tr('Diskon Tambahan (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="diskon.diskon2" value="${esc(d.diskon2)}"></div>
        <div class="kl-field"><label>${esc(tr('PPN (%) — opsional'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="diskon.ppnPersen" value="${esc(d.ppnPersen)}"></div>
      </div>
      <div class="kl-result-box">
        <div class="kl-sub">${esc(tr('Total Bayar Akhir'))}</div>
        <div class="kl-result-big">${esc(rp(r.totalAkhir))}</div>
        <div class="kl-row">
          <span class="kl-badge ok">${esc(tr('Hemat'))} ${esc(rp(r.hemat))} (${esc(r.diskonEfektif)}%)</span>
          ${r.nominalPpn ? `<span class="kl-badge">PPN: ${esc(rp(r.nominalPpn))}</span>` : ''}
        </div>
        <div class="kl-row">
          <button class="kl-btn pri" data-kl="kirim-dompet-diskon">${esc(tr('Catat ke Dompet'))}</button>
        </div>
      </div>`;
  } else if (ui.subKhusus === 'tip') {
    const t = ui.tip;
    const r = hitungTip(t);
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Tagihan (Rp)'))}</label><input class="kl-in mono" type="number" data-kl-k="tip.tagihan" value="${esc(t.tagihan)}"></div>
        <div class="kl-field"><label>${esc(tr('Tip (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="tip.tipPersen" value="${esc(t.tipPersen)}"></div>
        <div class="kl-field"><label>${esc(tr('Pajak (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="tip.pajakPersen" value="${esc(t.pajakPersen)}"></div>
        <div class="kl-field"><label>${esc(tr('Jumlah Orang'))}</label><input class="kl-in mono" type="number" min="1" data-kl-k="tip.orang" value="${esc(t.orang)}"></div>
      </div>
      <div class="kl-result-box">
        <div class="kl-result-big">${esc(rp(r.perOrang))} / ${esc(tr('orang'))}</div>
        <div class="kl-sub">Tip: ${esc(rp(r.tip))} · ${esc(tr('Pajak'))}: ${esc(rp(r.pajak))} · Total: ${esc(rp(r.total))}</div>
      </div>`;
  } else if (ui.subKhusus === 'split') {
    const s = ui.split;
    const rincianOrang = s.mode === 'custom'
      ? String(s.customTeks || '').split('\n').map(line => {
          const [nama, nom] = line.split(/[:=,]/);
          return nama && nom ? { nama: nama.trim(), nominal: Number(String(nom).replace(/[^\d.-]/g, '')) || 0 } : null;
        }).filter(Boolean)
      : [];
    const r = hitungSplitBill({ ...s, rincianOrang });
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Judul Tagihan'))}</label><input class="kl-in" data-kl-k="split.judul" value="${esc(s.judul)}"></div>
        <div class="kl-field"><label>${esc(tr('Mode Pembagian'))}</label>
          <select class="kl-sel" data-kl-k="split.mode">
            <option value="rata" ${s.mode !== 'custom' ? 'selected' : ''}>${esc(tr('Bagi Rata'))}</option>
            <option value="custom" ${s.mode === 'custom' ? 'selected' : ''}>${esc(tr('Custom per Orang'))}</option>
          </select>
        </div>
        ${s.mode === 'custom'
          ? `<div class="kl-field" style="grid-column:1 / -1"><label>${esc(tr('Daftar Item per Orang (Nama: Nominal per baris)'))}</label><textarea class="kl-ta mono" data-kl-k="split.customTeks" style="font-size:12.5px">${esc(s.customTeks)}</textarea></div>`
          : `<div class="kl-field"><label>${esc(tr('Subtotal (Rp)'))}</label><input class="kl-in mono" type="number" data-kl-k="split.subtotal" value="${esc(s.subtotal)}"></div>
             <div class="kl-field"><label>${esc(tr('Jumlah Orang'))}</label><input class="kl-in mono" type="number" min="1" data-kl-k="split.orang" value="${esc(s.orang)}"></div>`}
        <div class="kl-field"><label>${esc(tr('Pajak / PPN (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="split.pajakPersen" value="${esc(s.pajakPersen)}"></div>
        <div class="kl-field"><label>${esc(tr('Service Charge (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="split.servicePersen" value="${esc(s.servicePersen)}"></div>
        <div class="kl-field"><label>${esc(tr('Tip (%)'))}</label><input class="kl-in mono" type="number" step="any" data-kl-k="split.tipPersen" value="${esc(s.tipPersen)}"></div>
        <div class="kl-field"><label>${esc(tr('Pembulatan ke atas'))}</label>
          <select class="kl-sel" data-kl-k="split.pembulatanRp">
            <option value="0" ${Number(s.pembulatanRp) === 0 ? 'selected' : ''}>${esc(tr('Tanpa pembulatan'))}</option>
            <option value="500" ${Number(s.pembulatanRp) === 500 ? 'selected' : ''}>Rp500</option>
            <option value="1000" ${Number(s.pembulatanRp) === 1000 ? 'selected' : ''}>Rp1.000</option>
          </select>
        </div>
      </div>
      <div class="kl-result-box">
        <div class="kl-sub">${esc(s.mode === 'custom' ? tr('Rata-rata per orang') : tr('Bayar per orang'))}</div>
        <div class="kl-result-big">${esc(rp(r.perOrang))}</div>
        <div class="kl-sub">Total: ${esc(rp(r.total))} (${esc(tr('Pajak'))} ${esc(rp(r.nominalPajak))} · Service ${esc(rp(r.nominalService))}${r.nominalTip ? ` · Tip ${esc(rp(r.nominalTip))}` : ''})</div>
        <textarea class="kl-ta mono" readonly style="font-size:12px">${esc(r.teksWa)}</textarea>
        <div class="kl-row">
          <button class="kl-btn pri" data-kl="salin-wa">${esc(tr('Salin Format WA'))}</button>
          <button class="kl-btn" data-kl="kirim-dompet-split">${esc(tr('Catat Porsiku ke Dompet'))}</button>
        </div>
      </div>`;
  } else if (ui.subKhusus === 'pinjaman') {
    const l = ui.pinjaman;
    const r = hitungPinjaman(l);
    const snaps = muatStateKalkulator().snapshot.filter(x => x.jenis === 'loan');
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Pokok Pinjaman (Rp)'))}</label><input class="kl-in mono" type="number" data-kl-k="pinjaman.pokok" value="${esc(l.pokok)}"></div>
        <div class="kl-field"><label>${esc(tr('Bunga / Tahun (%)'))}</label><input class="kl-in mono" type="number" step="0.1" data-kl-k="pinjaman.bungaTahunan" value="${esc(l.bungaTahunan)}"></div>
        <div class="kl-field"><label>${esc(tr('Tenor (Bulan)'))}</label><input class="kl-in mono" type="number" min="1" max="600" data-kl-k="pinjaman.tenorBulan" value="${esc(l.tenorBulan)}"></div>
        <div class="kl-field"><label>${esc(tr('Metode Bunga'))}</label>
          <select class="kl-sel" data-kl-k="pinjaman.metode">
            <option value="anuitas" ${l.metode === 'anuitas' ? 'selected' : ''}>Anuitas (Efektif)</option>
            <option value="flat" ${l.metode === 'flat' ? 'selected' : ''}>Flat</option>
          </select>
        </div>
      </div>
      <div class="kl-result-box">
        <div class="kl-sub">${esc(tr('Cicilan per Bulan'))}</div>
        <div class="kl-result-big">${esc(rp(r.cicilanBulanan))}</div>
        <div class="kl-bar"><div class="kl-bar-fill" style="width:${r.persenPokok}%"></div></div>
        <div class="kl-sub">${esc(tr('Pokok'))} ${r.persenPokok}% (${esc(rp(r.pokok))}) · ${esc(tr('Total Bunga'))} ${100 - r.persenPokok}% (${esc(rp(r.totalBunga))}) · Total: ${esc(rp(r.totalBayar))}</div>
        <div class="kl-row">
          <button class="kl-btn" data-kl="toggle-amortisasi">${ui.showAmortisasi ? esc(tr('Sembunyikan Jadwal')) : esc(tr('Lihat Amortisasi'))}</button>
          <button class="kl-btn pri" data-kl="simpan-snap-loan">${esc(tr('Simpan Simulasi'))}</button>
        </div>
      </div>
      ${ui.showAmortisasi ? `<div class="kl-table-wrap"><table class="kl-table">
        <thead><tr><th>Bln</th><th>${esc(tr('Cicilan'))}</th><th>${esc(tr('Pokok'))}</th><th>${esc(tr('Bunga'))}</th><th>${esc(tr('Sisa'))}</th></tr></thead>
        <tbody>${r.jadwal.slice(0, 120).map(j => `<tr><td>${j.bulan}</td><td>${esc(j.cicilan.toLocaleString('id-ID'))}</td><td>${esc(j.pokok.toLocaleString('id-ID'))}</td><td>${esc(j.bunga.toLocaleString('id-ID'))}</td><td>${esc(j.sisa.toLocaleString('id-ID'))}</td></tr>`).join('')}</tbody>
      </table></div>` : ''}
      ${snaps.length ? `<div class="kl-card" style="padding:10px;background:var(--bg)">
        <strong style="font-size:12.5px">${esc(tr('Perbandingan Simulasi Tersimpan'))}</strong>
        ${snaps.slice(0, 6).map(sn => `<div class="kl-between" style="font-size:12px"><span>${esc(sn.judul)} — ${esc(sn.ringkas)}</span><button class="kl-btn danger" data-kl="hapus-snap" data-id="${esc(sn.id)}" style="min-height:28px;padding:0 8px">✕</button></div>`).join('')}
      </div>` : ''}`;
  } else if (ui.subKhusus === 'bunga') {
    const b = ui.bunga;
    const simp = hitungBungaSederhana(b);
    const comp = hitungBungaMajemukPro(b);
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Modal Awal (Rp)'))}</label><input class="kl-in mono" type="number" data-kl-k="bunga.pokok" value="${esc(b.pokok)}"></div>
        <div class="kl-field"><label>${esc(tr('Bunga / Tahun (%)'))}</label><input class="kl-in mono" type="number" step="0.1" data-kl-k="bunga.bungaTahunan" value="${esc(b.bungaTahunan)}"></div>
        <div class="kl-field"><label>${esc(tr('Lama (Tahun)'))}</label><input class="kl-in mono" type="number" step="0.5" data-kl-k="bunga.tahun" value="${esc(b.tahun)}"></div>
        <div class="kl-field"><label>${esc(tr('Setoran Bulanan (Majemuk)'))}</label><input class="kl-in mono" type="number" data-kl-k="bunga.setoranBulanan" value="${esc(b.setoranBulanan)}"></div>
      </div>
      <div class="kl-form-2">
        <div class="kl-result-box">
          <div class="kl-sub">${esc(tr('Bunga Sederhana'))}</div>
          <div class="kl-result-big">${esc(rp(simp.akhir))}</div>
          <div class="kl-sub">${esc(tr('Bunga'))}: ${esc(rp(simp.bunga))}</div>
        </div>
        <div class="kl-result-box">
          <div class="kl-sub">${esc(tr('Bunga Majemuk (+ setoran)'))}</div>
          <div class="kl-result-big">${comp.ok ? esc(rp(comp.akhir)) : esc(comp.galat)}</div>
          ${comp.ok ? `<div class="kl-sub">${esc(tr('Setoran'))}: ${esc(rp(comp.totalSetoran))} · ${esc(tr('Bunga'))}: ${esc(rp(comp.bunga))}</div>` : ''}
        </div>
      </div>`;
  } else if (ui.subKhusus === 'tanggal') {
    const t = ui.tanggal;
    const sel = hitungSelisihTanggal(t.dari, t.ke);
    const add = tambahKurangTanggal(t.dari, { hari: t.tambahHari, minggu: t.tambahMinggu, bulan: t.tambahBulan });
    isi = `
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Dari Tanggal'))}</label><input class="kl-in mono" type="date" data-kl-k="tanggal.dari" value="${esc(t.dari)}"></div>
        <div class="kl-field"><label>${esc(tr('Sampai Tanggal'))}</label><input class="kl-in mono" type="date" data-kl-k="tanggal.ke" value="${esc(t.ke)}"></div>
      </div>
      <div class="kl-result-box">
        ${sel.ok ? `<div class="kl-result-big">${sel.totalHari} ${esc(tr('hari'))}</div>
          <div class="kl-sub">${esc(tr('Hari kerja (Sen–Jum)'))}: <strong>${sel.hariKerja}</strong> · ${sel.minggu} ${esc(tr('minggu'))} · ${esc(sel.hariDari)} → ${esc(sel.hariKe)}</div>` : `<div class="kl-sub">${esc(sel.galat)}</div>`}
      </div>
      <div class="kl-form-2">
        <div class="kl-field"><label>${esc(tr('Tambah/Kurang Hari'))}</label><input class="kl-in mono" type="number" data-kl-k="tanggal.tambahHari" value="${esc(t.tambahHari)}"></div>
        <div class="kl-field"><label>${esc(tr('Tambah/Kurang Bulan'))}</label><input class="kl-in mono" type="number" data-kl-k="tanggal.tambahBulan" value="${esc(t.tambahBulan)}"></div>
      </div>
      <div class="kl-result-box">
        <div class="kl-sub">${esc(tr('Tanggal Hasil'))}: <strong>${add.ok ? `${esc(add.tanggal)} (${esc(add.hariNama)})` : esc(add.galat)}</strong></div>
      </div>`;
  } else if (ui.subKhusus === 'usia') {
    const u = hitungUsia(ui.usia.lahir);
    isi = `
      <div class="kl-field" style="max-width:260px">
        <label>${esc(tr('Tanggal Lahir'))}</label>
        <input class="kl-in mono" type="date" data-kl-k="usia.lahir" value="${esc(ui.usia.lahir)}">
      </div>
      <div class="kl-result-box">
        ${u.ok
          ? `<div class="kl-result-big">${u.tahun} ${esc(tr('th'))} ${u.bulan} ${esc(tr('bln'))} ${u.hari} ${esc(tr('hr'))}</div>
             <div class="kl-sub">${esc(tr('Lahir hari'))} ${esc(u.hariLahir)} · ${esc(u.totalHari.toLocaleString('id-ID'))} ${esc(tr('hari hidup'))} (${esc(u.totalMinggu.toLocaleString('id-ID'))} ${esc(tr('minggu'))})</div>
             <div class="kl-badge ok">🎂 ${u.menujuUltah} ${esc(tr('hari lagi menuju ulang tahun'))} (${esc(u.ultahBerikutnya)})</div>`
          : `<div class="kl-sub">${esc(u.galat)}</div>`}
      </div>`;
  } else {
    const hr = ui.harian;
    const bbm = hitungBbm({ jarakKm: hr.jarakKm, konsumsiKmPerL: hr.konsumsi, hargaPerL: hr.hargaBbm });
    const bmi = hitungBmi({ beratKg: hr.beratKg, tinggiCm: hr.tinggiCm });
    const ras = hitungRasio({ a: hr.ra, b: hr.rb, nilaiBaruA: hr.rna });
    const daftarMk = String(hr.ipkTeks || '').split('\n').map(line => {
      const p = line.split(',').map(x => x.trim());
      return p.length >= 3 ? { nama: p[0], sks: Number(p[1]), nilai: p[2] } : (p.length === 2 ? { sks: Number(p[0]), nilai: p[1] } : null);
    }).filter(Boolean);
    const ipk = hitungIpk(daftarMk);
    isi = `
      <div class="kl-form-2">
        <div class="kl-result-box">
          <strong>${esc(tr('Biaya BBM Perjalanan'))}</strong>
          <div class="kl-field"><label>${esc(tr('Jarak (km)'))}</label><input class="kl-in mono" type="number" data-kl-k="harian.jarakKm" value="${esc(hr.jarakKm)}"></div>
          <div class="kl-field"><label>${esc(tr('Konsumsi (km/L)'))}</label><input class="kl-in mono" type="number" step="0.1" data-kl-k="harian.konsumsi" value="${esc(hr.konsumsi)}"></div>
          <div class="kl-field"><label>${esc(tr('Harga BBM (Rp/L)'))}</label><input class="kl-in mono" type="number" data-kl-k="harian.hargaBbm" value="${esc(hr.hargaBbm)}"></div>
          <div class="kl-result-big">${esc(rp(bbm.biaya))}</div>
          <div class="kl-sub">${bbm.liter} L · ${esc(rp(bbm.biayaPerKm))}/km</div>
        </div>
        <div class="kl-result-box">
          <strong>BMI & ${esc(tr('Rasio'))}</strong>
          <div class="kl-form-2">
            <div class="kl-field"><label>${esc(tr('Berat (kg)'))}</label><input class="kl-in mono" type="number" data-kl-k="harian.beratKg" value="${esc(hr.beratKg)}"></div>
            <div class="kl-field"><label>${esc(tr('Tinggi (cm)'))}</label><input class="kl-in mono" type="number" data-kl-k="harian.tinggiCm" value="${esc(hr.tinggiCm)}"></div>
          </div>
          <div class="kl-result-big">${bmi.bmi} · <span style="font-size:15px">${esc(bmi.kategori)}</span></div>
          <div class="kl-form-2">
            <div class="kl-field"><label>A : B (${esc(tr('asal'))})</label><div class="kl-row" style="flex-wrap:nowrap"><input class="kl-in mono" type="number" data-kl-k="harian.ra" value="${esc(hr.ra)}"><input class="kl-in mono" type="number" data-kl-k="harian.rb" value="${esc(hr.rb)}"></div></div>
            <div class="kl-field"><label>A ${esc(tr('baru'))} → B</label><input class="kl-in mono" type="number" data-kl-k="harian.rna" value="${esc(hr.rna)}"></div>
          </div>
          <div class="kl-sub">${ras.ok ? `B ${esc(tr('baru'))} = <strong>${ras.nilaiBaruB}</strong> (×${ras.skala})` : esc(ras.galat)}</div>
        </div>
      </div>
      <div class="kl-result-box">
        <strong>${esc(tr('Kalkulator IPK / GPA'))}</strong>
        <div class="kl-sub">${esc(tr('Satu baris per mata kuliah: Nama, SKS, Nilai (A/A-/B+/B/C/D/E atau 0–4).'))}</div>
        <textarea class="kl-ta mono" data-kl-k="harian.ipkTeks" style="font-size:12.5px">${esc(hr.ipkTeks)}</textarea>
        <div class="kl-between">
          <div class="kl-result-big">${ipk.ok ? `${ipk.ipk.toFixed(2)} · <span style="font-size:15px">${esc(ipk.predikat)}</span>` : esc(ipk.galat)}</div>
          ${ipk.ok ? `<span class="kl-badge ok">${ipk.totalSks} SKS · Mutu ${ipk.totalMutu}</span>` : ''}
        </div>
      </div>`;
  }

  return `
    <section class="kl-card">
      <div class="kl-chips-scroll">
        ${subs.map(([id, lb]) => `<button class="kl-chip ${ui.subKhusus === id ? 'on' : ''}" data-kl-sub="${id}">${esc(lb)}</button>`).join('')}
      </div>
      ${isi}
    </section>
  `;
}

/* ── TAB 4: LIVE TWO-WAY UNIT CONVERTER ── */
function renderTabKonverter() {
  const st = muatStateKalkulator();
  const kat = KATEGORI_KONVERTER.find(k => k.id === ui.katKonv) || KATEGORI_KONVERTER[0];
  const petaNilai = konversiDariSatuan(kat.id, ui.unitAsal, parseFloat(String(ui.nilaiAsal).replace(',', '.')), {
    dataBase: st.pref.dataBase,
    kursIdr: st.kursIdr,
  });
  const hasilCari = ui.cariUnit ? cariSatuan(ui.cariUnit) : [];

  return `
    <section class="kl-card">
      <div class="kl-between">
        <input class="kl-in" id="kl-cari-unit" value="${esc(ui.cariUnit)}" placeholder="${esc(tr('Cari satuan cepat (mis. inch, liter, mb, usd)...'))}" style="max-width:340px">
        ${kat.adaBasisData ? `<div class="kl-row">
          <button class="kl-chip ${st.pref.dataBase === 'si' ? 'on' : ''}" data-kl="data-si">SI (1000)</button>
          <button class="kl-chip ${st.pref.dataBase === 'iec' ? 'on' : ''}" data-kl="data-iec">IEC (1024)</button>
        </div>` : ''}
      </div>

      ${hasilCari.length ? `<div class="kl-row">
        ${hasilCari.map(h => `<button class="kl-chip" data-kl-lompat="${esc(h.kategoriId)}:${esc(h.unitId)}">${esc(h.sym)} · ${esc(h.label)} (${esc(h.kategoriLabel)})</button>`).join('')}
      </div>` : ''}

      <div class="kl-chips-scroll">
        ${KATEGORI_KONVERTER.map(k => `<button class="kl-chip ${kat.id === k.id ? 'on' : ''}" data-kl-kat="${k.id}">${esc(tr(k.namaId))}</button>`).join('')}
      </div>

      <div class="kl-sub">${esc(tr('Ubah angka di kotak mana pun — seluruh satuan langsung ikut berubah secara otomatis tanpa tombol konversi.'))}</div>

      <div class="kl-conv-grid">
        ${kat.satuan.map(u => {
          const isAktif = u.id === ui.unitAsal;
          const valRaw = isAktif ? ui.nilaiAsal : (petaNilai[u.id] !== undefined ? String(petaNilai[u.id]) : '');
          const favKey = `${kat.id}:${u.id}`;
          const isFav = st.favoritUnit.includes(favKey);
          const lbl = kat.id === 'data' && st.pref.dataBase === 'iec' && u.id !== 'b' ? u.sym.replace('B', 'iB') : u.sym;
          return `<div class="kl-conv-row ${isAktif ? 'active' : ''}">
            <div class="kl-between">
              <span style="font-size:12px;color:var(--muted)">${esc(u.label)} (<strong>${esc(lbl)}</strong>)</span>
              <button class="kl-chip ${isFav ? 'on' : ''}" data-kl-fav="${esc(favKey)}" style="min-height:22px;padding:0 7px;font-size:10px">★</button>
            </div>
            <input type="text" inputmode="decimal" data-kl-unit="${esc(u.id)}" value="${esc(valRaw)}" aria-label="${esc(u.label)}">
            ${kat.isCurrency && u.id !== 'IDR' ? `<div class="kl-between" style="font-size:11px;color:var(--muted)">
              <span>1 ${esc(u.id)} = Rp</span>
              <input type="number" step="any" data-kl-kurs="${esc(u.id)}" value="${esc(st.kursIdr[u.id])}" style="width:92px;font-size:11.5px;border-bottom:1px solid var(--border);text-align:right">
            </div>` : ''}
          </div>`;
        }).join('')}
      </div>
    </section>
  `;
}

function bangunIsiKalkulator() {
  const tabs = [
    ['basic', tr('Dasar')],
    ['sci', 'Scientific'],
    ['khusus', tr('Khusus')],
    ['konverter', tr('Konverter')],
  ];
  return `
    <div class="kl-wrap">
      <header class="kl-head">
        <div>
          <h1 class="kl-title">${esc(tr('Calculator Suite'))}</h1>
          <p class="kl-sub">${esc(tr('Kalkulator dasar, scientific, finansial harian & konverter satuan live 100% offline.'))}</p>
        </div>
        <span class="kl-badge mono">${muatStateKalkulator().riwayat.length} ${esc(tr('Riwayat'))}</span>
      </header>

      <nav class="kl-tabs" role="tablist">
        ${tabs.map(([id, lb]) => `<button class="kl-tab ${ui.tab === id ? 'on' : ''}" role="tab" aria-selected="${ui.tab === id}" data-kl-tab="${id}">${esc(lb)}</button>`).join('')}
      </nav>

      ${ui.tab === 'basic' ? renderTabKeypad(false)
        : (ui.tab === 'sci' ? renderTabKeypad(true)
        : (ui.tab === 'khusus' ? renderTabKhusus() : renderTabKonverter()))}
    </div>
  `;
}

function gambarUlang() {
  const root = document.getElementById('kl-root');
  if (!root) return;
  root.innerHTML = bangunIsiKalkulator();
}

function perbaruiLivePreview() {
  const st = muatStateKalkulator();
  const live = document.getElementById('kl-live-out');
  if (!live) return;
  if (!ui.ekspresi) { live.textContent = ''; live.className = 'kl-live'; return; }
  const r = hitungEkspresi(ui.ekspresi, { sudut: st.pref.sudut, ans: st.ans, sci: st.pref.sciMode });
  live.textContent = r.ok ? `= ${r.format}` : r.galat;
  live.className = `kl-live ${r.ok ? '' : 'err'}`;
}

/* Kontrak router.js Hara: wajib return string HTML! */
export function renderKalkulator() {
  return `<div class="kl-root" id="kl-root">${bangunIsiKalkulator()}</div>`;
}

export function tanganiKembaliKalkulator() {
  if (ui.editLabelId) { ui.editLabelId = ''; gambarUlang(); return true; }
  return false;
}

export function ambilKonteksKalkulator() {
  return { layar: 'kalkulator', tab: ui.tab, ...ambilRingkasanKalkulator() };
}

export function pasangEventKalkulator() {
  if (terpasang) return;
  terpasang = true;

  document.addEventListener('click', async e => {
    const root = document.getElementById('kl-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;

    const btnTab = t.closest('[data-kl-tab]');
    if (btnTab) { getar(); ui.tab = btnTab.dataset.klTab; gambarUlang(); return; }

    const btnSub = t.closest('[data-kl-sub]');
    if (btnSub) { getar(); ui.subKhusus = btnSub.dataset.klSub; gambarUlang(); return; }

    const btnKat = t.closest('[data-kl-kat]');
    if (btnKat) {
      getar();
      ui.katKonv = btnKat.dataset.klKat;
      const kat = KATEGORI_KONVERTER.find(k => k.id === ui.katKonv);
      ui.unitAsal = kat?.satuan[0]?.id || '';
      ui.nilaiAsal = '1';
      gambarUlang();
      return;
    }

    const btnLompat = t.closest('[data-kl-lompat]');
    if (btnLompat) {
      const [kid, uid] = btnLompat.dataset.klLompat.split(':');
      ui.katKonv = kid; ui.unitAsal = uid; ui.nilaiAsal = '1'; ui.cariUnit = '';
      gambarUlang();
      return;
    }

    const btnFav = t.closest('[data-kl-fav]');
    if (btnFav) { toggleFavoritUnit(btnFav.dataset.klFav); gambarUlang(); return; }

    const btnIns = t.closest('[data-kl-ins]');
    if (btnIns) {
      getar();
      ui.ekspresi += btnIns.dataset.klIns;
      const inp = document.getElementById('kl-expr-input');
      if (inp) inp.value = ui.ekspresi;
      perbaruiLivePreview();
      return;
    }

    const btnMem = t.closest('[data-kl-mem]');
    if (btnMem) {
      getar();
      const aksi = btnMem.dataset.klMem;
      const st = muatStateKalkulator();
      if (aksi === 'MR') {
        ui.ekspresi += String(st.memori);
      } else {
        const evalRes = hitungEkspresi(ui.ekspresi || String(st.ans), { sudut: st.pref.sudut, ans: st.ans });
        const v = evalRes.ok ? evalRes.nilai : st.ans;
        operasiMemori(aksi, v);
        toast(`Memori (${aksi}): ${formatAngka(muatStateKalkulator().memori)}`);
      }
      gambarUlang();
      return;
    }

    const btnPakai = t.closest('[data-kl-pakai]');
    if (btnPakai) { getar(); ui.ekspresi = btnPakai.dataset.klPakai; gambarUlang(); return; }

    const actBtn = t.closest('[data-kl]');
    if (!actBtn) return;
    const act = actBtn.dataset.kl;
    const st = muatStateKalkulator();

    switch (act) {
      case 'clear': getar(); ui.ekspresi = ''; gambarUlang(); break;
      case 'back': getar(); ui.ekspresi = ui.ekspresi.slice(0, -1); gambarUlang(); break;
      case 'hitung': {
        getar();
        if (!ui.ekspresi.trim()) break;
        const r = hitungEkspresi(ui.ekspresi, { sudut: st.pref.sudut, ans: st.ans, sci: st.pref.sciMode });
        if (!r.ok) { toast(r.galat); break; }
        catatRiwayatKalkulator({ ekspresi: ui.ekspresi, hasil: r.format, nilai: r.nilai, mode: ui.tab === 'sci' ? 'sci' : 'basic' });
        ui.ekspresi = String(r.nilai);
        gambarUlang();
        break;
      }
      case 'toggle-sudut':
        simpanPrefKalkulator({ sudut: st.pref.sudut === 'deg' ? 'rad' : 'deg' });
        gambarUlang();
        break;
      case 'toggle-2nd': ui.secondFn = !ui.secondFn; gambarUlang(); break;
      case 'toggle-sci':
        simpanPrefKalkulator({ sciMode: !st.pref.sciMode });
        gambarUlang();
        break;
      case 'toggle-haptic':
        simpanPrefKalkulator({ haptic: !st.pref.haptic });
        gambarUlang();
        break;
      case 'data-si': simpanPrefKalkulator({ dataBase: 'si' }); gambarUlang(); break;
      case 'data-iec': simpanPrefKalkulator({ dataBase: 'iec' }); gambarUlang(); break;
      case 'label-buka': ui.editLabelId = actBtn.dataset.id; gambarUlang(); break;
      case 'label-simpan':
        beriLabelRiwayat(actBtn.dataset.id, document.getElementById('kl-label-in')?.value || '');
        ui.editLabelId = '';
        gambarUlang();
        break;
      case 'salin-val':
        await navigator.clipboard?.writeText(actBtn.dataset.val);
        toast(tr('Hasil disalin'));
        break;
      case 'tape-hapus': hapusRiwayatItem(actBtn.dataset.id); gambarUlang(); break;
      case 'tape-bersih': bersihkanRiwayatKalkulator(); gambarUlang(); break;
      case 'tape-notes': {
        const isi = st.riwayat.slice(0, 30).map(x => `• ${x.label ? `[${x.label}] ` : ''}${x.ekspresi} = ${x.hasil}`).join('\n');
        const note = makeNote({ title: `${tr('Catatan Hitung')} ${todayIso()}` });
        note.blocks = [makeBlock('p', isi)];
        state.notes.unshift(note);
        save();
        toast(tr('Riwayat hitung dikirim ke Notes!'));
        break;
      }
      case 'salin-wa': {
        const r = hitungSplitBill(ui.split);
        await navigator.clipboard?.writeText(r.teksWa);
        toast(tr('Ringkasan Split Bill disalin!'));
        break;
      }
      case 'kirim-dompet-diskon': {
        if (apakahDompetTerkunci()) { toast(tr('Buka kunci Dompet terlebih dahulu.')); break; }
        const r = hitungDiskon(ui.diskon);
        await tambahTransaksi({ jenis: 'keluar', nominal: Math.round(r.totalAkhir), kategori: 'belanja', tanggal: todayIso(), catatan: 'Hasil kalkulator diskon' });
        toast(`${tr('Dicatat ke Dompet')}: ${rp(r.totalAkhir)}`);
        break;
      }
      case 'kirim-dompet-split': {
        if (apakahDompetTerkunci()) { toast(tr('Buka kunci Dompet terlebih dahulu.')); break; }
        const r = hitungSplitBill(ui.split);
        await tambahTransaksi({ jenis: 'keluar', nominal: r.perOrang, kategori: 'makanan', tanggal: todayIso(), catatan: `Split Bill: ${ui.split.judul}` });
        toast(`${tr('Porsi dicatat ke Dompet')}: ${rp(r.perOrang)}`);
        break;
      }
      case 'toggle-amortisasi': ui.showAmortisasi = !ui.showAmortisasi; gambarUlang(); break;
      case 'simpan-snap-loan': {
        const r = hitungPinjaman(ui.pinjaman);
        simpanSnapshotKalkulator({
          judul: `${r.metode.toUpperCase()} ${r.tenorBulan} bln`,
          jenis: 'loan',
          ringkas: `${rp(r.pokok)} @${r.bungaTahunan}% → ${rp(r.cicilanBulanan)}/bln (Bunga ${rp(r.totalBunga)})`,
        });
        toast(tr('Simulasi disimpan untuk dibanding'));
        gambarUlang();
        break;
      }
      case 'hapus-snap': hapusSnapshotKalkulator(actBtn.dataset.id); gambarUlang(); break;
    }
  });

  document.addEventListener('input', e => {
    const root = document.getElementById('kl-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;

    if (t.id === 'kl-expr-input') {
      ui.ekspresi = t.value;
      perbaruiLivePreview();
      return;
    }
    if (t.id === 'kl-cari-unit') {
      const pos = t.selectionStart;
      ui.cariUnit = t.value;
      gambarUlang();
      const b = document.getElementById('kl-cari-unit');
      if (b) { b.focus(); try { b.setSelectionRange(pos, pos); } catch { /* ok */ } }
      return;
    }
    if (t.dataset.klUnit) {
      /* Live two-way conversion tanpa kehilangan fokus ketik! */
      ui.unitAsal = t.dataset.klUnit;
      ui.nilaiAsal = t.value;
      const st = muatStateKalkulator();
      const kat = KATEGORI_KONVERTER.find(k => k.id === ui.katKonv);
      const parsed = parseFloat(String(t.value).replace(',', '.'));
      const peta = Number.isFinite(parsed)
        ? konversiDariSatuan(kat.id, ui.unitAsal, parsed, { dataBase: st.pref.dataBase, kursIdr: st.kursIdr })
        : {};
      root.querySelectorAll('[data-kl-unit]').forEach(inp => {
        const uid = inp.dataset.klUnit;
        inp.closest('.kl-conv-row')?.classList.toggle('active', uid === ui.unitAsal);
        if (uid !== ui.unitAsal) inp.value = peta[uid] !== undefined ? String(peta[uid]) : '';
      });
      return;
    }
    if (t.dataset.klKurs) {
      ubahKursOffline(t.dataset.klKurs, t.value);
      const st = muatStateKalkulator();
      const parsed = parseFloat(String(ui.nilaiAsal).replace(',', '.'));
      if (Number.isFinite(parsed)) {
        const peta = konversiDariSatuan('currency', ui.unitAsal, parsed, { kursIdr: st.kursIdr });
        root.querySelectorAll('[data-kl-unit]').forEach(inp => {
          if (inp.dataset.klUnit !== ui.unitAsal) inp.value = peta[inp.dataset.klUnit] !== undefined ? String(peta[inp.dataset.klUnit]) : '';
        });
      }
      return;
    }
    if (t.dataset.klK) {
      const [bagian, field] = t.dataset.klK.split('.');
      if (ui[bagian] && field) {
        ui[bagian][field] = t.type === 'number' ? Number(t.value) : t.value;
        /* Simpan kursor & perbarui tampilan secara instan */
        const fokusKey = t.dataset.klK;
        const pos = t.selectionStart;
        gambarUlang();
        const baru = document.querySelector(`#kl-root [data-kl-k="${fokusKey}"]`);
        if (baru) { baru.focus(); try { baru.setSelectionRange(pos, pos); } catch { /* ok */ } }
      }
    }
  });

  document.addEventListener('change', e => {
    const root = document.getElementById('kl-root');
    if (!root || !root.contains(e.target)) return;
    const t = e.target;
    if (t.dataset.klK && t.tagName === 'SELECT') {
      const [bagian, field] = t.dataset.klK.split('.');
      if (ui[bagian] && field) {
        ui[bagian][field] = t.value;
        gambarUlang();
      }
    }
  });

  document.addEventListener('keydown', e => {
    const root = document.getElementById('kl-root');
    if (!root || !root.contains(e.target)) return;
    if (e.target.id === 'kl-expr-input' && e.key === 'Enter') {
      e.preventDefault();
      root.querySelector('[data-kl="hitung"]')?.click();
    }
  });
}
