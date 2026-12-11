/* Daftar tugas terbuka untuk Command Palette (ringan — diekstrak dari
   fitur-lanjutan-ui.js agar startup tidak perlu memuat papan/enkripsi/suara). */

import { state } from '../core/store.js?v=20261211222522';
import { plainText } from './note-model.js?v=20261211222522';
import { terlihat } from './kunci.js?v=20261211222522';
import { openNote } from './model.js?v=20261211222522';
import { t as tr } from '../core/i18n.js?v=20261211222522';

export function sumberTugasTerbuka() {
  const hasil = [];
  for (const n of state.notes) {
    if (n.deletedAt || n.archived || !terlihat(n)) continue;
    for (const b of n.blocks || []) {
      if (b.type === 'todo' && !(b.meta && b.meta.checked)) {
        const t = plainText({ blocks: [b] }).trim();
        if (t) hasil.push({ id: 'tugas-' + b.id, label: t, hint: tr('Tugas'), cari: n.title || '', jalan: () => openNote(n.id) });
      }
    }
  }
  return hasil;
}
