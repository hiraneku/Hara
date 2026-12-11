/* B16: Integrasi Musik ↔ Catatan ("Catat Momen Ini").
   Menyisipkan cap waktu lagu aktif ke catatan yang sedang terbuka (atau membuat
   catatan baru "Momen Musik" bila belum ada catatan aktif) & menyalin ke clipboard. */

import { esc } from '../core/dom.js?v=20261211161658';
import { go } from '../core/router.js?v=20261211161658';
import { toast } from '../core/toast.js?v=20261211161658';
import { t as tr } from '../core/i18n.js?v=20261211161658';
import { buatTeksMomenLagu } from './logika.js?v=20261211161658';

export async function catatMomenLagu(lagu, posisiDetik = 0) {
  if (!lagu) return null;
  const teks = buatTeksMomenLagu(lagu, posisiDetik);
  const [{ state, save }, { makeNote, makeBlock, touch }] = await Promise.all([
    import('../core/store.js?v=20261211161658'),
    import('../notes/note-model.js?v=20261211161658'),
  ]);

  let catatan = state.notes.find(n => n.id === state.openId && !n.deletedAt);
  const baru = !catatan;
  const blokBaru = makeBlock({ type: 'paragraph', content: esc(teks) });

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

  return { noteId: catatan.id, teks, baru };
}
