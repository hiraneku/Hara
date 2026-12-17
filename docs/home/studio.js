import { pengaturanJam } from './jam-hero.js?v=20261216024527';
import { ambilTemaBeranda, normalisasiTemaBeranda, simpanTemaBeranda, warnaAksenAktif, TEMA_KURASI_BERANDA } from './beranda-tema.js?v=20261216024527';
import { pemilihHero } from './hero-layout.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

const sama = (a,b) => JSON.stringify(a) === JSON.stringify(b);
export function buatStudio() {
  const awal = ambilTemaBeranda();
  let draf = awal;
  return {
    get awal() { return awal; },
    get tema() { return draf; },
    get berubah() { return !sama(awal,draf); },
    ubah(patch) {
      const baru = {...draf};
      for (const [bagian,isi] of Object.entries(patch)) baru[bagian] = {...draf[bagian],...isi};
      draf = normalisasiTemaBeranda(baru);
    },
    terapkan() {
      if (!sama(awal,ambilTemaBeranda())) return 'Tema berubah di tempat lain';
      return simpanTemaBeranda(draf) ? '' : 'Pengaturan gagal disimpan';
    },
  };
}

function galeri(tema) {
  return `<div class="hs-galeri">${TEMA_KURASI_BERANDA.map(x => {
    const [a,b,c] = x.swatch;
    const cocok = Object.entries(x.patch).every(([k,v]) => Object.entries(v).every(([p,n]) => tema[k][p] === n));
    return `<button type="button" data-hs-tema="${x.id}" aria-pressed="${cocok}">
      <span style="--hs-a:${a};--hs-b:${b};--hs-c:${c}" aria-hidden="true"><i></i><i></i><i></i></span>${esc(x.nama)}</button>`;
  }).join('')}</div>`;
}

const bagian = {tema:'Tema',hero:'Atas',jam:'Jam',latar:'Latar',kartu:'Kartu'};
function isi(tab,d) {
  if (tab === 'tema') return galeri(d);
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
  const nilai = k === 'aksen' ? warnaAksenAktif(d) : d[k][p];
  return `<label class="hs-kontrol">${t(label)}<output>${nilai}${warna?'':'%'}</output>
    <input type="${warna?'color':'range'}" ${warna?'':`min="${min}" max="${max}"`} value="${nilai}" data-hs-input="${path}"></label>`;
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

export function bukaStudio(bg,tutup) {
  const model = buatStudio();
  const panel = document.createElement('section');
  panel.className = 'hs-panel';
  let tab = 'tema', lanjut = false;
  bg.classList.add('hs-aktif');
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
    const update = () => { raf = 0; kirim(sebelum ? model.awal : model.tema); };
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
    panel.innerHTML = `<header><strong>Home Studio</strong><small>${t(model.berubah?'Draf':'Tersimpan')}</small></header>
      <div class="hs-mode">${['Sederhana','Lanjutan'].map((l,i)=>`<button type="button" data-hs-mode="${i}" aria-pressed="${lanjut===!!i}">${t(l)}</button>`).join('')}</div>
      <nav aria-label="Home Studio">${Object.entries(bagian).map(([k,l])=>`<button type="button" data-hs-tab="${k}" aria-pressed="${tab===k}">${t(l)}</button>`).join('')}</nav>
      <div class="hs-isi">${isi(tab,d)}${lanjut ? `<div class="hs-detail">${detail(tab,d)}</div>` : ''}</div>
      <div role="status"></div>
      <footer><button type="button" data-hs="batal">${t('Batal')}</button>
        <button type="button" data-hs="banding">${t('Bandingkan')}</button>
        <button type="button" data-hs="simpan" ${model.berubah?'':'disabled'}>${t('Terapkan')}</button></footer>`;
    tampilkan();
    if (!pindah) panel.querySelector('.hs-isi').scrollTop = scroll;
    const target = atribut.length && [...panel.querySelectorAll('button,input,select')].find(x=>atribut.every(([k,v])=>x.dataset[k]===v));
    (target || panel.querySelector('[data-hs-tab][aria-pressed=true]')).focus({preventScroll:true});
  }
  panel.oninput = e => {
    const x = e.target;
    if (!x.dataset.hsInput) return;
    const [k,p] = x.dataset.hsInput.split('.');
    const val = x.type === 'checkbox' ? x.checked : x.type === 'range' ? Number(x.value) : x.value;
    const patch = {[p]:val};
    if (k === 'aksen') patch.mode = 'kustom';
    if (k === 'latar') Object.assign(patch,{preset:'kustom',mode:'gradasi'});
    model.ubah({[k]:patch});
    tampilkan();
    const output = x.parentElement.querySelector('output');
    if (output) output.textContent = val + (x.type==='range'?'%':'');
    panel.style.setProperty('--hs',warnaAksenAktif(model.tema));
    panel.querySelector('header small').textContent = t(model.berubah?'Draf':'Tersimpan');
    panel.querySelector('[data-hs=simpan]').disabled = !model.berubah;
  };
  panel.onchange = e => {
    const x = e.target;
    if (x.dataset.jamPilih) {
      e.stopPropagation();
      model.ubah({hero:{[x.dataset.jamPilih]:x.value}});
      render();
    }
  };
  panel.onclick = e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const a = btn.dataset;
    if (a.hs === 'banding') {
      bg.classList.add('hs-banding');
      banding.querySelector('[data-hs=akhir]').focus();
      return;
    }
    if (a.hs === 'batal') return tutup();
    if (a.hs === 'simpan') {
      const gagal = model.terapkan();
      if (gagal) panel.querySelector('[role=status]').textContent = t(gagal);
      else tutup();
      return;
    }
    if (a.hsMode) lanjut = a.hsMode === '1';
    if (a.hsTab) tab = a.hsTab;
    if (a.hsTema) model.ubah(TEMA_KURASI_BERANDA.find(x=>x.id===a.hsTema).patch);
    const path = a.hsSet || a.bhaSet;
    if (path) {
      const [k,p] = path.split('.');
      model.ubah({[k]:{[p]:a.val}});
    }
    render(!!a.hsTab);
  };
  render();
}
