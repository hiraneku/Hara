import { navigasiMeja } from './navigasi-meja.js?v=20261216024527';
import { dasbor } from './dasbor-meja.js?v=20261216024527';
import { fotoMeja } from './beranda-kenangan.js?v=20261216024527';
import { pesanSahabat } from './sapaan-sahabat.js?v=20261216024527';
import { jamTenang, faseHarian } from './fase-harian.js?v=20261216024527';
import { perilaku, tenangLokal } from './perilaku-sahabat.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { pasangSampul, terapkanAtmosfer } from '../musik/sampul-dom.js?v=20261216024527';
import { samar, privatWidget } from './privat.js?v=20261216024527';

export function modeMeja(rahasia=false) {
  const privat = privatWidget();
  const opsi = [['jam','Jam'],['dasbor','Dasbor']];
  if (!privat.has('bento')) opsi.push(['fokus','Fokus']);
  if (!rahasia && !privat.has('musik')) opsi.push(['musik','Musik']);
  if (!privat.has('sahabat')) opsi.push(['maou','Maou']);
  if (!rahasia && !privat.has('kenangan') && !samar('foto')) opsi.push(['galeri','Galeri']);
  return `<select class="sb-mode" aria-label="${t('Mode StandBy')}">${opsi.map(([id,nama])=>`<option value="${id}">${t(nama)}</option>`).join('')}</select>`;
}

export function durasiMeja(s) {
  s = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}
function pemutar(el,{musik,svg,seek}) {
  el.innerHTML = `<div class="sm-art" aria-hidden="true"></div><section><time></time>
    <h2></h2><p></p><div class="sm-audio">
    <input type="range" min="0" step="0.1" aria-label="${t('Posisi lagu')}">
    <div class="sm-durasi"><span></span><span></span></div>
    <div class="sm-aksi">${[['prev','Lagu sebelumnya'],['play','Putar'],['next','Lagu berikutnya']].map(([id,label])=>`<button type="button" data-sb="mus-${id}" aria-label="${t(label)}">${svg(id)}</button>`).join('')}</div></div></section>`;
  const art = el.querySelector('.sm-art');
  const slider = el.querySelector('input');
  let id, geser = false;
  slider.oninput = ()=>{ geser = true; el.querySelector('.sm-durasi span').textContent = durasiMeja(slider.value); };
  slider.onchange = ()=>{ if (id && musik()?.id===id) seek(+slider.value); geser = false; };
  slider.onpointercancel = slider.onblur = ()=>{ geser = false; };
  return ()=>{
    const m = musik();
    el.querySelector('.sm-audio').hidden = !m;
    if (!m) {
      el.querySelector('h2').textContent = t('Belum ada lagu');
      el.querySelector('p').textContent = t('Buka Musik untuk memuat lagu dari perangkat');
      art.textContent = '♫';
      id = null;
      return;
    }
    if (id!==m.id) {
      id = m.id; geser = false;
      el.dataset.ambientId = id;
      el.querySelector('h2').textContent = m.nama;
      el.querySelector('p').textContent = m.artis || t('Musik');
      art.textContent = '♫';
      if (!samar('foto')) { pasangSampul(art,id); terapkanAtmosfer(el,id); }
    }
    const play = el.querySelector('[data-sb=mus-play]');
    if (play.dataset.aktif!==String(m.putar)) {
      play.dataset.aktif = String(m.putar);
      play.innerHTML = svg(m.putar?'pause':'play');
      play.setAttribute('aria-label',t(m.putar?'Jeda':'Putar'));
    }
    for (const b of el.querySelectorAll('[data-sb=mus-prev],[data-sb=mus-next]')) b.disabled = !m.bisaGanti;
    slider.disabled = !m.siap || !m.dur;
    if (!geser) {
      slider.max = m.dur;
      slider.value = m.pos;
      el.querySelector('.sm-durasi span').textContent = durasiMeja(m.pos);
      el.querySelector('.sm-durasi span:last-child').textContent = durasiMeja(m.dur);
    }
  };
}

export function pasangMeja(bg,ctx) {
  const pilih = bg.querySelector('.sb-mode');
  if (!pilih) return ()=>{};
  const wadah = bg.querySelector('.sb-meja');
  const pembuat = {musik:pemutar,fokus,maou,galeri,dasbor};
  const navigasi = navigasiMeja(bg,pilih);
  let detak;
  function segar() {
    if (!detak || !bg.isConnected) return;
    const jam = wadah.querySelector('time');
    const waktu = bg.querySelector('#bh-sb-hm').textContent;
    if (jam && jam.textContent!==waktu) jam.textContent = waktu;
    detak();
  }
  pilih.onchange = ()=>{
    const mode = pilih.value;
    bg.dataset.meja = mode;
    detak?.lepas?.();
    wadah.replaceChildren();
    detak = null;
    if (pembuat[mode]) {
      const el = document.createElement('div');
      el.className = 'sm-'+mode;
      wadah.append(el);
      detak = pembuat[mode](el,ctx);
      segar();
    }
    navigasi.indikator();
  };
  bg.lepasMeja = ()=>{ navigasi.lepas(); detak?.lepas?.(); };
  return segar;
}

