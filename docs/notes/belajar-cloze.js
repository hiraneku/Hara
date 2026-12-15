/* C3.30 · Active Recall Cloze Deletion `{{...}}` & Cornell Notes:
   - Sintaks `{{jawaban}}` atau `{{jawaban::petunjuk}}` di dalam catatan otomatis
     diekstrak menjadi kartu tutup-buka hafalan + bisa dikirim langsung ke Ruang Ujian SRS SM-2 (`state.ujian`).
   - Templat Cornell Notes 1-ketuk (kolom Kata Kunci/Pemicu 30% + Catatan Utama 70% + Ringkasan). */

import { state, save } from '../core/store.js?v=20261215142158';
import { esc } from '../core/dom.js?v=20261215142158';
import { toast } from '../core/toast.js?v=20261215142158';
import { t as tr } from '../core/i18n.js?v=20261215142158';
import { makeBlock, makeNote, plainText, touch } from './note-model.js?v=20261215142158';
import { openNote } from './model.js?v=20261215142158';
import { buatRuang, tambahSoal, catatNilaiSoalSrs, buatSoal } from './ujian-murni.js?v=20261215142158';
import { openPop, closeAll } from './menus/pop.js?v=20261215142158';

const CLOZE_RE = /\{\{([^{}]+?)\}\}/g;

/**
 * Ekstrak seluruh kartu Cloze dari teks atau sebuah catatan.
 * Mendukung `{{jawaban}}` dan `{{jawaban::petunjuk}}`.
 */
