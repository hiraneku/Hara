import { samar } from './privat.js?v=20261216024527';
import { perilaku, tenangLokal, waktuSaran } from './perilaku-sahabat.js?v=20261216024527';
import { daftarFitur } from '../core/menu-fitur.js?v=20261216024527';
import { pesanSahabat, jedaSaran, sedangJeda } from './sapaan-sahabat.js?v=20261216024527';
import { jamTenang } from './fase-harian.js?v=20261216024527';
import { ambilStatusFokus, toggleMulaiFokus } from './beranda-bento.js?v=20261216024527';
import { faseWaktuDariJam } from '../asisten/rag-lokal.js?v=20261216024527';
import { pantauSahabat, rayakanSahabat } from './gerak-sahabat.js?v=20261216024527';
import { ambilTemaBeranda, ubahTemaBeranda } from './beranda-tema.js?v=20261216024527';
/* Widget "Sahabat Hara" (Companion Card — Beranda Paket 5.1):
   Menghadirkan karakter aktif Asisten Hara langsung ke Beranda dengan desain
   Editorial Glass yang hidup, personal, dan tetap super ringan (60fps mobile):
   - Avatar + Sprite Pack Ekspresi Dinamis (6 suasana real-time + cincin aura karakter).
   - Quick Character Switcher 1-ketuk langsung di kartu (sinkron dengan sesi karakter).
   - Sapaan adaptif Living Context (menghormati saklar privasi Beranda dan Asisten).
   - Chip aksi cepat kontekstual 1-ketuk + kotak Tanya Kilat yang langsung mengirim
     pesan ke layar Asisten Hara. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go, cur } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import {
  ID_KARAKTER_UTAMA, karakterAktif, daftarKarakter, pilihKarakter, svgIkonAvatar,
} from '../asisten/karakter.js?v=20261216024527';
import {
  ambilPrefAsisten, pilihSesiUntukKarakter,
} from '../asisten/simpan.js?v=20261216024527';
import { konteksSahabat } from './izin-sahabat.js?v=20261216024527';
import { buatSapaanKonteks } from '../asisten/otak-instan.js?v=20261216024527';
import {
  tentukanEkspresiKarakter, ambilSpriteEkspresi, EKSPRESI_META,
} from '../asisten/ekspresi.js?v=20261216024527';
import { bersihkanKvCacheLokal } from '../asisten/mesin-llm.js?v=20261216024527';
import { bukaAsistenDenganPesan } from '../asisten/layar.js?v=20261216024527';
import { PREFIX_AVATAR_IDB, ambilUrlAvatarTerCache, muatUrlAvatarMedia } from '../asisten/media-chat.js?v=20261216024527';
import { namaSekarang } from './nama.js?v=20261216024527';
import { pembicaraAktifSekarang, saringPanggilanUser } from '../asisten/owner-bond.js?v=20261216024527';

const ICO = Object.freeze({
  kirim: '<path d="M12 19V5"/><path d="M5 12l7-7 7 7"/>',
  tukar: '<path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/>',
  panah: '<path d="M9 18l6-6-6-6"/>',
  chat:  '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
});

const svgIco = (d, cls = 'bh-comp-ico') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

function hexKeRgb(hex = '#A9CFA6') {
  const m = String(hex || '').trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return '169,207,166';
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/* Susun 3–4 chip aksi cepat yang benar-benar kontekstual terhadap kondisi saat ini. */
export function susunAksiCepatSahabat(lc = null, karakter = null) {
  const daftar = [];
  const tambah = (label, teks, ikon = '✦') => {
    if (daftar.length >= 4) return;
    if (daftar.some(x => x.label === label)) return;
    daftar.push({ label, teks, ikon });
  };

  tambah(tr('Ringkas hariku'), tr('Ringkas hariku hari ini'), '✦');

  if (lc?.agendaHariIni?.length) {
    tambah(tr('Cek agenda'), tr('Lihat jadwal hari ini'), '◎');
  }
  if ((lc?.tugasTerbuka || 0) > 0) {
    tambah(tr('Tugas ({n})', { n: lc.tugasTerbuka }), tr('Apa saja tugas terbukaku?'), '✓');
  }
  if (lc?.musik?.sedangPutar && lc?.musik?.judul) {
    tambah(tr('Bahas lagu ini'), tr('Ceritakan nuansa lagu "{judul}" yang sedang kuputar', { judul: lc.musik.judul }), '♪');
  }

  /* Lengkapi hingga minimal 3–4 chip agar tampilan selalu proporsional */
  if (daftar.length < 3) {
    tambah(tr('Cek jadwal'), tr('Lihat jadwal hari ini'), '◎');
  }
  if (daftar.length < 3) {
    tambah(tr('Ngobrol santai'), tr('Halo {nama}, lagi apa sekarang?', { nama: karakter?.nama || 'Hara' }), '◡');
  }
  if (daftar.length < 4) {
    tambah(tr('Buat catatan'), tr('Buatkan catatan baru berjudul Ide Hari Ini'), '✎');
  }
  return daftar.slice(0, 4);
}

