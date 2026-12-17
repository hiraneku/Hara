import { state, save } from '../core/store.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { touch } from '../notes/note-model.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { pindahTanggalTugas, ulangSetelahCentang } from '../notes/pengingat.js?v=20261216024527';
import { selesaikanTugasBerulang } from '../notes/tugas-lanjutan.js?v=20261216024527';

function sumber(id,bid) {
  const n = state.notes.find(x => x.id === id);
  if (!n || n.deletedAt || n.archived || n.trashed || n.trashedAt || n.locked || punyaKunci(n)) return {};
  return {n,b:n.blocks?.find(x => x.id === bid && x.type === 'todo')};
}

export function aksiAgenda(id,bid,tanggal,segar) {
  const {n,b} = sumber(id,bid);
  if (!b || b.meta?.checked) return false;
  const lama = {content:b.content,meta:JSON.parse(JSON.stringify(b.meta || {}))};
  const berulang = ['harian','mingguan','bulanan'].includes(b.meta?.ulang);
  let pesan;
  if (tanggal !== null) {
    const baru = pindahTanggalTugas(b.content,tanggal);
    if (berulang || b.meta?.ulangKe || (!baru && !b.meta?.due)) return false;
    if (b.meta?.due) {
      if (!pindahTanggalTugas('2020-01-01',tanggal)) return false;
      b.meta.due = tanggal;
    }
    if (baru) b.content = baru;
    pesan = tr('Dijadwal ulang');
  } else if (berulang) {
    selesaikanTugasBerulang(n,bid);
    pesan = tr('Berulang · berikutnya');
  } else {
    const berikut = ulangSetelahCentang(b.content || '',Number(b.meta?.ulangKe) || 0);
    b.meta = {...b.meta,checked:!berikut};
    if (berikut) {
      b.meta.ulangKe = berikut;
      delete b.meta.done;
      pesan = tr('Berulang · berikutnya');
    } else {
      b.meta.done = Date.now();
      pesan = tr('Tugas selesai');
    }
  }
  if (!berulang) { touch(n); save(); }
  const sesudah = JSON.stringify([b.content,b.meta]);
  segar?.();
  if (tanggal===null) document.dispatchEvent(new window.Event('bh-tugas-tuntas'));
  toast(pesan,{label:tr('Urungkan'),cb:() => {
    if (sumber(id,bid).b !== b || JSON.stringify([b.content,b.meta]) !== sesudah) return;
    Object.assign(b,lama);
    touch(n);
    save();
    segar?.();
  }},5000);
  return true;
}
