/* C3.2 · Asisten Penulisan Kontekstual Offline (0 MB Instan, Pratinjau + Undo):
   6 aksi penulisan cerdas langsung di perangkat:
   1. Ringkas Catatan (TL;DR Callout berbasis skor frekuensi & posisi kalimat)
   2. Ubah jadi Poin / Notulen Rapat terstruktur
   3. Ekstrak Tugas & Tenggat otomatis menjadi blok To-Do
   4. Rapikan Ejaan, Spasi & Struktur Kalimat
   5. Saran Judul & #Tag Otomatis (memakai KLASTER_KONSEP semantik)
   6. Buat Flashcard / Kuis Hafalan otomatis dari definisi & sub-judul */

import { state, save } from '../core/store.js?v=20261215154837';
import { esc } from '../core/dom.js?v=20261215154837';
import { toast } from '../core/toast.js?v=20261215154837';
import { t as tr } from '../core/i18n.js?v=20261215154837';
import { plainText, makeBlock, blockToHtml, touch } from './note-model.js?v=20261215154837';
import { KLASTER_KONSEP, ekstrakToken } from './ai-semantik.js?v=20261215154837';
import { openPop, closeAll, pop } from './menus/pop.js?v=20261215154837';
import { docEl } from './editor/caret.js?v=20261215154837';
import { snap } from './editor/history.js?v=20261215154837';
import { refresh } from './editor/cleanup.js?v=20261215154837';
import { pastikanKolomAkhir } from './editor/blocks.js?v=20261215154837';
import { statusMesinLlm, jalankanInferensiLlm, pisahThinking } from '../asisten/mesin-llm.js?v=20261215154837';
import { markdownKeBlokCatatan } from '../asisten/simpan-catatan.js?v=20261215154837';
import { karakterAktif } from '../asisten/karakter.js?v=20261215154837';

const stripHtml = s => String(s || '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .trim();

const STOP = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada', 'adalah', 'ini', 'itu',
  'atau', 'juga', 'sudah', 'akan', 'bisa', 'agar', 'karena', 'oleh', 'dalam', 'tidak',
  'ada', 'jadi', 'harus', 'saya', 'kami', 'kita', 'anda', 'mereka', 'lebih', 'sangat',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'not', 'but',
]);

/* 1. RINGKAS CATATAN (TL;DR) */
export function ringkasCatatanTldr(note, maksKalimat = 3) {
  const teks = plainText(note);
  const kalimat = teks
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.trim())
    .filter(s => s.length >= 18);
  if (!kalimat.length) return [];
  if (kalimat.length <= maksKalimat) return kalimat;

  const freq = new Map();
  for (const k of kalimat) {
    for (const tk of ekstrakToken(k)) {
      if (tk.length < 3 || STOP.has(tk)) continue;
      freq.set(tk, (freq.get(tk) || 0) + 1);
    }
  }
  const skor = kalimat.map((k, idx) => {
    const toks = ekstrakToken(k).filter(t => t.length >= 3 && !STOP.has(t));
    const sum = toks.reduce((a, t) => a + (freq.get(t) || 0), 0);
    const norm = toks.length ? sum / Math.sqrt(toks.length) : 0;
    const bonusPos = idx === 0 ? 1.35 : (idx === kalimat.length - 1 ? 1.1 : 1.0);
    const bonusAngka = /\d/.test(k) ? 1.12 : 1.0;
    return { idx, teks: k, nilai: norm * bonusPos * bonusAngka };
  });
  return skor
    .sort((a, b) => b.nilai - a.nilai)
    .slice(0, maksKalimat)
    .sort((a, b) => a.idx - b.idx)
    .map(x => x.teks);
}

/* 2. UBAH JADI POIN / NOTULEN RAPAT */
export function ubahKeNotulenPoin(note) {
  const teks = plainText(note);
  const baris = teks
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.replace(/^[-•*]\s*/, '').trim())
    .filter(s => s.length >= 6);
  const keputusan = [];
  const tindakLanjut = [];
  const poinUtama = [];
  for (const b of baris) {
    const low = b.toLowerCase();
    if (/\b(sepakat|diputuskan|keputusan|disetujui|final|decided|agreed)\b/.test(low)) {
      keputusan.push(b);
    } else if (/\b(perlu|harus|tolong|kirim|buat|cek|hubungi|follow.?up|deadline|besok|segera|todo|action)\b/.test(low)) {
      tindakLanjut.push(b);
    } else {
      poinUtama.push(b);
    }
  }
  return { poinUtama, keputusan, tindakLanjut };
}