/* Ringkas keterangan suasana real-time untuk badge kecil di header kartu. */
export function ringkasSuasanaSahabat(lc = null, ekspresi = EKSPRESI_META.menyapa) {
  if (lc?.musik?.sedangPutar && lc?.musik?.judul) {
    return {
      ikon: '♪',
      teks: lc.musik.judul.slice(0, 26) + (lc.musik.judul.length > 26 ? '…' : ''),
    };
  }
  if (lc?.agendaHariIni?.length) {
    const pertama = lc.agendaHariIni[0];
    return {
      ikon: '◎',
      teks: pertama?.judul
        ? `${pertama.waktuLabel ? `${pertama.waktuLabel} · ` : ''}${pertama.judul}`.slice(0, 28)
        : tr('{n} agenda hari ini', { n: lc.agendaHariIni.length }),
    };
  }
  if ((lc?.tugasTerbuka || 0) >= 3) {
    return {
      ikon: '✓',
      teks: tr('{n} tugas menanti', { n: lc.tugasTerbuka }),
    };
  }
  return {
    ikon: ekspresi?.ikon || '✦',
    teks: tr(ekspresi?.label || 'Menyapa'),
  };
}

const paketMaou = {kartu:'hero.webp',hero:'hero.webp',penuh:'penuh.webp',melayang:'chibi.webp'};
function htmlAvatarSahabat(karakter, ekspresi, mode) {
  const sprite = ambilSpriteEkspresi(karakter, ekspresi);
  const av = karakter?.avatar || { jenis: 'ikon', ikon: 'hara', dataUrl: '' };
  let url = sprite || ((av.jenis === 'gambar' || av.jenis === 'piksel') ? av.dataUrl : '');
  if (karakter.id===ID_KARAKTER_UTAMA && url==='asisten/aset/maou-avatar.jpg' && paketMaou[mode]) {
    url = `asisten/aset/maou-${paketMaou[mode]}`;
  }
  const asli = url === `asisten/aset/maou-${paketMaou[mode]}`;
  const crisp = (av.jenis === 'piksel' && !sprite) ? ' bh-crisp' : '';
  let inner = svgIkonAvatar(av.ikon);
  if (url) {
    if (url.startsWith(PREFIX_AVATAR_IDB)) {
      const cached = ambilUrlAvatarTerCache(url);
      inner = `<img${cached ? ` src="${esc(cached)}"` : ' style="opacity:0"'} data-as-avatar-ref="${esc(url)}" alt="${esc(karakter.nama)}" class="bh-comp-av-img${crisp}" decoding="async">`;
      if (!cached) {
        muatUrlAvatarMedia(url).then(u => {
          if (!u) return;
          document.querySelectorAll(`#bh-sahabat-card img[data-as-avatar-ref="${url}"]`).forEach(im => {
            im.src = u;
            im.style.opacity = '';
          });
        }).catch(() => {});
      }
    } else {
      inner = `<img src="${esc(url)}" alt="${esc(karakter.nama)}" class="bh-comp-av-img${crisp}" decoding="async">`;
    }
  }
  return `<div class="bh-comp-av-wrap${asli?' bt-asli':''} bh-comp-expr-${esc(ekspresi.id)}">
    <div class="bh-comp-av">${inner}</div>
    <span class="bh-comp-expr-dot" title="${esc(tr(ekspresi.label))}" aria-label="${esc(tr(ekspresi.label))}">${esc(ekspresi.ikon)}</span>
  </div>`;
}

