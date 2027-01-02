/* UI Jiwa di Layar Chat (23.2 — S5 chip recall & S6 kartu milestone):
   builder HTML murni dari data yang sudah terkurasi mesinnya —
   chipRecall membaca msg.recall (cuplikan ingatan yang benar-benar
   disuntikkan konteks ke prompt balasan itu), kartuArcHubungan membaca
   familiarity platonic opt-in dari owner-bond. Keduanya tidak pernah
   mengarang: tanpa data, tidak ada elemen sama sekali. */
import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { formatRecallOrganik } from './maou-jiwa.js?v=20261216024527';
import { mengandungRahasiaMemori } from './memori-idb.js?v=20261216024527';
import { AMBANG_ACQUAINTANCE, AMBANG_FRIEND } from './owner-bond.js?v=20261216024527';

/* S5: chip jejak ingatan transparan di bawah gelembung balasan.
   Cuplikan berper pola rahasia dibuang di sini juga (pertahanan lapis
   tampil) walau normalisasi persistensi sudah menyaringnya. */
export function chipRecall(msg) {
  const rec = (Array.isArray(msg?.recall) ? msg.recall : [])
    .map(x => String(x || '').trim())
    .filter(x => x && !mengandungRahasiaMemori(x))
    .slice(0, 2);
  if (!rec.length) return '';
  return `<div class="as-recall-list" aria-label="${esc(tr('Ingatan yang dipakai balasan ini'))}">${
    rec.map(x => {
      const kalimat = formatRecallOrganik(x);
      return `<span class="as-recall-chip" title="${esc(kalimat)}"><span class="as-recall-ico" aria-hidden="true">✦</span>${esc(kalimat)}</span>`;
    }).join('')
  }</div>`;
}

/* S6: kartu milestone progresi kedekatan platonis (opt-in). Tanpa
   opt-in aktif tidak ada kartu — progresi adalah pilihan pengguna,
   bukan sesuatu yang dipamerkan diam-diam. */
export function kartuArcHubungan(fam) {
  if (!fam || !fam.aktif) return '';
  const skor = Math.max(0, Math.min(1000, Number(fam.skor) || 0));
  const jumlah = Math.max(0, Number(fam.jumlahGiliran) || 0);
  const tahapIdx = fam.tingkat === 'friend' ? 2 : (fam.tingkat === 'acquaintance' ? 1 : 0);
  const simpul = [
    { label: tr('Baru kenal'), ambang: 0 },
    { label: tr('Kenalan'), ambang: AMBANG_ACQUAINTANCE },
    { label: tr('Teman (Platonis)'), ambang: AMBANG_FRIEND },
  ];
  const berikutnya = simpul[tahapIdx + 1] || null;
  const hint = berikutnya
    ? tr('{n} lagi menuju {tahap}', { n: Math.max(0, berikutnya.ambang - skor), tahap: berikutnya.label })
    : tr('Tahap tertinggi sudah tercapai');
  const persen = berikutnya
    ? Math.max(0, Math.min(100, Math.round(((skor - simpul[tahapIdx].ambang) / Math.max(1, berikutnya.ambang - simpul[tahapIdx].ambang)) * 100)))
    : 100;
  return `<section class="as-arc-card" aria-label="${esc(tr('Progresi kedekatan platonis (opt-in)'))}">
    <div class="as-arc-head">
      <span class="as-arc-judul">${esc(tr('Progresi kedekatan platonis (opt-in)'))}</span>
      <span class="as-arc-jml">${esc(tr('{n} interaksi', { n: jumlah }))}</span>
    </div>
    <div class="as-arc-track" role="list">${simpul.map((s, i) => `<span class="as-arc-node${i < tahapIdx ? ' selesai' : ''}${i === tahapIdx ? ' aktif' : ''}" role="listitem"${i === tahapIdx ? ' aria-current="step"' : ''}><i aria-hidden="true"></i>${esc(s.label)}</span>`).join('')}</div>
    <div class="as-arc-bar" aria-hidden="true"><span style="width:${persen}%"></span></div>
    <p class="as-arc-hint">${esc(hint)}</p>
  </section>`;
}