/* 3. EKSTRAK TUGAS & TENGGAT */
export function ekstrakTugasDariCatatan(note) {
  const blokSudahTodo = new Set(
    (note?.blocks || [])
      .filter(b => b.type === 'todo')
      .map(b => stripHtml(b.content).toLowerCase())
  );
  const hasil = [];
  const dilihat = new Set();
  for (const b of (note?.blocks || [])) {
    if (b.type === 'todo' || b.type === 'code' || b.type === 'divider') continue;
    const kalimat = stripHtml(b.content).split(/(?<=[.!?])\s+|\n+/);
    for (const k of kalimat) {
      const s = k.replace(/^[-•*]\s*/, '').trim();
      if (s.length < 8 || s.length > 180) continue;
      const low = s.toLowerCase();
      const ciriTugas = /\b(harus|perlu|jangan lupa|ingat|tolong|kirim|bayar|beli|cek|hubungi|selesaikan|kerjakan|siapkan|follow.?up|deadline|tenggat|besok|lusa|todo|must|need to|remember to)\b/.test(low);
      if (!ciriTugas) continue;
      if (blokSudahTodo.has(low) || dilihat.has(low)) continue;
      dilihat.add(low);
      hasil.push(s);
    }
  }
  return hasil.slice(0, 12);
}