/* Render HTML Widget Sahabat Hara untuk Beranda. */
export function sahabatWidgetHtml(_tema, sekarang = new Date()) {
  const mode = _tema?.sahabat?.mode || 'kartu';
  if (_tema?.widget?.tampil?.sahabat === false) return '';
  const kar = karakterAktif();
  const semuaKar = daftarKarakter();
  const pref = ambilPrefAsisten();
  const panggilanMentah = kar.panggilanUser || pref.panggilanUser || namaSekarang() || '';
  const panggilan = kar.ownerBond?.aktif
    ? saringPanggilanUser(panggilanMentah, { pembicara: pembicaraAktifSekarang(kar), ownerNama: kar.ownerBond.ownerNama })
    : panggilanMentah;
  const fokus = ambilStatusFokus();
  const p = perilaku();
  const hening = samar('agenda','catatan','saran','mood') || tenangLokal(p,sekarang) || jamTenang(sekarang) || (fokus.berjalan && fokus.mode==='fokus' && fokus.sisaMs>0);
  const lc = hening ? {faseWaktu:faseWaktuDariJam(sekarang.getHours())} : konteksSahabat(sekarang,pref);
  const ekspresi = tentukanEkspresiKarakter({ lc, jam: sekarang.getHours() });
  const sapa = buatSapaanKonteks(lc, { ...pref, panggilanUser: panggilan }, kar);
  const pesan = pesanSahabat(!waktuSaran(p,sekarang) || sedangJeda(sekarang)?{faseWaktu:lc.faseWaktu}:lc,sekarang,{maou:kar.id===ID_KARAKTER_UTAMA,nama:panggilan,salam:sapa.judul,hening});

  const aksen = kar.aksen || '#3F6F5B';
  const rgb = hexKeRgb(aksen);

  if (mode!=='penuh' && mode!=='kartu') {
    const potret = mode==='hero' && kar.id===ID_KARAKTER_UTAMA && kar.avatar?.dataUrl==='asisten/aset/maou-avatar.jpg';
    const mini = potret || mode==='compact' || mode==='pixel';
    const label = tr('Buka obrolan dengan {nama}',{nama:kar.nama});
    return `<div id="bh-sahabat-card" class="bh-teman bt-${mode}${potret?' bt-sylvaine':''}" style="--bh-comp-rgb:${rgb}">
      <button type="button" data-comp="buka" aria-label="${esc(label)}">${htmlAvatarSahabat(kar,ekspresi,mode)}
      ${mini?`<span><strong>${esc(kar.nama)}</strong><span>${esc(pesan.teks)}</span></span>`:''}</button>
      ${mode==='melayang'?`<button type="button" data-comp="pindah" aria-label="${tr('Pindahkan')}">↔</button><button type="button" data-comp="kecil" aria-label="${tr('Kecilkan')}">−</button>`:''}</div>`;
  }
  const aksi = susunAksiCepatSahabat(lc, kar);
  const tujuan = {agenda:tr('Kalender'),tugas:tr('Lihat tugas'),musik:tr('Buka musik')};
  const mulai = fokus.mode==='fokus' && !fokus.berjalan ? `<button type="button" data-comp="fokus">${tr(fokus.sisaMs<fokus.totalMs?'Lanjut fokus':'Mulai fokus')} · ${esc(fokus.teks)}</button>` : '';
  const subIdentitas = kar.relasi?.status
    ? `${kar.relasi.status}${kar.relasi.moodDefault ? ` · ${kar.relasi.moodDefault}` : ''}`
    : (kar.tagline || tr('Sahabat AI Lokal'));

  const label = tr('Buka obrolan dengan {nama}', {nama:kar.nama});
  const adegan = mode==='kartu' && kar.id===ID_KARAKTER_UTAMA && kar.avatar?.dataUrl==='asisten/aset/maou-avatar.jpg';
  return `<section class="bh-kartu bh-sahabat bt-${mode}${adegan?' bt-senja':''}" id="bh-sahabat-card" style="--bh-comp-ak:${esc(aksen)};--bh-comp-rgb:${rgb}" aria-label="${esc(tr('Sahabat Hara'))}">
    <div class="bt-langit">
      <button type="button" class="bt-potret" data-comp="buka" aria-label="${esc(label)}">${htmlAvatarSahabat(kar,ekspresi,mode)}</button>
      <div class="bt-pesan">
        <button type="button" class="bt-identitas" data-comp="${semuaKar.length>1?'ganti-kar':'buka'}" title="${esc(subIdentitas)}" aria-label="${esc(kar.nama)} · ${esc(semuaKar.length>1?tr('Ganti karakter berikutnya'):label)}">
          ${esc(kar.nama)}${semuaKar.length>1?svgIco(ICO.tukar):''}
        </button>
        <button type="button" data-comp="buka" class="bt-sapa">${esc(pesan.teks)}</button>
        ${pesan.detail ? `<small>${esc(pesan.detail)}</small>`:''}
        <button type="button" data-bh="atur-sahabat" class="bt-atur">${tr('Tampilan')} ${svgIco(ICO.panah)}</button>
      </div>
    </div>
    ${pesan.jenis?`<div class="bt-saran">
      <button type="button" data-comp="${pesan.jenis}">${tujuan[pesan.jenis]}</button>
      ${pesan.jenis==='tugas'?mulai:''}
      <button type="button" data-comp="nanti">${tr('Nanti · 30 mnt')}</button>
      <button type="button" data-comp="tutup">${tr('Tutup hari ini')}</button>
    </div>`:''}
    <details class="bt-cepat" ${hening?'hidden':''}><summary>${tr('Aksi cepat')}</summary>
    ${pesan.jenis!=='tugas' && mulai?`<div class="bt-saran">${mulai}</div>`:''}
    <div class="bh-comp-chips">
      ${aksi.map(a => `<button type="button" class="bh-comp-chip" data-comp="cepat" data-teks="${esc(a.teks)}">
        <span class="bh-comp-chip-ico" aria-hidden="true">${esc(a.ikon)}</span>
        <span>${esc(a.label)}</span>
      </button>`).join('')}
    </div></details>

    <form class="bh-comp-form" id="bh-sahabat-form" autocomplete="off">
      <input type="text" class="bh-comp-input" id="bh-sahabat-input" data-pemilik="${esc(kar.id)}" maxlength="400"
        placeholder="${esc(tr('Tulis pesan…'))}"
        aria-label="${esc(tr('Tanya {nama} sesuatu…', { nama: kar.nama }))}">
      <button type="submit" class="bh-comp-send" aria-label="${esc(tr('Kirim ke {nama}', { nama: kar.nama }))}">
        ${svgIco(ICO.kirim)}
      </button>
    </form>
  </section>`;
}

