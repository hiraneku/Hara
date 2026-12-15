/* Dompet Pribadi — Komponen UI Batch 2 (modular renderer, 0 mutasi state).
   Mencakup: Kalender No-Spend Day (#7), Tren 6–12 Bulan + Savings Rate (#7),
   Kategori Kustom (#4), Evaluasi Langganan / Free Trial / Riwayat Harga (#9),
   Target Tabungan / Sinking Funds (#10), Cicilan / Utang / Piutang (#11),
   serta modal-modal Batch 2. */

import { esc } from '../core/dom.js?v=20261215140721';
import { t as tr } from '../core/i18n.js?v=20261215140721';
import {
  formatNominal, tanggalHariIniISO, hitungRingkasanBulan,
  IKON_KUSTOM_PILIHAN, WARNA_KUSTOM_PILIHAN,
  hitungNoSpendPeriode, seriTrenBulanan,
  daftarTrialMendatang, hitungEvaluasiLangganan,
  hitungProgresTarget, ringkasUtangPiutang,
} from './logika.js?v=20261215140721';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderAnalitikB2(data, periode, bulanAktif, trenBulan) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const hariIni = tanggalHariIniISO();
  const ns = hitungNoSpendPeriode(data.transaksi, periode, hariIni);
  const seri = seriTrenBulanan(data, bulanAktif, trenBulan, hitungRingkasanBulan);
  let maks = 0;
  for (const b of seri) maks = Math.max(maks, b.masuk, b.keluar);

  const selNoSpend = ns.daftar.map(h => {
    const cls = h.masaDepan ? 'future' : (h.tanpaBelanja ? 'zero' : `lv${h.level}`);
    const label = h.masaDepan ? `${h.tanggal}` : (h.tanpaBelanja ? `${h.tanggal} · ${tr('Tanpa belanja')}` : `${h.tanggal} · −${formatNominal(h.keluar, mu, s)}`);
    return `<div class="dp-cal-cell ${cls}" title="${esc(label)}" aria-label="${esc(label)}">${h.hari}</div>`;
  }).join('');

  const W = 560, H = 148, padL = 8, padR = 8, padT = 14, padB = 24;
  const cW = W - padL - padR, cH = H - padT - padB;
  const step = cW / seri.length;
  const barW = Math.max(4, step * 0.34);
  const bars = seri.map((b, i) => {
    const cx = padL + i * step + step / 2;
    const hIn = maks > 0 && b.masuk > 0 ? Math.max(3, (b.masuk / maks) * cH) : 0;
    const hOut = maks > 0 && b.keluar > 0 ? Math.max(3, (b.keluar / maks) * cH) : 0;
    const srTxt = b.savingsRate === null ? '' : ` · SR ${b.savingsRate}%`;
    const tip = `${b.bulan}: +${formatNominal(b.masuk, mu, s, { ringkas: true })} / −${formatNominal(b.keluar, mu, s, { ringkas: true })}${srTxt}`;
    return `<g><title>${esc(tip)}</title>
      ${hIn > 0 ? `<rect x="${(cx - barW - 0.5).toFixed(1)}" y="${(padT + cH - hIn).toFixed(1)}" width="${barW.toFixed(1)}" height="${hIn.toFixed(1)}" rx="2" fill="var(--accent)"/>` : ''}
      ${hOut > 0 ? `<rect x="${(cx + 0.5).toFixed(1)}" y="${(padT + cH - hOut).toFixed(1)}" width="${barW.toFixed(1)}" height="${hOut.toFixed(1)}" rx="2" fill="var(--danger)" opacity="0.86"/>` : ''}
      <text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="var(--muted)">${b.label}</text>
    </g>`;
  }).join('');

  return `<div class="dp-grid dp-grid-2">
    <section class="dp-card">
      <div class="dp-card-head">
        <div>
          <h3 class="dp-card-title">${esc(tr('Kalender No-Spend Day'))}</h3>
          <p class="dp-card-sub">${esc(tr('{n} hari tanpa belanja · rekor {s} hari berturut-turut', { n: ns.totalNoSpend, s: ns.streakTerbaik }))}</p>
        </div>
        <span class="dp-chip in">${ns.totalNoSpend} ${esc(tr('hari'))}</span>
      </div>
      <div class="dp-cal-grid">${selNoSpend}</div>
      <div class="dp-cal-legend">
        <span><i class="dp-cal-dot zero"></i>${esc(tr('Nol belanja'))}</span>
        <span><i class="dp-cal-dot lv1"></i>${esc(tr('Ringan'))}</span>
        <span><i class="dp-cal-dot lv2"></i>${esc(tr('Sedang'))}</span>
        <span><i class="dp-cal-dot lv3"></i>${esc(tr('Tinggi'))}</span>
      </div>
    </section>
    <section class="dp-card">
      <div class="dp-card-head">
        <div>
          <h3 class="dp-card-title">${esc(tr('Tren {n} Bulan', { n: trenBulan }))}</h3>
          <p class="dp-card-sub">${esc(tr('Pemasukan vs pengeluaran lintas periode'))}</p>
        </div>
        <div class="dp-seg" style="padding:2px">
          <button type="button" class="${trenBulan === 6 ? 'on' : ''}" data-dp-tren-bln="6" style="padding:4px 8px;font-size:11.5px">6</button>
          <button type="button" class="${trenBulan === 12 ? 'on' : ''}" data-dp-tren-bln="12" style="padding:4px 8px;font-size:11.5px">12</button>
        </div>
      </div>
      ${maks > 0
        ? `<div class="dp-chart-box"><svg class="dp-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Grafik tren bulanan'))}">
            <line x1="${padL}" y1="${padT + cH}" x2="${W - padR}" y2="${padT + cH}" stroke="var(--border-strong)" stroke-width="1"/>${bars}
          </svg></div>`
        : `<div class="dp-empty">${ico('i-chart')}<span>${esc(tr('Belum ada data tren untuk ditampilkan.'))}</span></div>`}
    </section>
  </div>`;
}