/* 4. RAPIKAN EJAAN, SPASI & STRUKTUR */
export function rapikanEjaanDanStruktur(teks) {
  let s = String(teks || '');
  /* Hapus spasi ganda */
  s = s.replace(/[ \t]{2,}/g, ' ');
  /* Hapus spasi sebelum tanda baca */
  s = s.replace(/\s+([,.;:!?])/g, '$1');
  /* Pastikan spasi sesudah koma/titik-koma/seru/tanya */
  s = s.replace(/([,;!?])([^\s\d"')\]])/g, '$1 $2');
  /* Pastikan spasi sesudah titik kalimat (lewati angka desimal, URL, & ekstensi domain/berkas umum) */
  s = s.replace(/([a-z\u00C0-\u024F]{2,})\.(?!(?:com|id|org|net|io|ai|app|co|go|ac|js|ts|md|pdf|png|jpg|jpeg|svg|json|html|css)\b)([a-zA-Z\u00C0-\u024F]{2,})/g, '$1. $2');
  /* Kapitalisasi awal string & setelah titik/tanya/seru */
  s = s.trim();
  if (s) s = s[0].toUpperCase() + s.slice(1);
  s = s.replace(/([.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());
  return s;
}

/* 5. SARAN JUDUL & #TAG OTOMATIS */
export function sarankanJudulDanTag(note) {
  const teks = plainText(note);
  const barisPertama = teks.split('\n').map(x => x.trim()).find(x => x.length >= 4) || '';
  const headingPertama = (note?.blocks || []).find(b => b.type === 'heading' && stripHtml(b.content));
  const judulMentah = headingPertama ? stripHtml(headingPertama.content) : barisPertama;
  const judul = judulMentah
    ? (judulMentah.length > 54 ? judulMentah.slice(0, 52).replace(/\s+\S*$/, '') + '…' : judulMentah)
    : tr('Catatan Baru');

  const low = `${note?.title || ''} ${teks}`.toLowerCase();
  const toks = ekstrakToken(low).filter(t => t.length >= 3 && !STOP.has(t));
  const skorTag = new Map();

  /* Cocokkan dengan KLASTER_KONSEP semantik untuk tag topik bersih */
  for (const klaster of KLASTER_KONSEP) {
    let hit = 0;
    for (const kata of (klaster.kata || [])) {
      if (low.includes(kata)) hit++;
    }
    if (hit >= 2 && klaster.id) {
      skorTag.set(klaster.id, hit * 3);
    }
  }

  /* Tambah kata paling sering muncul di catatan */
  const freq = new Map();
  for (const tk of toks) freq.set(tk, (freq.get(tk) || 0) + 1);
  for (const [k, c] of [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
    if (/^[a-z]{3,16}$/.test(k) && c >= 2) {
      skorTag.set(k, (skorTag.get(k) || 0) + c);
    }
  }

  const sudah = new Set((note?.tags || []).map(t => String(t).toLowerCase()));
  const tags = [...skorTag.entries()]
    .filter(([k]) => !sudah.has(k))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k]) => k);

  return { judul, tags };
}

/* 6. BUAT FLASHCARD / SOAL KUIS OTOMATIS */
export function ekstrakKartuBelajarDariCatatan(note) {
  const kartu = [];
  const blocks = Array.isArray(note?.blocks) ? note.blocks : [];
  const dilihat = new Set();
  const tambah = (depan, belakang) => {
    const d = depan.trim(), b = belakang.trim();
    if (d.length < 3 || b.length < 6 || dilihat.has(d.toLowerCase())) return;
    dilihat.add(d.toLowerCase());
    kartu.push({ depan: d, belakang: b });
  };

  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const t = stripHtml(blk.content);
    /* Pola Heading -> Paragraf berikutnya */
    if (blk.type === 'heading' && t && blocks[i + 1] && blocks[i + 1].type === 'paragraph') {
      const jawab = stripHtml(blocks[i + 1].content);
      if (jawab.length >= 12) tambah(tr('Jelaskan tentang "{topik}"', { topik: t }), jawab.slice(0, 220));
    }
    /* Pola "X adalah Y" / "X merupakan Y" / "X adalah: Y" */
    const mDef = /^([A-Z\u00C0-\u024Fa-z0-9\s-]{3,48}?)\s+(?:adalah|merupakan|ialah|artinya|is|means)\s+(.{10,220})$/i.exec(t);
    if (mDef) {
      tambah(tr('Apa yang dimaksud dengan {istilah}?', { istilah: mDef[1].trim() }), mDef[2].trim());
      continue;
    }
    /* Pola "Istilah: Penjelasan" */
    const mKol = /^([A-Z\u00C0-\u024Fa-z0-9\s-]{3,42})\s*:\s*(.{12,220})$/.exec(t);
    if (mKol && !/^https?$/i.test(mKol[1].trim())) {
      tambah(mKol[1].trim(), mKol[2].trim());
    }
  }
  return kartu.slice(0, 10);
}

/* Sisip array blok ke awal atau akhir .ed-doc dengan 1 snapshot Undo */
function sisipBanyakBlok(blocks, diAwal = false) {
  const d = docEl();
  if (!d || !blocks.length) return;
  snap();
  const frag = document.createDocumentFragment();
  for (const blk of blocks) {
    const w = document.createElement('div');
    w.innerHTML = blockToHtml(blk);
    if (w.firstElementChild) frag.appendChild(w.firstElementChild);
  }
  if (diAwal && d.firstChild) d.insertBefore(frag, d.firstChild);
  else d.appendChild(frag);
  pastikanKolomAkhir(d);
  refresh();
}

/** Buka bottom-sheet Asisten Penulisan Kontekstual Offline. */
const INSTRUKSI_LLM_TULIS = {
  ringkas: 'Ringkas catatan berikut menjadi 3–5 poin inti yang tajam dalam Markdown. Tanpa basa-basi.',
  rapikan: 'Rapikan ejaan, struktur kalimat, dan kejelasan catatan berikut tanpa mengubah maknanya. Balas dalam Markdown rapi.',
  kembangkan: 'Kembangkan ide pada catatan berikut menjadi uraian lebih kaya, terstruktur dengan sub-judul dan contoh konkret dalam Markdown.',
  outline: 'Susun kerangka (outline) terstruktur dengan heading (##) dan sub-poin (-) dari catatan berikut.',
  tugas: 'Ekstrak seluruh tindakan konkret dari catatan berikut menjadi daftar checklist Markdown (- [ ] ...).',
  terjemah: 'Terjemahkan catatan berikut secara alami ke Bahasa Inggris (atau ke Bahasa Indonesia jika teks aslinya berbahasa Inggris). Pertahankan format Markdown.',
};

/* Inline AI LLM untuk Editor Catatan (Tahap 3 Ambient AI):
   Menggunakan mesin AI aktif (Cloud API / Offline GGUF) dan mengembalikan blok asli Hara. */
export async function jalankanAksiTulisLlm(note, mode = 'ringkas') {
  const st = statusMesinLlm();
  if (!st.siapLlm) {
    return { ok: false, fallback: true, pesan: tr('Mesin AI LLM belum aktif. Aktifkan Cloud API atau GGUF di Mesin AI & API.') };
  }
  const isi = plainText(note).trim();
  if (!isi) {
    return { ok: false, pesan: tr('Catatan masih kosong untuk diolah AI.') };
  }
  const instruksi = INSTRUKSI_LLM_TULIS[mode] || INSTRUKSI_LLM_TULIS.ringkas;
  const kar = karakterAktif();
  const res = await jalankanInferensiLlm({
    pesan: [
      { role: 'system', content: `Kamu adalah ${kar.nama}, asisten editor catatan profesional di Hara. ${instruksi}` },
      { role: 'user', content: `Judul: ${note.title || 'Tanpa judul'}\n\n${isi.slice(0, 4200)}` },
    ],
  });
  if (!res.ok || !res.teks?.trim()) {
    return { ok: false, pesan: res.pesan || tr('Gagal memproses catatan dengan AI.') };
  }
  const { jawaban } = pisahThinking(res.teks);
  const hasil = jawaban.trim();
  return {
    ok: true,
    teks: hasil,
    blok: markdownKeBlokCatatan(hasil),
    mesin: res.mesin || st.label,
  };
}

export function bukaAsistenTulis() {
  const n = (state.notes || []).find(x => x.id === state.openId);
  if (!n) { toast(tr('Buka sebuah catatan terlebih dahulu')); return; }

  const stLlm = statusMesinLlm();
  const ic = id => `<svg class="ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;
  const aksiLlmList = stLlm.siapLlm ? [
    { id: 'llm-ringkas', ikon: ic('i-sparkle'), nama: tr('Ringkas AI'), ket: tr('Ringkasan cerdas lewat {mesin}', { mesin: stLlm.label }) },
    { id: 'llm-rapikan', ikon: ic('i-pen'), nama: tr('Poles Bahasa AI'), ket: tr('Perbaiki alur & gaya penulisan alami') },
    { id: 'llm-kembangkan', ikon: ic('i-list'), nama: tr('Kembangkan Ide AI'), ket: tr('Elaborasi argumen & sub-poin terstruktur') },
    { id: 'llm-outline', ikon: ic('i-hash'), nama: tr('Buat Outline AI'), ket: tr('Susun kerangka bab & poin utama') },
    { id: 'llm-terjemah', ikon: ic('i-brain'), nama: tr('Terjemahkan AI (ID↔EN)'), ket: tr('Terjemahan alami mempertahankan format') },
  ] : [];
  const aksiList = [
    { id: 'tldr', ikon: ic('i-sparkle'), nama: tr('Ringkas (TL;DR)'), ket: tr('Sisipkan kotak ringkasan inti di awal catatan') },
    { id: 'notulen', ikon: ic('i-list'), nama: tr('Ubah jadi Poin & Notulen'), ket: tr('Pisahkan poin utama, keputusan, & tindak lanjut') },
    { id: 'tugas', ikon: ic('i-check-box'), nama: tr('Ekstrak Tugas & Tenggat'), ket: tr('Ubah kalimat tindakan menjadi daftar tugas') },
    { id: 'rapikan', ikon: ic('i-pen'), nama: tr('Rapikan Ejaan & Struktur'), ket: tr('Perbaiki spasi, tanda baca, & kapitalisasi kalimat') },
    { id: 'meta', ikon: ic('i-hash'), nama: tr('Saran Judul & Tag'), ket: tr('Usulkan judul ringkas & tag topik otomatis') },
    { id: 'kuis', ikon: ic('i-brain'), nama: tr('Buat Kartu Hafalan / Kuis'), ket: tr('Ekstrak tanya-jawab otomatis sebagai blok lipat') },
  ];

  const html = `<div class="aiw-wrap">
    <div class="aiw-hd">
      <div class="aiw-t">${ic('i-sparkle')} ${esc(stLlm.siapLlm ? tr('Asisten Penulisan AI') : tr('Asisten Penulisan Offline'))}</div>
      <div class="aiw-sub">${esc(tr('Semua perubahan bisa dibatalkan lewat Undo.'))}</div>
    </div>
    ${aksiLlmList.length ? `<div class="aiw-grid">${aksiLlmList.map(a => `<button type="button" class="aiw-btn" data-aiw="${a.id}">
      <span class="aiw-ico">${a.ikon}</span>
      <span class="aiw-b"><b>${esc(a.nama)}</b><small>${esc(a.ket)}</small></span>
    </button>`).join('')}</div>` : ''}
    <div class="aiw-grid">${aksiList.map(a => `<button type="button" class="aiw-btn" data-aiw="${a.id}">
      <span class="aiw-ico">${a.ikon}</span>
      <span class="aiw-b"><b>${esc(a.nama)}</b><small>${esc(a.ket)}</small></span>
    </button>`).join('')}</div>
    <div class="aiw-prev" data-aiw-prev hidden></div>
  </div>`;

  openPop(html, null);
  const sh = pop()?.querySelector('.aiw-wrap');
  if (!sh) return;
  const prev = sh.querySelector('[data-aiw-prev]');
  let terapkanFn = null;

  const tampilkanPreview = (judul, isiHtml, fn) => {
    terapkanFn = fn;
    prev.hidden = false;
    prev.innerHTML = `<div class="aiw-prev-h">${esc(judul)}</div>
      <div class="aiw-prev-b">${isiHtml}</div>
      <div class="aiw-prev-act">
        <button type="button" class="btn btn-sec" data-aiw-batal>${esc(tr('Batal'))}</button>
        <button type="button" class="btn btn-pri" data-aiw-ok>${esc(tr('Terapkan'))}</button>
      </div>`;
  };

  const tanganiKlik = e => {
    if (e.target.closest?.('[data-aiw-batal]')) { prev.hidden = true; terapkanFn = null; return; }
    if (e.target.closest?.('[data-aiw-ok]') && terapkanFn) {
      terapkanFn();
      sh.removeEventListener('click', tanganiKlik);
      closeAll();
      return;
    }
    const btn = e.target.closest?.('[data-aiw]');
    if (!btn) return;
    const id = btn.dataset.aiw;

    if (id.startsWith('llm-')) {
      const modeLlm = id.slice(4);
      prev.hidden = false;
      prev.innerHTML = `<div class="aiw-prev-h">${esc(tr('Menyusun dengan AI…'))}</div><div class="aiw-prev-b"><p>${esc(tr('Mohon tunggu sebentar…'))}</p></div>`;
      jalankanAksiTulisLlm(n, modeLlm).then(res => {
        if (!res.ok) {
          prev.hidden = true;
          toast(res.pesan || tr('Gagal memproses catatan dengan AI.'));
          return;
        }
        tampilkanPreview(
          `${tr('Pratinjau AI')} (${res.mesin})`,
          `<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${esc(res.teks.slice(0, 1200))}</pre>`,
          () => {
            if (res.blok?.length) {
              sisipBanyakBlok(res.blok, modeLlm === 'ringkas');
              toast(tr('Hasil AI disisipkan ke catatan'));
            }
          }
        );
      });
      return;
    }

    if (id === 'tldr') {
      const k = ringkasCatatanTldr(n);
      if (!k.length) { toast(tr('Isi catatan masih terlalu singkat untuk diringkas')); return; }
      tampilkanPreview(
        tr('Pratinjau Ringkasan TL;DR'),
        `<ul>${k.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`,
        () => {
          sisipBanyakBlok([makeBlock({
            type: 'callout',
            content: `<b>TL;DR:</b> ${k.map(esc).join(' · ')}`,
            meta: { variant: 'info', label: tr('Ringkasan') },
          })], true);
          toast(tr('Ringkasan TL;DR ditambahkan'));
        }
      );
    } else if (id === 'notulen') {
      const { poinUtama, keputusan, tindakLanjut } = ubahKeNotulenPoin(n);
      if (!poinUtama.length && !keputusan.length && !tindakLanjut.length) {
        toast(tr('Belum ada teks yang cukup untuk disusun jadi notulen')); return;
      }
      tampilkanPreview(
        tr('Pratinjau Struktur Notulen'),
        `<p><b>${esc(tr('Poin Utama'))}:</b> ${poinUtama.length} · <b>${esc(tr('Keputusan'))}:</b> ${keputusan.length} · <b>${esc(tr('Tindak Lanjut'))}:</b> ${tindakLanjut.length}</p>`,
        () => {
          const baru = [makeBlock({ type: 'divider', content: '' })];
          if (poinUtama.length) {
            baru.push(makeBlock({ type: 'heading', content: esc(tr('Poin Utama')), meta: { level: 2 } }));
            poinUtama.slice(0, 8).forEach(x => baru.push(makeBlock({ type: 'bullet', content: esc(x) })));
          }
          if (keputusan.length) {
            baru.push(makeBlock({ type: 'heading', content: esc(tr('Keputusan')), meta: { level: 2 } }));
            keputusan.forEach(x => baru.push(makeBlock({ type: 'callout', content: esc(x), meta: { variant: 'tip' } })));
          }
          if (tindakLanjut.length) {
            baru.push(makeBlock({ type: 'heading', content: esc(tr('Tindak Lanjut')), meta: { level: 2 } }));
            tindakLanjut.forEach(x => baru.push(makeBlock({ type: 'todo', content: esc(x), meta: { checked: false } })));
          }
          sisipBanyakBlok(baru, false);
          toast(tr('Notulen terstruktur ditambahkan'));
        }
      );
    } else if (id === 'tugas') {
      const tugas = ekstrakTugasDariCatatan(n);
      if (!tugas.length) { toast(tr('Tidak ditemukan kalimat tugas baru di catatan ini')); return; }
      tampilkanPreview(
        tr('Tugas Terdeteksi ({n})', { n: tugas.length }),
        `<ul>${tugas.map(t => `<li>☐ ${esc(t)}</li>`).join('')}</ul>`,
        () => {
          const baru = [
            makeBlock({ type: 'heading', content: esc(tr('Tugas Terekstrak')), meta: { level: 3 } }),
            ...tugas.map(t => makeBlock({ type: 'todo', content: esc(t), meta: { checked: false } })),
          ];
          sisipBanyakBlok(baru, false);
          toast(tr('{n} tugas ditambahkan', { n: tugas.length }));
        }
      );
    } else if (id === 'rapikan') {
      const d = docEl();
      if (!d) return;
      const blokP = [...d.querySelectorAll('.b-p,.b-li,.b-ol,.b-quote')];
      let ubah = 0;
      const rencana = [];
      for (const el of blokP) {
        if (el.querySelector('a,span,b,i,u,code')) continue;
        const asli = el.textContent || '';
        const rapi = rapikanEjaanDanStruktur(asli);
        if (rapi && rapi !== asli) { ubah++; rencana.push({ el, rapi }); }
      }
      if (!ubah) { toast(tr('Teks paragraf sudah rapi')); return; }
      tampilkanPreview(
        tr('{n} paragraf akan dirapikan', { n: ubah }),
        `<p>${esc(rencana[0].rapi.slice(0, 140))}</p>`,
        () => {
          snap();
          for (const r of rencana) r.el.textContent = r.rapi;
          refresh();
          toast(tr('{n} paragraf dirapikan', { n: ubah }));
        }
      );
    } else if (id === 'meta') {
      const { judul, tags } = sarankanJudulDanTag(n);
      tampilkanPreview(
        tr('Saran Judul & Tag'),
        `<p><b>${esc(tr('Judul'))}:</b> ${esc(judul)}</p>
         <p><b>${esc(tr('Tag'))}:</b> ${tags.length ? tags.map(t => `#${esc(t)}`).join(' ') : esc(tr('Sudah lengkap'))}</p>`,
        () => {
          const tEl = document.getElementById('ed-title');
          if (!n.title && tEl) { tEl.value = judul; n.title = judul; }
          if (tags.length) {
            const gabung = new Set([...(n.tags || []), ...tags]);
            n.tags = [...gabung];
            const tagLine = tags.map(t => `<span class="tg">#${esc(t)}</span>`).join(' ');
            sisipBanyakBlok([makeBlock({ type: 'paragraph', content: tagLine })], false);
          }
          touch(n);
          save();
          toast(tr('Judul & tag diterapkan'));
        }
      );
    } else if (id === 'kuis') {
      const kartu = ekstrakKartuBelajarDariCatatan(n);
      if (!kartu.length) { toast(tr('Belum ditemukan pola definisi ("X adalah Y" atau "Istilah: Isi")')); return; }
      tampilkanPreview(
        tr('{n} Kartu Hafalan Siap Dibuat', { n: kartu.length }),
        `<ul>${kartu.slice(0, 4).map(k => `<li><b>${esc(k.depan)}</b><br><small>${esc(k.belakang.slice(0, 90))}</small></li>`).join('')}</ul>`,
        () => {
          const baru = [
            makeBlock({ type: 'heading', content: esc(tr('Kartu Hafalan Otomatis')), meta: { level: 3 } }),
            ...kartu.map(k => makeBlock({ type: 'toggle', content: esc(k.belakang), meta: { summary: k.depan, open: false } })),
          ];
          sisipBanyakBlok(baru, false);
          toast(tr('{n} kartu hafalan ditambahkan', { n: kartu.length }));
        }
      );
    }
  };
  sh.addEventListener('click', tanganiKlik);
}