export function tempatSahabat(tema) {
  const root = document.getElementById('bh-root');
  const asal = document.getElementById('bh-sahabat-wadah');
  const slot = asal?.closest('[data-bh-widget]');
  if (!root || !slot) return;
  const mode = tema.widget.tampil.sahabat ? tema.sahabat.mode : 'mati';
  const bar = root.querySelector('.bh-topbar-acts');
  const tombol = bar?.querySelector('[data-go="asisten"]');
  const kartu = document.getElementById('bh-sahabat-card');
  if (tombol) tombol.hidden = mode==='hero';
  slot.classList.toggle('bt-pindah',mode==='hero'||mode==='melayang');
  if (mode==='hero' && bar && kartu) {
    const potret = kartu.classList.contains('bt-sylvaine');
    const target = potret ? root.querySelector('#bh-hero') : bar;
    if (target !== kartu.parentElement) target[potret?'append':'prepend'](kartu);
  }
  if (mode==='melayang' && kartu) {
    if (kartu.parentElement!==root) root.append(kartu);
    kartu.classList.toggle('bt-kiri',tema.sahabat.kiri);
  }
  asal.dataset.mode = mode;
  if (kartu) {
    const p = perilaku();
    kartu.dataset.ukuran = p.ukuran;
    const f = ambilStatusFokus();
    const diam = tenangLokal(p,new Date()) || jamTenang() || (f.berjalan && f.mode==='fokus' && f.sisaMs>0);
    kartu.dataset.gerak = diam ? 'mati' : p.gerak;
  }
  pantauSahabat(kartu);
}

export function segarkanSahabatDOM(tema = ambilTemaBeranda()) {
  const wadah = document.getElementById('bh-sahabat-wadah');
  if (!wadah) return;
  const inputLama = document.getElementById('bh-sahabat-input');

  const lama = document.getElementById('bh-sahabat-card');
  const html = sahabatWidgetHtml(tema);
  // Pembaruan waktu yang identik tidak mengulang animasi atau memutus input.
  if (lama && wadah.htmlSahabat === html) return tempatSahabat(tema);
  wadah.htmlSahabat = html;
  // Hanya selama tampilan Beranda ini hidup. Jangan tulis pesan ke penyimpanan.
  const draf = wadah.drafSahabat ??= new Map();
  if (inputLama?.value) draf.set(inputLama.dataset.pemilik,inputLama.value);
  const mengetik = inputLama && document.activeElement === inputLama;
  const terbuka = lama?.querySelector('.bt-cepat')?.open;
  const kecil = lama?.classList.contains('bt-kecil');
  lama?.remove();
  wadah.innerHTML = html;
  const cepat = wadah.querySelector('.bt-cepat');
  if (cepat && terbuka) cepat.open = true;
  if (kecil && tema.sahabat.mode==='melayang') kecilkan(wadah.querySelector('[data-comp="kecil"]'),true);
  tempatSahabat(tema);
  const inputBaru = wadah.querySelector('#bh-sahabat-input');
  if (inputBaru) {
    const id = inputBaru.dataset.pemilik;
    inputBaru.value = draf.get(id) || '';
    draf.delete(id);
    if (mengetik && id===inputLama.dataset.pemilik) {
      inputBaru.focus({preventScroll:true});
      inputBaru.setSelectionRange(inputLama.selectionStart,inputLama.selectionEnd);
    }
  }
}