export function renderAlertTrial(data) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const trial = daftarTrialMendatang(data.langganan, tanggalHariIniISO());
  if (!trial.length) return '';
  return `<div class="dp-insight-list">${trial.map(t => `<div class="dp-insight-item">
    ${ico('i-bell')}<span><b>${esc(tr('Uji coba gratis berakhir'))}:</b> ${esc(t.nama)} — ${t.sisaTrial === 0 ? esc(tr('Hari ini')) : esc(tr('H-{n}', { n: t.sisaTrial }))} (${esc(formatNominal(t.nominal, mu, s))}/${esc(tr(t.siklus === 'tahunan' ? 'Tahunan' : (t.siklus === 'mingguan' ? 'Mingguan' : 'Bulanan')))})</span>
  </div>`).join('')}</div>`;
}

export function renderRingkasanEvaluasiSub(data) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const ev = hitungEvaluasiLangganan(data.langganan);
  if (!data.langganan.length) return '';
  return `<div class="dp-eval-bar">
    <div class="dp-eval-stat"><span>${esc(tr('Wajib'))}</span><b>${esc(formatNominal(ev.wajibBulanan, mu, s, { ringkas: true }))}/bln</b></div>
    <div class="dp-eval-stat"><span>${esc(tr('Opsional'))}</span><b>${esc(formatNominal(ev.opsionalBulanan, mu, s, { ringkas: true }))}/bln</b></div>
    <div class="dp-eval-stat accent"><span>${esc(tr('Potensi hemat jika berhenti opsional'))}</span><b>${esc(formatNominal(ev.hematTahunanOpsional, mu, s))}/${esc(tr('thn'))}</b></div>
  </div>`;
}

export function renderKartuKategoriKustom(data) {
  const list = data.kategoriKustom || [];
  return `<section class="dp-card" style="grid-column:1 / -1">
    <div class="dp-card-head">
      <div>
        <h3 class="dp-card-title">${esc(tr('Kategori Kustom'))}</h3>
        <p class="dp-card-sub">${esc(tr('Buat kategori tambahan sesuai gayamu dan pakai #tag di input cepat.'))}</p>
      </div>
      <button type="button" class="dp-btn primary sm" data-dp-buka-kat>${ico('i-plus')} ${esc(tr('Tambah Kategori'))}</button>
    </div>
    ${list.length
      ? `<div class="dp-custom-cats">${list.map(k => `<span class="dp-custom-cat-pill">
          <span class="dp-acc-dot" style="background:${k.warna}"></span>
          ${ico(k.ikon, 'ico-sm')} <span>${esc(k.label)}</span>
          <small>${esc(k.tipe === 'masuk' ? tr('Masuk') : tr('Keluar'))}</small>
          <button type="button" class="dp-mini-x" data-dp-del-kat="${esc(k.id)}" aria-label="${esc(tr('Hapus'))}">×</button>
        </span>`).join('')}</div>`
      : `<div class="dp-card-sub">${esc(tr('Belum ada kategori kustom.'))}</div>`}
  </section>`;
}

