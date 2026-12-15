/**
 * Fase F — Catatan Suara Pintar (Voice-to-Structured-Note).
 * Mengubah transkrip dikte suara 100% offline menjadi catatan terstruktur
 * lengkap dengan judul otomatis, blok tugas (todo), poin ringkas, & tag pintar.
 */
import { state, save } from '../core/store.js?v=20261215114400';
import { esc } from '../core/dom.js?v=20261215114400';
import { t as tr } from '../core/i18n.js?v=20261215114400';
import { toast } from '../core/toast.js?v=20261215114400';
import { openNote } from './model.js?v=20261215114400';
import { mulaiDikteSuara, hentikanDikteSuara, dukunganDikteSuara } from '../asisten/suara.js?v=20261215114400';

const POLA_AKSI = /\b(harus|jangan lupa|perlu|kerjakan|selesaikan|beli|kirim|hubungi|deadline|besok|ingat|bayar|cek|todo|need to|remember to|must|buy|send|call|finish|review)\b/i;

const ATURAN_TAG = [
  { tag: 'kerja', pola: /\b(rapat|klien|proyek|presentasi|laporan|deadline|tim|kantor|meeting|project|report)\b/i },
  { tag: 'belanja', pola: /\b(beli|belanja|pasar|supermarket|stok|groceries|buy|shop)\b/i },
  { tag: 'belajar', pola: /\b(belajar|buku|baca|kursus|materi|ujian|kuliah|study|read|course)\b/i },
  { tag: 'ide', pola: /\b(ide|gagasan|konsep|fitur|desain|sketsa|idea|concept|design)\b/i },
  { tag: 'kesehatan', pola: /\b(olahraga|lari|dokter|obat|minum air|tidur|gym|workout|health)\b/i },
];

