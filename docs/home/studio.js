import { panelProfil } from './profil-studio.js?v=20261216024527';
import { aturanStudio } from './jadwal-studio.js?v=20261216024527';
import { ambilStatusFokus } from './beranda-bento.js?v=20261216024527';
import { aksiPustaka, koleksiHtml } from './pustaka-studio.js?v=20261216024527';
import { KOLEKSI } from './tema-studio.js?v=20261216024527';
import { pengaturanJam } from './jam-hero.js?v=20261216024527';
import { paduVisual, pasanganGradasiLatar, gelapkanHex, ekstrakWarnaAksenDariRgba, ekstrakWarnaLatarDariRgba } from './beranda-tema.js?v=20261216024527';
import { ambilTemaBeranda, normalisasiTemaBeranda, simpanTemaBeranda, warnaAksenAktif, TEMA_AWAL, TEMA_KURASI_BERANDA } from './beranda-tema.js?v=20261216024527';
import { pemilihHero } from './hero-layout.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

const sama = (a,b) => JSON.stringify(a) === JSON.stringify(b);
// Reset hanya atribut visual yang dimiliki bagian ini, bukan media atau isi widget.
const cakupan = {
  // Galeri mengubah beberapa bagian sekaligus; reset mengikuti atribut preset.
  tema:{aksen:['mode','warna'],hero:['font','jam','partikel','layout','warnaJam','efekJam'],
    latar:['mode','preset','warna1','warna2','pola','nuansaWaktu'],kartu:['gaya','opasitas','rim','corak']},
  hero:{hero:['layout'],atas:['zoom','posX','posY','gelap','tinggi']},
  jam:{hero:['jam','formatJam','detik','hurufJam','bobotJam','spasiJam','posisiJam','warnaJam','efekJam','tanggalHero','zonaKedua']},
  latar:{latar:['mode','warna1','warna2','preset','pola','nuansaWaktu'],hero:['partikel']},
  kartu:{kartu:['gaya','opasitas','rim','corak'],widget:['jarak']},
};

export function buatStudio() {
  const awal = ambilTemaBeranda();
  let draf = awal, grup = '';
  const lalu = [], depan = [];
  return {
    get awal() { return awal; },
    get tema() { return draf; },
    get berubah() { return !sama(awal,draf); },
    get bisaUrung() { return !!lalu.length; },
    get bisaUlang() { return !!depan.length; },
    urung() {
      if (!lalu.length) return;
      grup = '';
      depan.push(draf);
      draf = lalu.pop();
    },
    ulang() {
      if (!depan.length) return;
      grup = '';
      lalu.push(draf);
      draf = depan.pop();
    },
    reset(tab) {
      if (tab === 'profil') return this.ubah({profilStudio:aturanStudio()});
      const patch = {};
      for (const [k,keys] of Object.entries(cakupan[tab])) {
        patch[k] = Object.fromEntries(keys.map(p => [p,TEMA_AWAL[k][p]]));
      }
      this.ubah(patch);
    },
    akhiriGeser() { grup = ''; },
    ubah(patch, id = '') {
      const baru = paduVisual(draf,patch);
      const hasil = normalisasiTemaBeranda(baru);
      if (sama(hasil,draf)) return;
      if (!id || id !== grup) {
        lalu.push(draf);
        if (lalu.length > 30) lalu.shift();
      }
      grup = id;
      depan.length = 0;
      draf = hasil;
    },
    terapkan() {
      if (!sama(awal,ambilTemaBeranda())) return 'Tema berubah di tempat lain. Batalkan dan buka ulang Studio.';
      return simpanTemaBeranda(draf) ? '' : 'Pengaturan gagal disimpan';
    },
  };
}

export function paletWallpaper(rgba) {
  const warna1 = ekstrakWarnaLatarDariRgba(rgba);
  return {aksen:{mode:'kustom',warna:ekstrakWarnaAksenDariRgba(rgba)},
    latar:{mode:'gradasi',preset:'kustom',warna1,warna2:gelapkanHex(warna1,.45)}};
}