export function renderTargetTab(data) {
  const mu = data.mataUang, s = data.sembunyiNominal;
  const hariIni = tanggalHariIniISO();
  const petaAkun = new Map(data.akun.map(a => [a.id, a]));
  const goals = data.targetTabungan || [];
  const utangList = data.utangPiutang || [];
  const ringUp = ringkasUtangPiutang(utangList);

  const kartuGoal = goals.map(g => {
    const p = hitungProgresTarget(g, hariIni);
    const akunNama = petaAkun.get(g.akunId)?.nama || '';
    return `<div class="dp-goal-card">
      <div class="dp-card-head">
        <div>
          <div class="dp-row-title"><span class="dp-acc-dot" style="background:${g.warna};display:inline-block;margin-right:6px"></span>${esc(g.nama)}</div>
          <div class="dp-row-meta">
            <span>${esc(formatNominal(g.terkumpul, mu, s))} / ${esc(formatNominal(g.target, mu, s))}</span>
            ${g.tenggat ? `<span>· ${esc(g.tenggat)}</span>` : ''}
            ${akunNama ? `<span>· ${esc(akunNama)}</span>` : ''}
          </div>
        </div>
        <span class="dp-chip ${p.tercapai ? 'in' : ''}">${p.persen}%</span>
      </div>
      <div class="dp-bar"><div class="dp-bar-fill" style="width:${p.persen}%;background:${g.warna}"></div></div>
      <div class="dp-sub-foot">
        <span class="dp-card-sub">${p.tercapai
          ? esc(tr('Target tercapai!'))
          : (p.sisaHari !== null
            ? esc(tr('Saran setor {bln}/bln ({hari} hr tersisa)', { bln: formatNominal(p.wajibPerBulan, mu, s, { ringkas: true }), hari: p.sisaHari }))
            : esc(tr('Sisa {sisa}', { sisa: formatNominal(p.sisa, mu, s) })))}</span>
        <div class="dp-row-actions">
          ${!p.tercapai ? `<button type="button" class="dp-btn primary sm" data-dp-setor-goal="${esc(g.id)}">${ico('i-plus')} ${esc(tr('Setor'))}</button>` : ''}
          <button type="button" class="dp-icon-btn" data-dp-edit-goal="${esc(g.id)}" aria-label="${esc(tr('Ubah'))}">${ico('i-edit')}</button>
          <button type="button" class="dp-icon-btn del" data-dp-del-goal="${esc(g.id)}" aria-label="${esc(tr('Hapus'))}">${ico('i-trash')}</button>
        </div>
      </div>
    </div>`;
  }).join('');

  const kartuUp = utangList.map(u => {
    const sisa = Math.max(0, u.nominalTotal - u.sudahBayar);
    const persen = u.nominalTotal > 0 ? Math.min(100, Math.round((u.sudahBayar / u.nominalTotal) * 100)) : 0;
    const isPiutang = u.jenis === 'piutang';
    return `<div class="dp-goal-card ${u.lunas ? 'paused' : ''}">
      <div class="dp-card-head">
        <div>
          <div class="dp-row-title">${esc(u.nama)}</div>
          <div class="dp-row-meta">
            <span class="dp-chip ${isPiutang ? 'in' : 'out'}" style="padding:1px 7px;font-size:11px">${esc(isPiutang ? tr('Piutang') : tr('Utang / Cicilan'))}</span>
            ${u.pihak ? `<span>· ${esc(u.pihak)}</span>` : ''}
            ${u.jatuhTempo ? `<span>· ${esc(u.jatuhTempo)}</span>` : ''}
          </div>
        </div>
        <span class="dp-row-amt ${isPiutang ? 'in' : 'out'}">${esc(formatNominal(sisa, mu, s))}</span>
      </div>
      <div class="dp-bar"><div class="dp-bar-fill" style="width:${persen}%;background:${isPiutang ? 'var(--accent)' : 'var(--danger)'}"></div></div>
      <div class="dp-sub-foot">
        <span class="dp-card-sub">${u.lunas
          ? esc(tr('Lunas'))
          : esc(tr('Terbayar {sudah} dari {total} ({p}%)', { sudah: formatNominal(u.sudahBayar, mu, s, { ringkas: true }), total: formatNominal(u.nominalTotal, mu, s, { ringkas: true }), p: persen }))}</span>
        <div class="dp-row-actions">
          ${!u.lunas ? `<button type="button" class="dp-btn primary sm" data-dp-bayar-up="${esc(u.id)}">${ico('i-check2')} ${esc(tr('Catat Bayar'))}</button>` : ''}
          <button type="button" class="dp-icon-btn" data-dp-edit-up="${esc(u.id)}" aria-label="${esc(tr('Ubah'))}">${ico('i-edit')}</button>
          <button type="button" class="dp-icon-btn del" data-dp-del-up="${esc(u.id)}" aria-label="${esc(tr('Hapus'))}">${ico('i-trash')}</button>
        </div>
      </div>
    </div>`;
  }).join('');

  return `<div class="dp-grid dp-grid-2">
    <section class="dp-card">
      <div class="dp-card-head">
        <div>
          <h3 class="dp-card-title">${esc(tr('Target Tabungan'))}</h3>
          <p class="dp-card-sub">${esc(tr('Dana darurat, liburan, atau barang impian.'))}</p>
        </div>
        <button type="button" class="dp-btn primary sm" data-dp-buka-goal>${ico('i-plus')} ${esc(tr('Target'))}</button>
      </div>
      ${goals.length ? `<div class="dp-list">${kartuGoal}</div>`
        : `<div class="dp-empty">${ico('i-star')}<span>${esc(tr('Belum ada target tabungan.'))}</span></div>`}
    </section>
    <section class="dp-card">
      <div class="dp-card-head">
        <div>
          <h3 class="dp-card-title">${esc(tr('Cicilan, Utang & Piutang'))}</h3>
          <p class="dp-card-sub">${esc(tr('Posisi bersih'))}: ${esc(formatNominal(ringUp.posisiBersih, mu, s, { tampilkanPlus: ringUp.posisiBersih > 0 }))}</p>
        </div>
        <button type="button" class="dp-btn primary sm" data-dp-buka-up>${ico('i-plus')} ${esc(tr('Tambah'))}</button>
      </div>
      <div class="dp-kpi-row">
        <div class="dp-kpi"><span>${esc(tr('Sisa Utang'))}</span><b>${esc(formatNominal(ringUp.sisaUtang, mu, s))}</b></div>
        <div class="dp-kpi"><span>${esc(tr('Sisa Piutang'))}</span><b>${esc(formatNominal(ringUp.sisaPiutang, mu, s))}</b></div>
      </div>
      ${utangList.length ? `<div class="dp-list">${kartuUp}</div>`
        : `<div class="dp-empty">${ico('i-receipt')}<span>${esc(tr('Tidak ada catatan cicilan, utang, atau piutang.'))}</span></div>`}
    </section>
  </div>`;
}