function kapitalAwal(s) {
  const t = String(s || '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

/**
 * Ubah teks transkrip suara mentah menjadi struktur catatan siap pakai.
 */
export function strukturkanTranskripSuara(transkrip) {
  const bersih = String(transkrip || '').replace(/\s+/g, ' ').trim();
  if (!bersih) {
    return { judul: tr('Catatan Suara'), tugas: [], poin: [], tags: ['suara'], blocks: [] };
  }

  /* Pecah menjadi kalimat / klausa berdasar tanda baca atau kata sambung koma panjang */
  const mentah = bersih
    .split(/(?:[.!?;\n]+|\s+lalu\s+|\s+kemudian\s+|\s+dan juga\s+)/i)
    .map(s => s.trim())
    .filter(s => s.length >= 2);

  const tugas = [];
  const poin = [];

  for (const kalimat of mentah) {
    const rapi = kapitalAwal(kalimat.replace(/^(oh ya|eh|anu|jadi|nah|um|uh)\s+/i, ''));
    if (!rapi) continue;
    if (POLA_AKSI.test(rapi)) {
      const bersihTugas = kapitalAwal(
        rapi.replace(/^(jangan lupa|ingat untuk|ingat|harus|perlu|remember to|need to|must)\s+/i, '')
      );
      tugas.push(bersihTugas || rapi);
    } else {
      poin.push(rapi);
    }
  }

  /* Judul otomatis dari poin atau tugas pertama */
  const sumberJudul = poin[0] || tugas[0] || bersih;
  const judul = sumberJudul.length > 56
    ? sumberJudul.slice(0, 56).replace(/\s+\S*$/, '').trim() + '…'
    : sumberJudul;

  const tags = ['suara'];
  for (const aturan of ATURAN_TAG) {
    if (aturan.pola.test(bersih) && !tags.includes(aturan.tag)) {
      tags.push(aturan.tag);
    }
  }

  const blocks = [];
  if (poin.length) {
    blocks.push({ t: 'h2', s: tr('Ringkasan Poin') });
    for (const p of poin) blocks.push({ t: 'ul', s: p });
  }
  if (tugas.length) {
    blocks.push({ t: 'h2', s: tr('Tindak Lanjut') });
    for (const tg of tugas) blocks.push({ t: 'todo', s: tg, c: false });
  }
  if (!blocks.length) {
    blocks.push({ t: 'p', s: bersih });
  }

  return { judul, tugas, poin, tags, blocks };
}

/** Simpan hasil strukturisasi suara sebagai catatan baru di state.notes. */
export function simpanSuaraJadiCatatan(transkrip, judulKustom = '') {
  const hasil = strukturkanTranskripSuara(transkrip);
  const now = Date.now();
  const catatan = {
    id: `n-vo-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: String(judulKustom || '').trim() || hasil.judul,
    tags: hasil.tags,
    blocks: hasil.blocks,
    createdAt: now,
    updatedAt: now,
  };
  state.notes = [catatan, ...(state.notes || [])];
  try { save(); } catch {}
  return { catatan, hasil };
}

let modalSuara = null;
export function tutupModalCatatanSuaraPintar() {
  try { hentikanDikteSuara(); } catch {}
  if (modalSuara) { modalSuara.remove(); modalSuara = null; }
}

export function bukaModalCatatanSuaraPintar() {
  tutupModalCatatanSuaraPintar();
  const root = document.createElement('div');
  root.className = 'hv-ov';
  root.id = 'hv-suara-modal';
  const bisaDikte = dukunganDikteSuara();

  root.innerHTML = `
    <div class="hv-box" role="dialog" aria-modal="true" aria-label="${esc(tr('Catatan Suara Pintar'))}">
      <div class="hv-hd">
        <div>
          <h3>🎙️ ${esc(tr('Catatan Suara Pintar'))}</h3>
          <p class="hv-sub">${esc(tr('Bicara santai — Hara otomatis memisahkan judul, poin, daftar tugas, & tag'))}</p>
        </div>
        <button type="button" class="hv-x" data-sp-tutup aria-label="${esc(tr('Tutup'))}">✕</button>
      </div>

      <div class="hv-sec">
        <div class="hv-acts">
          <button type="button" class="btn btn-pri" data-sp-rekam${bisaDikte ? '' : ' disabled'}>
            🎙️ ${esc(tr('Mulai Rekam'))}
          </button>
          <span class="hv-sub" id="sp-status">${bisaDikte ? esc(tr('Siap mendengarkan')) : esc(tr('Dikte suara tidak tersedia — kamu tetap bisa menempel transkrip'))}</span>
        </div>
        <textarea id="sp-teks" class="hv-inp" rows="4"
          placeholder="${esc(tr('Contoh: Rapat produk berjalan lancar. Jangan lupa kirim revisi desain besok. Perlu beli kopi untuk kantor.'))}"></textarea>
      </div>

      <div class="hv-sec">
        <div class="hv-lbl">${esc(tr('Pratinjau Struktur Otomatis'))}</div>
        <div class="hv-st-list" id="sp-preview">
          <p class="hv-sub">${esc(tr('Mulai bicara atau ketik transkrip untuk melihat pratinjau struktur.'))}</p>
        </div>
      </div>

      <div class="hv-acts">
        <button type="button" class="btn btn-pri" data-sp-simpan>${esc(tr('Simpan Jadi Catatan'))}</button>
        <button type="button" class="btn btn-sec" data-sp-tutup>${esc(tr('Batal'))}</button>
      </div>
    </div>`;

  document.body.appendChild(root);
  modalSuara = root;

  const ta = root.querySelector('#sp-teks');
  const prev = root.querySelector('#sp-preview');
  const stEl = root.querySelector('#sp-status');
  const btnRekam = root.querySelector('[data-sp-rekam]');
  let sedangRekam = false;

  function renderPreview() {
    const t = String(ta?.value || '').trim();
    if (!t) {
      prev.innerHTML = `<p class="hv-sub">${esc(tr('Mulai bicara atau ketik transkrip untuk melihat pratinjau struktur.'))}</p>`;
      return;
    }
    const h = strukturkanTranskripSuara(t);
    prev.innerHTML = `
      <div class="hv-st-row"><strong>${esc(tr('Judul'))}</strong><span class="hv-st-nama">${esc(h.judul)}</span></div>
      <div class="hv-st-row"><strong>${esc(tr('Tugas'))}</strong><span class="hv-st-nama">${h.tugas.length ? h.tugas.map(esc).join(' · ') : '—'}</span></div>
      <div class="hv-st-row"><strong>${esc(tr('Tag'))}</strong><span class="hv-st-nama">${h.tags.map(x => '#' + esc(x)).join(' ')}</span></div>`;
  }

  ta?.addEventListener('input', renderPreview);

  root.addEventListener('click', e => {
    if (e.target === root || e.target.closest('[data-sp-tutup]')) return tutupModalCatatanSuaraPintar();
    if (e.target.closest('[data-sp-rekam]')) {
      if (sedangRekam) {
        hentikanDikteSuara();
        sedangRekam = false;
        if (btnRekam) btnRekam.textContent = `🎙️ ${tr('Mulai Rekam')}`;
        if (stEl) stEl.textContent = tr('Rekaman dihentikan');
      } else {
        sedangRekam = true;
        if (btnRekam) btnRekam.textContent = `⏹ ${tr('Hentikan')}`;
        if (stEl) stEl.textContent = tr('Mendengarkan…');
        mulaiDikteSuara({
          onSementara(teks) {
            if (stEl) stEl.textContent = teks || tr('Mendengarkan…');
          },
          onHasil(teks) {
            if (ta && teks) {
              ta.value = (ta.value ? ta.value.trim() + '. ' : '') + teks;
              renderPreview();
            }
          },
          onSelesai() {
            sedangRekam = false;
            if (btnRekam) btnRekam.textContent = `🎙️ ${tr('Mulai Rekam')}`;
            if (stEl) stEl.textContent = tr('Siap mendengarkan');
          },
        });
      }
      return;
    }
    if (e.target.closest('[data-sp-simpan]')) {
      const t = String(ta?.value || '').trim();
      if (!t) return toast(tr('Isi atau rekam suara terlebih dahulu'));
      const { catatan } = simpanSuaraJadiCatatan(t);
      tutupModalCatatanSuaraPintar();
      toast(tr('Catatan suara terstruktur disimpan'));
      try { openNote(catatan.id); } catch {}
    }
  });
}