function fokus(el,{timer,svg,suara}) {
  el.innerHTML = `<div class="sm-cincin"><div><small></small><strong role="timer"></strong></div></div>
    <section><time></time><div class="sm-aksi">${[15,25,45].map(m=>`<button type="button" data-sb="fok-preset" data-menit="${m}">${m} m</button>`).join('')}</div>
    <div class="sm-aksi"><button type="button" data-sb="fok-reset" aria-label="${t('Ulang timer')}">${svg('reset')}</button>
    <button type="button" data-sb="fok-play"></button><button type="button" data-sb="fok-mode"></button></div>
    <div class="sm-aksi" role="group" aria-label="${t('Suara latar')}">${suara.map(s=>`<button type="button" data-sb="amb-pilih" data-suara="${s.id}">${t(s.label)}</button>`).join('')}</div></section>`;
  return ()=>{
    const f = timer();
    el.querySelector('strong').textContent = f.teks;
    el.querySelector('small').textContent = t(f.mode==='fokus'?'Fokus':'Istirahat');
    el.querySelector('.sm-cincin').style.setProperty('--sisa',`${100*f.sisaMs/f.totalMs}%`);
    const main = el.querySelector('[data-sb=fok-play]');
    if (main.dataset.aktif!==String(f.berjalan)) {
      main.dataset.aktif = String(f.berjalan);
      main.innerHTML = svg(f.berjalan?'pause':'play');
      main.setAttribute('aria-label',t(f.berjalan?'Jeda fokus':'Mulai fokus'));
    }
    el.querySelector('[data-sb=fok-mode]').textContent = t(f.mode==='fokus'?'Istirahat':'Fokus');
    for (const b of el.querySelectorAll('[data-menit],[data-sb=fok-mode],[data-sb=fok-reset]')) {
      b.disabled = f.berjalan;
      if (b.dataset.menit) b.setAttribute('aria-pressed',String(f.mode==='fokus' && f.totalMs===Number(b.dataset.menit)*60000));
    }
  };
}

function maou(el,{timer}) {
  const gaya = {hero:'Hero',penuh:'Penuh',chibi:'Chibi'};
  const pref = perilaku();
  el.innerHTML = `<div class="sm-potret"><img alt="Maou Sylvaine" decoding="async"></div>
    <section><time></time><h2>Maou Sylvaine</h2><p></p>
    <div class="sm-aksi">${Object.entries(gaya).map(([id,nama])=>`<button type="button" data-potret="${id}">${t(nama)}</button>`).join('')}</div></section>`;
  const img = el.querySelector('img');
  function pilih(id) {
    if (!Object.hasOwn(gaya,id)) return;
    el.dataset.potret = id;
    img.src = `asisten/aset/maou-${id}.webp`;
    for (const b of el.querySelectorAll('button')) b.setAttribute('aria-pressed',String(id===b.dataset.potret));
  }
  el.onclick = e=>pilih(e.target.closest('button')?.dataset.potret);
  pilih('hero');
  el.style.setProperty('--sm-napas',pref.gerak==='halus'?'10s':'6s');
  return ()=>{
    const now = new Date();
    const hening = jamTenang(now) || tenangLokal(pref,now) || timer().berjalan;
    el.classList.toggle('sm-hidup',!hening && pref.gerak!=='mati');
    const faseWaktu = now.getHours()<4?'larut':faseHarian(now);
    const pesan = pesanSahabat({faseWaktu},now,{maou:true,hening}).teks;
    const p = el.querySelector('p');
    if (p.textContent!==pesan) p.textContent = pesan;
  };
}

function galeri(el,{svg}) {
  el.innerHTML = `<div class="sm-bingkai"><img alt="" hidden><span>${t('Memuat…')}</span></div>
    <section><time></time><h2></h2><p></p><div class="sm-aksi" hidden>
      <button type="button" data-slide="-1" aria-label="${t('Foto sebelumnya')}">${svg('prev')}</button>
      <button type="button" data-slide="0"></button>
      <button type="button" data-slide="1" aria-label="${t('Foto berikutnya')}">${svg('next')}</button>
    </div></section>`;
  const img = el.querySelector('img');
  const ket = el.querySelector('.sm-bingkai span');
  const play = el.querySelector('[data-slide="0"]');
  let list = [], idx = 0, batas, url;
  let otomatis = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function lepas() {
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function kontrol() {
    play.innerHTML = svg(otomatis?'pause':'play');
    play.setAttribute('aria-label',t(otomatis?'Jeda':'Putar'));
    batas = Date.now()+15000;
  }
  function tampil(langkah) {
    lepas();
    idx = (idx+langkah+list.length)%list.length;
    const foto = list[idx];
    ket.hidden = true;
    img.hidden = false;
    img.src = foto.src || (url = URL.createObjectURL(foto.blob));
    el.querySelector('h2').textContent = foto.caption;
    el.querySelector('p').textContent = `${idx+1} / ${list.length}`;
    kontrol();
  }
  img.onerror = ()=>{ img.hidden = true; ket.hidden = false; ket.textContent = t('Foto tidak tersedia'); };
  el.onclick = e=>{
    const btn = e.target.closest('[data-slide]');
    if (!btn || !list.length) return;
    if (btn===play) { otomatis = !otomatis; kontrol(); }
    else tampil(Number(btn.dataset.slide));
  };
  fotoMeja().catch(()=>[]).then(foto=>{
    if (!el.isConnected) return;
    list = foto;
    if (!list.length) { ket.textContent = t('Sematkan foto di Papan Kenangan untuk memulai.'); return; }
    el.querySelector('.sm-aksi').hidden = list.length<2;
    tampil(0);
  });
  function tick() {
    if (otomatis && list.length>1 && Date.now()>=batas) tampil(1);
  }
  tick.lepas = lepas;
  return tick;
}