export function renderModalB2(modal, data) {
  const opsiAkun = (selId) => `<option value="">—</option>` + data.akun.map(a => `<option value="${esc(a.id)}" ${selId === a.id ? 'selected' : ''}>${esc(a.nama)}</option>`).join('');

  if (modal.jenis === 'kat') {
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="kat" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Tambah Kategori Kustom'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nama kategori'))}
          <input type="text" class="dp-input" name="label" maxlength="32" placeholder="${esc(tr('Mis. Hewan peliharaan, Hobi…'))}" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Jenis'))}<select class="dp-select" name="tipe">
            <option value="keluar">${esc(tr('Pengeluaran'))}</option>
            <option value="masuk">${esc(tr('Pemasukan'))}</option>
          </select></label>
          <label class="dp-field">${esc(tr('Warna penanda'))}
            <input type="color" class="dp-input" name="warna" value="${WARNA_KUSTOM_PILIHAN[0]}" style="padding:4px">
          </label>
        </div>
        <label class="dp-field">${esc(tr('Ikon'))}
          <select class="dp-select" name="ikon">${IKON_KUSTOM_PILIHAN.map(ic => `<option value="${ic}">${ic.replace('i-', '')}</option>`).join('')}</select>
        </label>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'goal') {
    const g = modal.data || { nama: '', target: '', terkumpul: 0, tenggat: '', akunId: '', warna: '#3F6F5B' };
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="goal" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Target Tabungan') : tr('Tambah Target Tabungan'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nama target'))}
          <input type="text" class="dp-input" name="nama" value="${esc(g.nama)}" maxlength="60" placeholder="${esc(tr('Dana darurat, Liburan Jepang…'))}" required>
        </label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Nominal target'))}<input type="number" step="any" min="1" class="dp-input" name="target" value="${esc(g.target)}" required></label>
          <label class="dp-field">${esc(tr('Sudah terkumpul'))}<input type="number" step="any" min="0" class="dp-input" name="terkumpul" value="${esc(g.terkumpul ?? 0)}"></label>
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Tenggat (opsional)'))}<input type="date" class="dp-input" name="tenggat" value="${esc(g.tenggat || '')}"></label>
          <label class="dp-field">${esc(tr('Kantong terkait'))}<select class="dp-select" name="akunId">${opsiAkun(g.akunId || '')}</select></label>
        </div>
        <label class="dp-field">${esc(tr('Warna penanda'))}<input type="color" class="dp-input" name="warna" value="${esc(g.warna || '#3F6F5B')}" style="padding:4px"></label>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'setor-goal') {
    const g = data.targetTabungan.find(x => x.id === modal.id);
    if (!g) return '';
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="setor-goal" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Setor ke Target'))}: ${esc(g.nama)}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nominal setoran'))}
          <input type="number" step="any" min="1" class="dp-input" name="nominal" value="${esc(Math.max(1, g.target - g.terkumpul))}" required>
        </label>
        <label class="dp-field">${esc(tr('Catat juga sebagai transfer dari kantong (opsional)'))}
          <select class="dp-select" name="dariAkunId">${opsiAkun('')}</select>
        </label>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Setor'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'up') {
    const u = modal.data || { jenis: 'utang', nama: '', pihak: '', nominalTotal: '', sudahBayar: 0, cicilanPerBulan: '', jatuhTempo: '', catatan: '' };
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="up" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(modal.id ? tr('Ubah Utang / Piutang') : tr('Tambah Utang / Piutang'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Jenis'))}<select class="dp-select" name="jenis">
          <option value="utang" ${u.jenis === 'utang' ? 'selected' : ''}>${esc(tr('Utang / Cicilan'))}</option>
          <option value="piutang" ${u.jenis === 'piutang' ? 'selected' : ''}>${esc(tr('Piutang'))}</option>
        </select></label>
        <label class="dp-field">${esc(tr('Nama catatan'))}<input type="text" class="dp-input" name="nama" value="${esc(u.nama)}" maxlength="64" required></label>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Pihak terkait'))}<input type="text" class="dp-input" name="pihak" value="${esc(u.pihak || '')}" maxlength="60"></label>
          <label class="dp-field">${esc(tr('Jatuh tempo'))}<input type="date" class="dp-input" name="jatuhTempo" value="${esc(u.jatuhTempo || '')}"></label>
        </div>
        <div class="dp-grid dp-grid-2">
          <label class="dp-field">${esc(tr('Total nominal'))}<input type="number" step="any" min="1" class="dp-input" name="nominalTotal" value="${esc(u.nominalTotal)}" required></label>
          <label class="dp-field">${esc(tr('Sudah terbayar'))}<input type="number" step="any" min="0" class="dp-input" name="sudahBayar" value="${esc(u.sudahBayar ?? 0)}"></label>
        </div>
        <label class="dp-field">${esc(tr('Cicilan per bulan (opsional)'))}<input type="number" step="any" min="0" class="dp-input" name="cicilanPerBulan" value="${esc(u.cicilanPerBulan || '')}"></label>
        <label class="dp-field">${esc(tr('Catatan (opsional)'))}<textarea class="dp-textarea" name="catatan" maxlength="200">${esc(u.catatan || '')}</textarea></label>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }

  if (modal.jenis === 'bayar-up') {
    const u = data.utangPiutang.find(x => x.id === modal.id);
    if (!u) return '';
    const sisa = Math.max(0, u.nominalTotal - u.sudahBayar);
    const defaultNom = u.cicilanPerBulan > 0 ? Math.min(sisa, u.cicilanPerBulan) : sisa;
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="bayar-up" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Catat Pembayaran'))}: ${esc(u.nama)}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <label class="dp-field">${esc(tr('Nominal bayar'))}<input type="number" step="any" min="1" max="${sisa}" class="dp-input" name="nominal" value="${esc(defaultNom)}" required></label>
        <label class="dp-field">${esc(tr('Kantong'))}<select class="dp-select" name="akunId">${data.akun.map(a => `<option value="${esc(a.id)}">${esc(a.nama)}</option>`).join('')}</select></label>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
        </div>
      </form>
    </div>`;
  }
  return '';
}