/* Ganti ke karakter berikutnya dalam daftar karakter (Quick Switcher 1-ketuk di Beranda). */
export function putarKarakterBeranda() {
  const daftar = daftarKarakter();
  if (daftar.length < 2) return karakterAktif();
  const aktif = karakterAktif();
  const idx = daftar.findIndex(k => k.id === aktif.id);
  const berikut = daftar[(idx + 1) % daftar.length];
  const terpilih = pilihKarakter(berikut.id);
  pilihSesiUntukKarakter(terpilih.id);
  bersihkanKvCacheLokal();
  return terpilih;
}

function kecilkan(btn,kecil) {
  btn.parentElement.classList.toggle('bt-kecil',kecil);
  if (btn.isConnected) pantauSahabat(btn.parentElement);
  btn.textContent = kecil?'✦':'−';
  btn.setAttribute('aria-label',tr(kecil?'Perbesar':'Kecilkan'));
}
let sudahPasang = false;

export function pasangSahabatBeranda() {
  if (sudahPasang) return;
  sudahPasang = true;
  document.addEventListener('error',e=>{
    const img = e.target;
    if (!img.matches?.('#bh-sahabat-card .bt-asli img')) return;
    img.closest('.bt-asli').classList.remove('bt-asli');
    img.src = 'asisten/aset/maou-avatar.jpg';
  },true);
  document.addEventListener('bh-tugas-tuntas',rayakanSahabat);
  const akhiri = e => {
    if (e.animationName==='bt-perayaan') e.target.closest('#bh-sahabat-card')?.classList.remove('bt-rayakan');
  };
  document.addEventListener('animationend',akhiri);
  document.addEventListener('animationcancel',akhiri);

  document.addEventListener('click', e => {
    const el = e.target.closest?.('[data-comp]');
    if (!el || cur !== 'home') return;
    const aksi = el.dataset.comp;
    if (aksi==='nanti' || aksi==='tutup') {
      if (!jedaSaran(aksi)) return toast(tr('Pengaturan gagal disimpan'));
      segarkanSahabatDOM();
      document.querySelector('#bh-sahabat-card .bt-sapa')?.focus({preventScroll:true});
      toast(tr(aksi==='nanti'?'Saran dijeda 30 menit':'Saran disembunyikan sampai besok'));
      return;
    }
    if (aksi==='fokus') {
      const f = ambilStatusFokus();
      if (!tenangLokal(perilaku(),new Date()) && !f.berjalan && f.mode==='fokus' && !jamTenang()) toggleMulaiFokus();
      return;
    }
    if (aksi==='musik') return go('musik');
    if (aksi==='agenda' || aksi==='tugas') {
      const id = aksi==='agenda'?'u-kal':'u-task';
      const fitur = daftarFitur().find(x=>x.id===id);
      return fitur ? fitur.jalan() : go('task');
    }
    if (aksi === 'pindah') {
      if (!ubahTemaBeranda(t=>{ t.sahabat.kiri = !t.sahabat.kiri; })) toast(tr('Pengaturan gagal disimpan'));
      return;
    }
    if (aksi === 'kecil') return kecilkan(el,!el.parentElement.classList.contains('bt-kecil'));
    if (aksi === 'buka') {
      go('asisten');
      return;
    }
    if (aksi === 'ganti-kar') {
      const baru = putarKarakterBeranda();
      segarkanSahabatDOM();
      toast(tr('Sahabat aktif: {nama}', { nama: baru.nama }));
      return;
    }
    if (aksi === 'cepat') {
      const teks = String(el.dataset.teks || '').trim();
      if (teks) bukaAsistenDenganPesan(teks, { karakterId: karakterAktif().id });
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target;
    if (!form || form.id !== 'bh-sahabat-form' || cur !== 'home') return;
    e.preventDefault();
    const inp = document.getElementById('bh-sahabat-input');
    if (inp?.dataset.pemilik!==karakterAktif().id) return segarkanSahabatDOM();
    const teks = String(inp?.value || '').trim();
    if (!teks) {
      go('asisten');
      return;
    }
    inp.value = '';
    bukaAsistenDenganPesan(teks, { karakterId: karakterAktif().id });
  });
}
