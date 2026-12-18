import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { go, cur } from '../core/router.js?v=20261216024527';
import { daftarInbox } from '../notes/inbox-cerdas.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { bukaTujuanMedia } from './tautan-media.js?v=20261216024527';
import { privatAktif, privatWidget, tutupSlot } from './privat.js?v=20261216024527';
import { posisiAudio } from '../rekaman/posisi.js?v=20261216024527';

const sumber = {
  zine:async()=> (await import('../zine/simpan.js?v=20261216024527')).daftarProyekZineAsync(),
  dokumen:async()=> (await import('../dokumen/simpan.js?v=20261216024527')).daftarDokumen(),
  rekaman:async()=> (await import('../rekaman/simpan.js?v=20261216024527')).daftarRekaman(),
  inbox:async()=>daftarInbox(),
};
const nama = {zine:'Studio Zine & Komik',dokumen:'Dokumen',rekaman:'Rekaman',inbox:'Draf Inbox'};
export function terbaru(list) {
  let hasil;
  for (const x of list) {
    if (!x?.id || x.sensitif || x.deletedAt || x.archived) continue;
    if (!hasil || (x.diubah||x.updatedAt||0)>(hasil.diubah||hasil.updatedAt||0)) hasil = x;
  }
  return hasil;
}
export function kartuSambung() {
  return `<section class="bh-kartu bh-sambung"><strong>${t('Lanjutkan karya')}</strong><div></div></section>`;
}
let versi = 0;
export async function muatSambung() {
  const el = document.querySelector('.bh-sambung>div');
  if (!el) return;
  const v = ++versi;
  const aktif = ()=>v===versi && el.isConnected && !el.closest('[hidden]') && !privatAktif() && !tutupSlot('sambung',privatWidget());
  el.replaceChildren();
  el.onclick = null;
  if (!aktif()) return;
  const hasil = await Promise.allSettled(Object.entries(sumber).map(async ([jenis,baca])=>{
    const x = terbaru(await baca());
    if (!x) return;
    const progres = jenis==='rekaman' && x.durasi ? Math.min(100,Math.floor(posisiAudio(x.id)*100/x.durasi)):0;
    return {jenis,id:x.id,judul:x.judul||x.title||t('Tanpa judul'),waktu:x.diubah||x.updatedAt||0,progres};
  }));
  if (!aktif()) return;
  const items = hasil.map(r=>r.value).filter(Boolean).sort((a,b)=>b.waktu-a.waktu);
  el.innerHTML = items.map((x,i)=>`<button type="button" data-karya="${i}"><span><small>${t(nama[x.jenis])}${x.progres?' · '+x.progres+'%':''}</small>${esc(x.judul)}</span><b aria-hidden="true">↗</b></button>`).join('') || `<p>${t('Belum ada karya tersimpan.')}</p>`;
  el.onclick = async e=>{
    const x = items[e.target.closest('[data-karya]')?.dataset.karya];
    if (!x || !aktif()) return;
    const berlaku = ()=>aktif() && cur==='home';
    if (x.jenis==='inbox') {
      if (!daftarInbox().some(n=>n.id===x.id)) return muatSambung();
      openNote(x.id); go('note'); return;
    }
    if (x.jenis==='dokumen') {
      const layar = await import('../dokumen/layar.js?v=20261216024527');
      if (!(await sumber.dokumen()).some(d=>d.id===x.id && !d.sensitif)) return muatSambung();
      if (berlaku()) { layar.bukaDokumenLangsung({tab:'dokumen',id:x.id}); go('dokumen'); }
      return;
    }
    await bukaTujuanMedia({id:'u-'+x.jenis,jalan:()=>go(x.jenis)},berlaku,x.id);
  };
}
