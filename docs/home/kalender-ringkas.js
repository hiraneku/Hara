import { samar } from './privat.js?v=20261216024527';
/* Ringkasan kalender Beranda. Preferensi tersimpan lokal; isi hanya membaca
   catatan yang terlihat, acara, dan blok yang telah tersimpan di perangkat. */
import { state, onAfterSave } from '../core/store.js?v=20261216024527';
import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { cur } from '../core/router.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { aksiAgenda } from './aksi-agenda.js?v=20261216024527';
import { tenggatBlok, pindahTanggalTugas } from '../notes/pengingat.js?v=20261216024527';
import { kejadianAcaraPadaTanggal, timestampDariDinding, labelWaktuAcara } from '../notes/kalender-acara-murni.js?v=20261216024527';
import { tampilkanKalenderTanggal } from '../notes/views/tugas.js?v=20261216024527';

const KEY='hara.home.kalender-ringkas.v1';
const MODES=['hari','terlambat','3hari','7hari'];
const ambilMode=()=>{try{const v=localStorage.getItem(KEY);return MODES.includes(v)?v:'hari';}catch{return 'hari';}};
const isoLokal=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const tambahHari=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);x.setHours(0,0,0,0);return x;};
const hariMulai=d=>{const x=new Date(d);x.setHours(0,0,0,0);return x;};
const locale=()=>({id:'id-ID',en:'en-US',ja:'ja-JP'})[bahasaSekarang()]||'id-ID';
const catatanAktif=()=> (state.notes||[]).filter(n=>n&&!n.archived&&!n.deletedAt&&!n.trashed&&!n.trashedAt&&!n.locked&&!punyaKunci(n));
const jamZona=(ms,zona)=>new Intl.DateTimeFormat(locale(),{timeZone:zona||'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms));
const tanggalLabel=iso=>new Date(`${iso}T12:00:00`).toLocaleDateString(locale(),{weekday:'short',day:'numeric',month:'short'});
const teksTodo=x=>x.sisa||x.blok?.content?.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()||tr('Tanpa isi');

// Hitung dari seluruh sumber, bukan dari delapan baris yang terlihat.
export function rangkumAgenda(mode=ambilMode(), sekarang=new Date(), limit=8) {
  const awal = hariMulai(sekarang), besok = tambahHari(awal,1);
  const jumlah = mode === '3hari' ? 3 : mode === '7hari' ? 7 : 1;
  const akhir = tambahHari(awal,jumlah);
  const notes = new Map(catatanAktif().map(n => [n.id,n]));
  const rows = [];
  let total = 0, selesai = 0, terlambat = 0;
  let batas = besok.getTime();
  for (const n of notes.values()) for (const blok of n.blocks || []) {
    if (blok?.type !== 'todo') continue;
    let x = tenggatBlok(blok);
    const due = blok.meta?.due;
    if (/^\d{4}-\d{2}-\d{2}$/.test(due)) {
      x = {...x,waktu:new Date(`${due}T00:00:00`).getTime()};
    }
    if (!x) continue;
    const tanggal = new Date(x.waktu);
    if (x.jam) {
      const [jam,menit] = x.jam.split(':').map(Number);
      tanggal.setHours(jam,menit,0,0);
    }
    const at = tanggal.getTime();
    if (at >= awal && at < besok) {
      total++;
      if (blok.meta?.checked) selesai++;
    }
    if (blok.meta?.checked) continue;
    const lewat = at < awal || (!!x.jam && at < sekarang);
    if (lewat) terlambat++;
    else if (x.jam) batas = Math.min(batas,at + 1);
    if (mode === 'terlambat' ? lewat : at >= awal && at < akhir) {
      rows.push({jenis:'tugas',bid:blok.id,bisaPindah:!x.berulang && !blok.meta?.ulangKe && !blok.meta?.ulang && (!!due || !!pindahTanggalTugas(blok.content,isoLokal(tanggal))),at,iso:isoLokal(tanggal),waktu:x.jam || '',judul:teksTodo({...x,blok}),noteId:n.id,lewat});
    }
  }
  for (let i=0; mode !== 'terlambat' && i<jumlah; i++) {
    const hari = tambahHari(awal,i), iso = isoLokal(hari);
    for (const acara of state.acaraKalender || []) {
      if (acara.catatanId && !notes.has(acara.catatanId)) continue;
      for (const x of kejadianAcaraPadaTanggal(acara,iso)) {
        if (x.catatanId && !notes.has(x.catatanId)) continue;
        rows.push({jenis:'acara',at:x.sepanjangHari ? hari.getTime() : x.mulai,
          akhir:x.selesai,seharian:x.sepanjangHari,iso,waktu:labelWaktuAcara(x,bahasaSekarang()),judul:x.judul,noteId:x.catatanId || ''});
      }
    }
    for (const blok of state.blokKalender || []) {
      const linked = notes.get(blok.noteId);
      if (blok.noteId && !linked) continue;
      if (blok.tipe === 'tugas') {
        const b = linked?.blocks?.find(x => x.id === blok.blockId && x.type === 'todo');
        if (!b || b.meta?.checked) continue;
      }
      const zona = blok.zonaWaktu || 'UTC';
      const mulai = timestampDariDinding(iso,'00:00',zona);
      const batas = timestampDariDinding(isoLokal(tambahHari(hari,1)),'00:00',zona);
      if (mulai === null || batas === null || blok.mulai >= batas || blok.selesai <= mulai) continue;
      const at = Math.max(blok.mulai,mulai);
      rows.push({jenis:blok.tipe === 'tugas' ? 'blok-tugas' : 'fokus',at,akhir:blok.selesai,
        iso,waktu:jamZona(at,zona),judul:blok.judul,noteId:linked?.id || ''});
    }
  }
  rows.sort((a,b) => a.at-b.at || a.judul.localeCompare(b.judul,locale()));
  const isoHari = isoLokal(awal);
  const hariIni = rows.filter(x => x.iso === isoHari && !x.seharian && x.waktu);
  const aktif = hariIni.find(x => x.at <= sekarang && x.akhir > sekarang);
  const berikut = aktif || hariIni.find(x => x.at >= sekarang);
  // Jangan memindai seluruh koleksi pada setiap detak jam.
  for (const x of hariIni) {
    if (x.at >= sekarang) batas = Math.min(batas,x.at + 1);
    if (x.akhir > sekarang) batas = Math.min(batas,x.akhir);
  }
  return {total,selesai,terlambat,berikut,berlangsung:!!aktif,jumlah:rows.length,notes,batas,
    rows:rows.slice(0,limit).map(x => ({...x,tanggal:tanggalLabel(x.iso)}))};
}

export function dataRingkasanKalender(mode, sekarang) {
  return rangkumAgenda(mode,sekarang).rows;
}

function sorotan(info) {
  const {total,selesai,terlambat,berikut,berlangsung} = info;
  if (!total && !berikut && !terlambat) return '';
  return `<div class="bh-hari">
    ${berikut ? `<button type="button" class="bh-hari-next" data-home-kal-date="${esc(berikut.iso)}">
      <span>${tr(berlangsung ? 'Sedang berlangsung' : 'Berikutnya hari ini')} · ${esc(berikut.waktu)}</span>
      <strong>${esc(berikut.judul)}</strong></button>` : ''}
    ${total ? `<div class="bh-hari-progres"><span>${tr('Tugas hari ini')}</span><b>${selesai}/${total}</b>
      <progress value="${selesai}" max="${total}" aria-label="${tr('Tugas hari ini')}"></progress></div>` : ''}
    ${terlambat ? `<button type="button" data-kal-lewat>${tr('Terlambat: {n}',{n:terlambat})} ›</button>` : ''}
  </div>`;
}

const namaMode=mode=>mode==='terlambat'?tr('Tugas terlambat'):mode==='3hari'?tr('3 hari ke depan'):mode==='7hari'?tr('7 hari ke depan'):tr('Agenda hari ini');
const labelJenis=x=>x.jenis==='acara'?tr('Acara'):x.jenis==='fokus'?tr('Fokus'):x.jenis==='blok-tugas'?tr('Blok tugas'):tr('Tugas / tenggat');
function kontrolTugas(x) {
  if (!x.bid) return '';
  return `<div class="bh-kal-aksi" data-kal-id="${esc(x.noteId)}" data-kal-bid="${esc(x.bid)}">
    <button type="button" data-kal-selesai aria-label="${tr('Selesai')}: ${esc(x.judul)}">✓ ${tr('Selesai')}</button>
    ${x.bisaPindah ? `<details><summary>${tr('Jadwal ulang')}</summary>
      <form><input type="date" required value="${x.iso}" aria-label="${tr('Jadwal ulang')}: ${esc(x.judul)}">
      <button type="submit">${tr('Simpan')}</button></form></details>` : ''}
  </div>`;
}

export function kalenderRingkasHtml(mode=ambilMode(),sekarang=new Date(),limit=8){
  if (samar('agenda','catatan')) return `<section class="bh-kartu bh-kalender"><header class="bh-kalender-head"><b>${tr('Agenda privat')}</b><button type="button" class="bh-kal-buka-btn" data-bh="kalender">${tr('Kalender')}</button></header></section>`;
  const info=rangkumAgenda(mode,sekarang,limit),{rows,notes}=info;
  return `<section data-kal-limit="${limit}" data-kal-batas="${info.batas}" class="bh-kartu bh-kalender${rows.length?'':' bh-kalender-sepi'}" aria-label="${tr('Ringkasan kalender Beranda')}">
    <header class="bh-kalender-head">
      <div class="bh-kal-judul"><b>${tr('Agenda')}</b>${rows.length?`<span class="bh-kal-jml">${info.jumlah}</span>`:''}</div>
      <select class="bh-kal-sel" data-home-kal-mode aria-label="${tr('Pilih ringkasan kalender')}">${MODES.map(v=>`<option value="${v}" ${mode===v?'selected':''}>${namaMode(v)}</option>`).join('')}</select>
    </header>
    ${mode === 'hari' ? sorotan(info) : ''}
    <div class="bh-kalender-list" aria-live="polite">${rows.length?rows.map(x=>{
      const note=notes.get(x.noteId),stamp=x.waktu?`${x.tanggal} · ${x.waktu}`:x.tanggal;
      return `<article class="bh-kalender-item"><button type="button" class="bh-kalender-buka" ${x.lewat ? 'data-lewat' : ''} data-home-kal-date="${esc(x.iso)}" aria-label="${tr('Buka di kalender')}: ${esc(stamp)} · ${esc(x.judul)}"><span>${esc(stamp)} · ${esc(labelJenis(x))}</span><b>${esc(x.judul)}</b></button>${note?`<button type="button" class="bh-kalender-note" data-home-kal-note="${esc(note.id)}">${tr('Buka catatan terkait')}: ${esc(note.title||tr('Tanpa judul'))}</button>`:''}${kontrolTugas(x)}</article>`;
    }).join(''):`<div class="bh-kalender-kosong-row"><p class="bh-kalender-kosong">${mode==='terlambat'?tr('Tidak ada tugas terlambat.'):tr('Tidak ada agenda pada rentang ini.')}</p><button type="button" class="bh-kal-buka-btn" data-bh="kalender">${tr('Kalender')}</button></div>`}</div>
    ${info.jumlah > rows.length ? `<button type="button" class="bh-kal-total" data-kal-lanjut>${tr('Terlihat {n} dari {total}',{n:rows.length,total:info.jumlah})} · ${tr('Tampilkan lebih banyak')} ›</button>` : ''}
  </section>`;
}

let terpasang = false;

export function segarkanKalender(mode, detak = false, lanjut = false) {
  const kartu = document.querySelector('#bh-root .bh-kalender');
  if (!kartu) return;
  const pilih = kartu.querySelector('[data-home-kal-mode]');
  if (detak && Date.now() < Number(kartu.dataset.kalBatas)) return;
  const limit = mode ? 8 : Number(kartu.dataset.kalLimit) || 8;
  const html = kalenderRingkasHtml(mode || pilih?.value || ambilMode(),new Date(),limit + (lanjut ? 8 : 0));
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const baru = tpl.content.firstElementChild;
  if (baru.innerHTML === kartu.innerHTML) {
    kartu.dataset.kalBatas = baru.dataset.kalBatas;
    return;
  }
  const fokus = kartu.contains(document.activeElement);
  // Pertahankan draf hanya bila tugas dan tanggal sumber belum berubah.
  let pulihkan;
  if (!mode) {
    const daftar = [...baru.querySelectorAll('.bh-kal-aksi')];
    for (const panel of kartu.querySelectorAll('.bh-kal-aksi details[open]')) {
      const {kalId,kalBid} = panel.parentElement.dataset;
      const tujuan = daftar.find(x => x.dataset.kalId === kalId && x.dataset.kalBid === kalBid);
      const input = panel.querySelector('input');
      const baruInput = tujuan?.querySelector('input');
      if (!baruInput || baruInput.defaultValue !== input.defaultValue) continue;
      tujuan.querySelector('details').open = true;
      baruInput.value = input.value;
      if (panel.contains(document.activeElement)) pulihkan = baruInput;
    }
  }
  kartu.replaceWith(baru);
  if (lanjut) baru.querySelectorAll('.bh-kalender-buka')[limit]?.focus();
  else if (pulihkan) pulihkan.focus({preventScroll:true});
  else if (fokus || mode) baru.querySelector('select')?.focus({preventScroll:true});
}

export function bindKalenderRingkas(perbarui){
  if (terpasang) return;
  terpasang = true;
  function jalankan(el,tanggal) {
    const baris = el.closest('.bh-kal-aksi');
    if (!baris?.isConnected || cur !== 'home') return;
    const {kalId,kalBid} = baris.dataset;
    if (!aksiAgenda(kalId,kalBid,tanggal,perbarui)) segarkanKalender();
  }
  document.addEventListener('submit',e => {
    if (!e.target.matches('.bh-kal-aksi form')) return;
    e.preventDefault();
    jalankan(e.target,e.target.querySelector('input').value);
  });
  const segar = () => { if (cur === 'home') segarkanKalender(); };
  onAfterSave(segar);
  document.addEventListener('hara-kunci-catatan',segar);
  function pilihMode(mode) {
    if (!MODES.includes(mode)) return;
    try { localStorage.setItem(KEY,mode); }
    catch { toast(tr('Pengaturan gagal disimpan')); }
    segarkanKalender(mode);
  }
  document.addEventListener('change',e => {
    if (e.target.matches?.('[data-home-kal-mode]')) pilihMode(e.target.value);
  });
  document.addEventListener('click',e => {
    if (e.target.closest?.('[data-kal-selesai]')) return jalankan(e.target,null);
    if (e.target.closest?.('[data-kal-lanjut]')) return segarkanKalender(undefined,false,true);
    if (e.target.closest?.('[data-kal-lewat]')) return pilihMode('terlambat');
    const note = e.target.closest?.('[data-home-kal-note]');
    if (note) {
      if (catatanAktif().some(n => n.id === note.dataset.homeKalNote)) openNote(note.dataset.homeKalNote);
      else segar();
      return;
    }
    const date = e.target.closest?.('[data-home-kal-date]');
    if (date) {
      const [y,m,d] = date.dataset.homeKalDate.split('-').map(Number);
      tampilkanKalenderTanggal(new Date(y,m-1,d,12).getTime());
    }
  });
}