export function ekstrakKartuCloze(sumber) {
  const teks = typeof sumber === 'string' ? sumber : plainText(sumber || {});
  const barisList = String(teks || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const kartu = [];

  for (const baris of barisList) {
    const cocok = [...baris.matchAll(CLOZE_RE)];
    if (!cocok.length) continue;
    cocok.forEach((m, idx) => {
      const isi = m[1].trim();
      if (!isi) return;
      const [jawabMentah, petunjukMentah] = isi.split('::');
      const jawaban = String(jawabMentah || '').trim();
      const petunjuk = String(petunjukMentah || '').trim();
      if (!jawaban) return;
      /* Hanya sembunyikan cloze ke-idx; cloze lain di baris sama ditampilkan apa adanya */
      let hitung = 0;
      const pertanyaan = baris.replace(CLOZE_RE, (_, inner) => {
        const cur = hitung++;
        const [j] = inner.split('::');
        if (cur === idx) return petunjuk ? `[${petunjuk}]` : '[ …… ]';
        return String(j || '').trim();
      });
      kartu.push({
        pertanyaan,
        jawaban,
        petunjuk,
        sumberId: typeof sumber === 'object' ? sumber?.id || null : null,
        sumberJudul: typeof sumber === 'object' ? sumber?.title || '' : '',
      });
    });
  }
  return kartu;
}

/** Kirim seluruh kartu Cloze dari catatan ke Ruang Ujian SRS SM-2 (`state.ujian`). */
export function kirimClozeKeSrs(note) {
  const kartu = ekstrakKartuCloze(note);
  if (!kartu.length) return { ruang: null, ditambah: 0 };
  if (!Array.isArray(state.ujian)) state.ujian = [];
  const namaRuang = `${tr('Cloze')}: ${note.title || tr('Tanpa judul')}`;
  let ruang = state.ujian.find(r => r && r.nama === namaRuang);
  if (!ruang) {
    const dibuat = buatRuang({ nama: namaRuang });
    if (!dibuat.ok) return { ruang: null, ditambah: 0 };
    ruang = dibuat.ruang;
    state.ujian.unshift(ruang);
  }
  const ada = new Set((ruang.soal || []).map(s => `${s.pertanyaan}||${s.jawaban}`));
  let ditambah = 0;
  for (const k of kartu) {
    const key = `${k.pertanyaan}||${k.jawaban}`;
    if (ada.has(key)) continue;
    const r = tambahSoal(ruang, {
      pertanyaan: k.pertanyaan,
      jawaban: k.jawaban,
      sumberId: note.id,
      sumberJudul: note.title || '',
    });
    if (r && r.ok) {
      ada.add(key);
      ditambah++;
    }
  }
  save();
  return { ruang, ditambah };
}

/** Buat catatan baru dengan struktur resmi Cornell Notes (Kata Kunci 30% + Catatan 70% + Ringkasan). */
export function buatCatatanCornell(judul = '') {
  const baru = makeNote({
    title: String(judul || '').trim() || tr('Cornell Notes — Topik Baru'),
    tags: ['belajar/cornell'],
    blocks: [
      makeBlock({ type: 'callout', content: tr('Tip Active Recall: bungkus konsep penting dengan {{jawaban}} atau {{jawaban::petunjuk}} untuk latihan tutup-buka & SRS otomatis.'), meta: { tone: 'info' } }),
      makeBlock({ type: 'heading', content: tr('Kata Kunci & Catatan Utama'), meta: { level: 2 } }),
      makeBlock({
        type: 'columns',
        content: '',
        meta: {
          rasio: '35-65',
          kolom: [
            `<b>${esc(tr('Kata Kunci / Pertanyaan'))}</b><br>• Apa ide utamanya?<br>• Mengapa ini penting?`,
            `<b>${esc(tr('Catatan Utama'))}</b><br>Tulis penjelasan inti di sini. Contoh hafalan: Ibu kota Indonesia adalah {{Jakarta::kota besar}} → {{Nusantara}}.`,
          ],
        },
      }),
      makeBlock({ type: 'heading', content: tr('Ringkasan (dengan kata sendiri)'), meta: { level: 2 } }),
      makeBlock({ type: 'paragraph', content: '' }),
    ],
  });
  state.seq++;
  state.notes.unshift(baru);
  state.openId = baru.id;
  save();
  openNote(baru.id);
  toast(tr('Templat Cornell Notes dibuat'));
  return baru;
}

export function bukaLatihanCloze() {
  const n = (state.notes || []).find(x => x.id === state.openId) || null;
  const kartu = n ? ekstrakKartuCloze(n) : [];
  let idx = 0;
  let buka = false;
  const sesiSoal = kartu.map(k => buatSoal(k)).filter(r => r.ok).map(r => r.soal);

  const render = () => {
    const cur = sesiSoal[idx] || null;
    const isi = !kartu.length
      ? `<p class="qry-empty">${esc(tr('Belum ada sintaks {{jawaban}} di catatan ini. Bungkus kata penting dengan {{...}} untuk membuat kartu hafalan otomatis, atau buat catatan Cornell Notes.'))}</p>`
      : `<div class="cl-card">
          <div class="cl-cnt">${idx + 1} / ${kartu.length}</div>
          <div class="cl-q">${esc(cur.pertanyaan)}</div>
          ${buka
            ? `<div class="cl-a"><b>${esc(tr('Jawaban'))}:</b> ${esc(cur.jawaban)}</div>
               <div class="cl-srs">
                 ${[[1, 'Ulang'], [2, 'Sulit'], [3, 'Baik'], [4, 'Mudah']].map(([v, l]) =>
                   `<button type="button" class="chart-tab" data-cl-rate="${v}">${esc(tr(l))}</button>`
                 ).join('')}
               </div>`
            : `<button type="button" class="btn btn-pri" id="cl-show" style="margin-top:10px">${esc(tr('Tampilkan jawaban'))}</button>`}
        </div>`;

    openPop(`<div class="rn-modal-box" style="max-width:500px;max-height:82vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-brain"/></svg> ${esc(tr('Active Recall Cloze & Cornell'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      ${isi}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px">
        ${kartu.length && n ? `<button type="button" class="btn btn-pri" id="cl-srs-send" style="height:34px;font-size:12px"><svg class="ico-sm" aria-hidden="true"><use href="#i-bolt"/></svg> ${esc(tr('Kirim ke SRS SM-2 ({n} kartu)', { n: kartu.length }))}</button>` : ''}
        <button type="button" class="btn btn-sec" id="cl-cornell" style="height:34px;font-size:12px"><svg class="ico-sm" aria-hidden="true"><use href="#i-note"/></svg> ${esc(tr('Buat Cornell Notes baru'))}</button>
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onclick = e => {
      if (e.target.closest('#cl-show')) { buka = true; render(); return; }
      const rt = e.target.closest('[data-cl-rate]');
      if (rt && cur) {
        catatNilaiSoalSrs(cur, Number(rt.dataset.clRate));
        idx = (idx + 1) % sesiSoal.length;
        buka = false;
        render();
        return;
      }
      if (e.target.closest('#cl-srs-send') && n) {
        const { ditambah } = kirimClozeKeSrs(n);
        toast(ditambah
          ? tr('{n} kartu Cloze dikirim ke Ruang Ujian SRS SM-2', { n: ditambah })
          : tr('Semua kartu Cloze sudah ada di Ruang Ujian SRS'));
        return;
      }
      if (e.target.closest('#cl-cornell')) {
        closeAll();
        buatCatatanCornell();
      }
    };
  };

  render();
}