function paletAktif() {
  const img = document.getElementById('bh-img-atas');
  if (!img?.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.drawImage(img,0,0,32,32);
  return paletWallpaper(ctx.getImageData(0,0,32,32).data);
}

function palet(d) {
  const {c1,c2} = pasanganGradasiLatar(d);
  const warna = [['aksen','Warna aksen',warnaAksenAktif(d)],['warna1','Warna awal',c1],['warna2','Warna akhir',c2]];
  return `<div class="hs-palet"><div>${t('Kunci warna')}</div>
    <button type="button" data-hs="ekstrak">✦ ${t('Dari wallpaper')}</button>
    <div class="hs-warna">${warna.map(([id,nama,hex]) => {
      const on = d.aksen.kunciWarna.includes(id);
      return `<button type="button" data-hs-kunci="${id}" aria-pressed="${on}">
        <i style="background:${hex}">${on?'✓':''}</i>${t(nama)}<code>${hex}</code></button>`;
    }).join('')}</div></div>`;
}

const koleksi = [...KOLEKSI,{nama:'Klasik',items:TEMA_KURASI_BERANDA}];
function galeri(tema,grup) {
  return `<div class="hs-koleksi" role="group" aria-label="${t('Koleksi tema')}">
    ${koleksi.map(({nama},i) => `<button type="button" data-hs-grup="${i}" aria-pressed="${grup===i}">${t(nama)}</button>`).join('')}
  </div><div class="hs-galeri">${koleksi[grup].items.map(x => {
    const [a,b,c] = x.swatch;
    const cocok = tema.kartu.corak ? tema.kartu.corak === x.id : Object.entries(x.patch).every(([k,v]) => Object.entries(v).every(([p,n]) => tema[k][p] === n));
    return `<button type="button" data-hs-tema="${x.id}" aria-pressed="${cocok}">
      <span style="--hs-a:${a};--hs-b:${b};--hs-c:${c}" aria-hidden="true"><i></i><i></i><i></i></span>${esc(x.nama)}</button>`;
  }).join('')}</div>`;
}

const bagian = {profil:'Profil visual',pribadi:'Tema pribadi',tema:'Tema',hero:'Atas',jam:'Jam',latar:'Latar',kartu:'Kartu'};
function isi(tab,d,grup) {
  if (tab === 'profil') {
    const f = ambilStatusFokus();
    return panelProfil(d.profilStudio,f.berjalan && f.mode==='fokus' && f.sisaMs>0);
  }
  if (tab === 'pribadi') return koleksiHtml();
  if (tab === 'tema') return galeri(d,grup) + palet(d);
  if (tab === 'hero') return pemilihHero(d.hero.layout,t);
  if (tab === 'jam') return pilih(d,'hero.jam','Jam',[['mati','Mati'],['tipis','Tipis Modern'],['digital','Digital'],['analog','Analog'],['mono','Mono Retro'],['flip','Flip Clock']]);
  if (tab === 'latar') return pilih(d,'latar.pola','Tekstur & nuansa halus',[['mati','Polos'],['pijar','Pijar'],['titik','Titik'],['grain','Grain']]);
  return pilih(d,'kartu.gaya','Gaya permukaan kartu',[['kaca','Kaca Lembut'],['bening','Ultra-Glass'],['garis','Garis Halus']]);
}
function pilih(d,path,label,opsi) {
  const [k,p] = path.split('.');
  return `<div class="bh-sh-lbl">${t(label)}</div><div class="hs-opsi">${opsi.map(([v,l]) => `<button type="button" data-hs-set="${path}" data-val="${v}" aria-pressed="${d[k][p] === v}">${t(l)}</button>`).join('')}</div>`;
}

function kontrol(d,path,label,min,max) {
  const [k,p] = path.split('.');
  const warna = min === undefined;
  const pasangan = pasanganGradasiLatar(d);
  const nilai = k === 'aksen' ? warnaAksenAktif(d) : k === 'latar' ? (p === 'warna1' ? pasangan.c1 : pasangan.c2) : d[k][p];
  const terkunci = warna && d.aksen.kunciWarna.includes(k === 'aksen' ? k : p);
  return `<label class="hs-kontrol">${t(label)}<output>${nilai}${warna?'':'%'}</output>
    <input type="${warna?'color':'range'}" ${warna?'':`min="${min}" max="${max}"`} value="${nilai}" data-hs-input="${path}" ${terkunci ? 'disabled' : ''}></label>`;
}

function detail(tab,d) {
  if (tab === 'tema') return kontrol(d,'aksen.warna','Warna aksen') +
    pilih(d,'hero.font','Gaya huruf Hero',[['sans','Modern Sans'],['serif','Editorial Serif'],['mono','Retro Mono'],['santai','Santai Jurnal']]);
  if (tab === 'jam') return pengaturanJam(d.hero,t);
  if (tab === 'hero') return pilih(d,'atas.tinggi','Tinggi area atas',[['ringkas','Ringkas'],['normal','Normal'],['tinggi','Tinggi']]) +
    kontrol(d,'atas.zoom','Perbesaran',100,180) + kontrol(d,'atas.posX','Posisi horizontal',0,100) +
    kontrol(d,'atas.posY','Posisi vertikal',0,100) + kontrol(d,'atas.gelap','Gelap',0,75);
  if (tab === 'latar') return kontrol(d,'latar.warna1','Warna awal') + kontrol(d,'latar.warna2','Warna akhir') +
    pilih(d,'hero.partikel','Atmosfer partikel Hero',[['mati','Mati'],['auto','Otomatis'],['hujan','Hujan'],['bintang','Bintang'],['sakura','Sakura']]);
  return kontrol(d,'kartu.opasitas','Kepekatan kartu kaca',18,82) +
    pilih(d,'widget.jarak','Jarak kartu',[['ringkas','Ringkas'],['nyaman','Nyaman'],['lapang','Lapang']]) +
    `<label class="hs-rim"><input type="checkbox" data-hs-input="kartu.rim" ${d.kartu.rim?'checked':''}>${t('Tepi kartu')}</label>`;
}

export function bukaStudio(bg,tutup,preset) {
  const model = buatStudio();
  if (preset) model.ubah(preset.patch);
  const panel = document.createElement('section');
  panel.className = 'hs-panel';
  bg.setAttribute('aria-label','Home Studio');
  let tab = 'tema', lanjut = false, dasar = false;
  let grup = Math.max(0,koleksi.findIndex(g => g.items.some(x => x.id === model.tema.kartu.corak)));
  bg.classList.add('hs-aktif');
  bg.querySelector('.bh-sh-panel')?.setAttribute('inert','');
  bg.append(panel);
  const banding = document.createElement('div');
  banding.className = 'hs-banding-bar';
  banding.innerHTML = `<button type="button" data-hs="awal">${t('Sebelum')}</button>
    <button type="button" data-hs="akhir">${t('Sesudah')}</button>
    <button type="button" data-hs="kembali">${t('Kembali ke editor')}</button>`;
  bg.append(banding);
  const kirim = detail => document.dispatchEvent(new window.CustomEvent('bh-studio-pratinjau',{detail}));
  let raf;
  function tampilkan(sebelum = false) {
    if (raf) window.cancelAnimationFrame(raf);
    const update = () => {
      raf = 0;
      const tema = sebelum ? model.awal : model.tema;
      // Hanya salinan pratinjau, bukan draf atau riwayat yang disimpan.
      kirim(dasar ? {...tema,profilStudio:{...tema.profilStudio,manual:'dasar'}} : tema);
    };
    if (window.requestAnimationFrame) raf = window.requestAnimationFrame(update);
    else update();
    banding.querySelector('[data-hs=awal]').setAttribute('aria-pressed',String(sebelum));
    banding.querySelector('[data-hs=akhir]').setAttribute('aria-pressed',String(!sebelum));
  }
  bg.lepasStudio = () => {
    if (raf) window.cancelAnimationFrame(raf);
    kirim(null);
  };
  banding.onclick = e => {
    const aksi = e.target.closest('button')?.dataset.hs;
    if (!aksi) return;
    tampilkan(aksi === 'awal');
    if (aksi === 'kembali') {
      bg.classList.remove('hs-banding');
      panel.querySelector('[data-hs=banding]').focus();
    }
  };
  function render(pindah = false) {
    const aktif = document.activeElement;
    const atribut = panel.contains(aktif) ? Object.entries(aktif.dataset) : [];
    const scroll = panel.querySelector('.hs-isi')?.scrollTop || 0;
    const d = model.tema;
    panel.style.setProperty('--hs',warnaAksenAktif(d));
    const p = d.profilStudio;
    const adaProfil = p.manual ? p.manual !== 'dasar' : p.otomatis || p.fokus;
    if (!adaProfil || tab === 'profil') dasar = false;
    panel.innerHTML = `<header><strong>Home Studio</strong><small>${t(model.berubah?'Draf':'Tersimpan')}</small>
        <button type="button" data-hs="urung" aria-label="${t('Urungkan')}" title="${t('Urungkan')}" ${model.bisaUrung?'':'disabled'}>↶</button>
        <button type="button" data-hs="ulang" aria-label="${t('Ulangi perubahan')}" title="${t('Ulangi perubahan')}" ${model.bisaUlang?'':'disabled'}>↷</button></header>
      <div class="hs-mode">${['Sederhana','Lanjutan'].map((l,i)=>`<button type="button" data-hs-mode="${i}" aria-pressed="${lanjut===!!i}">${t(l)}</button>`).join('')}</div>
      <nav aria-label="Home Studio">${Object.entries(bagian).filter(([k])=>cakupan[k]).map(([k,l])=>`<button type="button" data-hs-tab="${k}" aria-pressed="${tab===k}">${t(l)}</button>`).join('')}</nav>
      <div class="hs-isi">${tab==='tema'?`<button type="button" class="hs-pintu" data-hs-tab="pribadi">${t('Tema pribadi')} ›</button> <button type="button" class="hs-pintu" data-hs-tab="profil">${t('Profil visual')} ›</button>`:''}
        ${!cakupan[tab]?`<button type="button" class="hs-pintu" data-hs-tab="tema">‹ ${t('Tema')}</button>`:''}
        ${adaProfil && tab !== 'profil' ? `<button type="button" class="hs-pintu" data-hs="dasar" aria-pressed="${dasar}">${t('Pratinjau tema dasar tanpa profil')}</button>` : ''}
        ${isi(tab,d,grup)}${lanjut && cakupan[tab] ? `<div class="hs-detail">${detail(tab,d)}</div>` : ''}
        <button type="button" data-hs="reset" ${tab==='pribadi'?'hidden':''}>${t('Reset bagian')} · ${t(bagian[tab])}</button></div>
      <div role="status"></div>
      <footer><button type="button" data-hs="batal">${t('Batal')}</button>
        <button type="button" data-hs="banding">${t('Bandingkan')}</button>
        <button type="button" data-hs="simpan" ${model.berubah?'':'disabled'}>${t('Terapkan')}</button></footer>`;
    tampilkan();
    if (!pindah) panel.querySelector('.hs-isi').scrollTop = scroll;
    const target = atribut.length && [...panel.querySelectorAll('button,input,select')].find(x=>atribut.every(([k,v])=>x.dataset[k]===v));
    (target && !target.disabled ? target : panel.querySelector('[data-hs-tab][aria-pressed=true],.hs-pintu')).focus({preventScroll:true});
  }
  panel.oninput = e => {
    const x = e.target;
    if (!x.dataset.hsInput) return;
    const [k,p] = x.dataset.hsInput.split('.');
    const val = x.type === 'checkbox' ? x.checked : x.type === 'range' ? Number(x.value) : x.value;
    const patch = {[p]:val};
    if (k === 'aksen') patch.mode = 'kustom';
    if (k === 'latar') {
      const {c1,c2} = pasanganGradasiLatar(model.tema);
      Object.assign(patch,{preset:'kustom',mode:'gradasi',warna1:c1,warna2:c2,[p]:val});
    }
    model.ubah({[k]:patch},x.dataset.hsInput);
    panel.querySelector('[data-hs=urung]').disabled = !model.bisaUrung;
    panel.querySelector('[data-hs=ulang]').disabled = !model.bisaUlang;
    tampilkan();
    const output = x.parentElement.querySelector('output');
    if (output) output.textContent = val + (x.type==='range'?'%':'');
    panel.style.setProperty('--hs',warnaAksenAktif(model.tema));
    panel.querySelector('header small').textContent = t(model.berubah?'Draf':'Tersimpan');
    panel.querySelector('[data-hs=simpan]').disabled = !model.berubah;
  };
  panel.onchange = e => {
    const x = e.target;
    if (x.dataset.profil) {
      if (x.type === 'time' && !x.value) return render();
      model.ubah({profilStudio:{[x.dataset.profil]:x.type === 'checkbox' ? x.checked : x.value}});
      render();
      return;
    }
    if (x.matches('[data-lib-file]')) return aksiPustaka(x,panel,model,render);
    if (x.dataset.hsInput) {
      model.akhiriGeser();
      if (tab === 'tema') render();
    }
    if (x.dataset.jamPilih) {
      e.stopPropagation();
      model.ubah({hero:{[x.dataset.jamPilih]:x.value}});
      render();
    }
  };
  panel.onkeydown = e => {
    if (e.target.matches('[data-lib-nama]')) return;
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    panel.querySelector(e.shiftKey ? '[data-hs=ulang]' : '[data-hs=urung]').click();
  };
  panel.onclick = e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const a = btn.dataset;
    if (a.lib) return aksiPustaka(btn,panel,model,render);
    if (a.hs === 'banding') {
      bg.classList.add('hs-banding');
      banding.querySelector('[data-hs=akhir]').focus();
      return;
    }
    if (a.hs === 'dasar') dasar = !dasar;
    if (a.hs === 'batal') return tutup();
    if (a.hs === 'simpan') {
      const gagal = model.terapkan();
      if (gagal) panel.querySelector('[role=status]').textContent = t(gagal);
      else tutup();
      return;
    }
    if (a.hsKunci) {
      const keys = new Set(model.tema.aksen.kunciWarna);
      if (keys.has(a.hsKunci)) keys.delete(a.hsKunci);
      else keys.add(a.hsKunci);
      model.ubah({aksen:{kunciWarna:[...keys]}});
    }
    if (a.hs === 'ekstrak') {
      const status = panel.querySelector('[role=status]');
      if (model.tema.aksen.kunciWarna.length === 3) {
        status.textContent = t('Semua warna terkunci');
        return;
      }
      let patch;
      try { patch = paletAktif(); } catch { /* canvas tidak tersedia */ }
      if (!patch) { status.textContent = t('Wallpaper belum dapat dibaca'); return; }
      model.ubah(patch);
    }
    if (a.hs === 'urung') model.urung();
    if (a.hs === 'ulang') model.ulang();
    if (a.hs === 'reset' && tab !== 'pribadi') model.reset(tab);
    if (a.hsHari !== undefined) {
      const hari = new Set(model.tema.profilStudio.hari);
      const i = Number(a.hsHari);
      if (hari.has(i)) hari.delete(i); else hari.add(i);
      model.ubah({profilStudio:{hari:[...hari]}});
    }
    model.akhiriGeser();
    if (a.hsMode) lanjut = a.hsMode === '1';
    if (a.hsTab) tab = a.hsTab;
    if (a.hsGrup !== undefined) grup = Number(a.hsGrup);
    if (a.hsTema) {
      const item = koleksi[grup].items.find(x=>x.id===a.hsTema);
      model.ubah(item.patch);
    }
    const path = a.hsSet || a.bhaSet;
    if (path) {
      const [k,p] = path.split('.');
      model.ubah({[k]:{[p]:a.val}});
    }
    render(!!a.hsTab || a.hsGrup !== undefined);
  };
  render();
}
