import { t } from '../core/i18n.js?v=20261216024527';
import { privatWidget } from './privat.js?v=20261216024527';

// Jangan panggil sumber yang disamarkan, termasuk saat berpindah mode.
export function dasbor(el,{agenda,cuaca,tanggal,musik,timer,svg,rahasia}) {
  const priv = privatWidget();
  const jadwal = !rahasia && !['agenda','info-agenda','info-catatan'].some(k=>priv.has(k));
  const tugas = jadwal && !priv.has('fokus') && !priv.has('bento');
  const suara = !rahasia && !priv.has('musik');
  const fokus = !priv.has('bento');
  const kartu = (id,ikon,nama,aksi='')=>`<article class="sd-${id}">
    <div><svg class="ico" aria-hidden="true"><use href="#i-${ikon}"/></svg><span>${t(nama)}</span></div>
    <strong></strong><small></small>${id==='tugas'?`<progress aria-label="${t(nama)}" max="1" value="0"></progress>`:''}
    ${aksi?`<button type="button" data-sb="${aksi}"></button>`:''}</article>`;
  el.innerHTML = `<header><div><time></time><span></span></div><div><b></b><small></small></div></header>
    ${jadwal?kartu('agenda','cal','Agenda'):''}${tugas?kartu('tugas','check2','Tugas hari ini'):''}
    ${fokus?kartu('fokus','target','Fokus','fok-play'):''}${suara?kartu('musik','music','Musik','mus-play'):''}`;
  const cari = s=>el.querySelector(s);
  function teks(sel,nilai) {
    const x = cari(sel);
    if (x.textContent!==nilai) x.textContent = nilai;
  }
  function kontrol(id,aktif) {
    const btn = cari(`.sd-${id} button`);
    if (btn.dataset.aktif===String(aktif)) return;
    btn.dataset.aktif = String(aktif);
    btn.setAttribute('aria-label',`${t(aktif?'Jeda':'Putar')} · ${t(id==='musik'?'Musik':'Fokus')}`);
    btn.innerHTML = svg(aktif?'pause':'play');
  }
  let sampai = 0;
  function ringkas() {
    const now = new Date();
    const c = rahasia ? {namaKota:'',label:''} : cuaca();
    teks('header span',tanggal(now));
    teks('header b',c.detail?c.suhu:c.namaKota);
    teks('header small',c.detail?`${c.label} · ${c.namaKota}`:c.label);
    sampai = +now+60000-now.getSeconds()*1000-now.getMilliseconds();
    if (!jadwal) return;
    const a = agenda('hari',now,0);
    sampai = Math.min(sampai,a.batas);
    teks('.sd-agenda span',t(a.berlangsung?'Sekarang':'Berikutnya'));
    cari('.sd-agenda').classList.toggle('sd-kosong',!a.berikut);
    teks('.sd-agenda strong',a.berikut?.judul || t('Tidak ada jadwal berikutnya.'));
    teks('.sd-agenda small',a.berikut?.waktu || '');
    if (tugas) {
      cari('.sd-tugas').classList.toggle('sd-kosong',!a.total);
      teks('.sd-tugas strong',a.total?`${a.selesai} / ${a.total}`:t('Tidak ada tugas hari ini.'));
      const bar = cari('progress');
      bar.hidden = !a.total;
      bar.value = a.total?a.selesai/a.total:0;
    }
  }
  function tick() {
    if (Date.now()>=sampai || sampai-Date.now()>60000) ringkas();
    if (fokus) {
      const f = timer();
      teks('.sd-fokus span',t(f.mode==='fokus'?'Fokus':'Istirahat'));
      teks('.sd-fokus strong',f.teks);
      kontrol('fokus',f.berjalan);
    }
    if (suara) {
      const m = musik();
      teks('.sd-musik strong',m?.nama || t('Belum ada lagu'));
      teks('.sd-musik small',m?.artis || '');
      cari('.sd-musik button').hidden = !m;
      if (m) kontrol('musik',m.putar);
    }
  }
  document.addEventListener('hara-kunci-catatan',ringkas);
  tick.lepas = ()=>document.removeEventListener('hara-kunci-catatan',ringkas);
  return tick;
}
