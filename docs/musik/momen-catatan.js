/* B16 & C9: Integrasi 2-Arah Musik ↔ Catatan ("Catat Momen Ini" & Lompat dari Catatan ke Musik).
   - Musik → Catatan: menyisipkan tautan aman <a href="#musik-momen" data-musik-id data-musik-detik>
     ke catatan aktif (atau membuat catatan "Momen Musik" baru) & menyalin ke clipboard.
   - Catatan → Musik: mengetuk tautan momen di dalam Catatan langsung membuka Musik,
     memutar lagu tersebut, dan melompat ke detik yang tersimpan. */

import { esc } from '../core/dom.js?v=20261212095459';
import { go } from '../core/router.js?v=20261212095459';
import { toast } from '../core/toast.js?v=20261212095459';
import { t as tr } from '../core/i18n.js?v=20261212095459';
import { buatTeksMomenLagu } from './logika.js?v=20261212095459';
import * as S from './simpan.js?v=20261212095459';
import * as A from './aksi.js?v=20261212095459';
import * as M from './mesin.js?v=20261212095459';

let tautanTerpasang = false;

export function buatHtmlMomenLagu(lagu, posisiDetik = 0) {
  const detik = Math.max(0, Math.round((Number(posisiDetik) || 0) * 10) / 10);
  const teks = buatTeksMomenLagu(lagu, detik);
  const id = String(lagu?.id || '');
  if (!id) return esc(teks);
  return `<a href="#musik-momen" class="mus-momen-tautan" data-musik-id="${esc(id)}" data-musik-detik="${detik}" contenteditable="false" title="${esc(tr('Buka momen ini di Musik'))}">${esc(teks)}</a>`;
}

export async function catatMomenLagu(lagu, posisiDetik = 0) {
  if (!lagu) return null;
  const detik = Math.max(0, Math.round((Number(posisiDetik) || 0) * 10) / 10);
  const teks = buatTeksMomenLagu(lagu, detik);
  const html = buatHtmlMomenLagu(lagu, detik);
  const [{ state, save }, { makeNote, makeBlock, touch }] = await Promise.all([
    import('../core/store.js?v=20261212095459'),
    import('../notes/note-model.js?v=20261212095459'),
  ]);

  let catatan = state.notes.find(n => n.id === state.openId && !n.deletedAt);
  const baru = !catatan;
  const blokBaru = makeBlock({ type: 'paragraph', content: html });

  if (catatan) {
    if (!Array.isArray(catatan.blocks)) catatan.blocks = [];
    catatan.blocks.push(blokBaru);
    touch(catatan);
  } else {
    catatan = makeNote({ title: tr('Momen Musik'), blocks: [blokBaru] });
    state.seq++;
    state.notes.unshift(catatan);
    state.openId = catatan.id;
  }
  save();

  try {
    if (navigator?.clipboard?.writeText) await navigator.clipboard.writeText(teks);
  } catch {}

  toast(tr(baru ? 'Momen lagu dicatat di catatan baru' : 'Momen lagu ditambahkan ke catatan'), {
    label: tr('Buka catatan'),
    cb: () => go('editor'),
  }, 5000);

  return { noteId: catatan.id, teks, html, baru };
}

/* C9: Buka Musik dari tautan momen di dalam Catatan dan lompat ke detik target. */
export async function bukaMomenMusik(id, detik = 0) {
  const lagu = id ? S.laguById(id) : null;
  if (!lagu) {
    toast(tr('Lagu tidak ditemukan di pustaka'));
    return false;
  }
  const target = Math.max(0, Number(detik) || 0);
  S.tandaiTerakhir(id);
  S.simpanAtur(id, { ...S.aturLagu(id), posisi: target });
  go('musik');
  const k = M.keadaan();
  if (k.id === id && k.durasi > 0) {
    M.seek(target);
    if (k.status !== 'putar') M.putar();
    return true;
  }
  A.antrikan(id, () => M.seek(target));
  await A.mainkanLagu(id, { putar: true });
  if (M.keadaan().id === id && M.keadaan().durasi > 0) M.seek(target);
  return true;
}

export function pasangTautanMomenMusik() {
  if (tautanTerpasang) return;
  tautanTerpasang = true;
  document.addEventListener('click', e => {
    const a = e.target.closest?.('.mus-momen-tautan[data-musik-id]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    bukaMomenMusik(a.dataset.musikId, Number(a.dataset.musikDetik) || 0);
  });
}
