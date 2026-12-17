import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { cur } from '../core/router.js?v=20261216024527';

// Hanya ID perangkat. Tidak menyalin judul, URI, blob atau antrean ke tema.
const kunci = jenis => `hara.beranda.tautan-${jenis}.v1`;
export function bacaTujuanMedia(jenis) {
  try { return localStorage.getItem(kunci(jenis)) || ''; } catch { return ''; }
}

const jenisFitur = new Map([['u-music','playlist'],['u-rekaman','rekaman'],
  ['u-foto','foto'], ['u-pixel','pixel'], ['u-zine','zine'],
  ['u-renamer','renamer'], ['u-ritme','ritme']]);
export async function bukaTujuanMedia(fitur, berlaku = () => cur === 'home', tujuan) {
  const jenis = jenisFitur.get(fitur.id);
  const id = tujuan ?? (jenis && bacaTujuanMedia(jenis));
  if (!id) return fitur.jalan();
  try {
    if (jenis === 'renamer' || jenis === 'ritme') {
      const layar = jenis === 'renamer' ? await import('../renamer/index.js?v=20261216024527')
        : await import('../ritme/layar.js?v=20261216024527');
      if (!berlaku()) return;
      if (!layar.siapkanPintasan(id)) toast(t('Tujuan pintasan tidak tersedia'));
      return fitur.jalan();
    }
    if (jenis === 'foto') {
      const layar = await import('../foto/layar.js?v=20261216024527');
      if (!berlaku()) return;
      fitur.jalan();
      return await layar.bukaProyekFoto(id);
    }
    if (jenis === 'pixel') {
      const layar = await import('../pixel/layar.js?v=20261216024527');
      if (!berlaku()) return;
      layar.antreBukaProyekPiksel(id);
      return fitur.jalan();
    }
    if (jenis === 'zine') {
      const layar = await import('../zine/layar.js?v=20261216024527');
      const target = (await daftarZine()).find(x => x.id === id);
      if (!berlaku()) return;
      if (target) layar.pilihProyekZine(target);
      else toast(t('Tujuan pintasan tidak tersedia'));
      return fitur.jalan();
    }
    if (jenis === 'playlist') {
      const layar = await import('../musik/daftar-layar.js?v=20261216024527');
      if (!berlaku()) return;
      return layar.bukaPintasanDaftar(id);
    }
    const layar = await import('../rekaman/layar.js?v=20261216024527');
    if (!berlaku()) return;
    return await layar.bukaPintasanRekaman(id);
  } catch {
    if (!berlaku()) return;
    toast(t('Tujuan pintasan tidak tersedia'));
    fitur.jalan();
  }
}

async function daftarZine() {
  const db = await import('../zine/simpan.js?v=20261216024527');
  return db.daftarProyekZineAsync();
}

export async function daftarMedia(jenis) {
  if (jenis === 'renamer') {
    const modul = await import('../renamer/index.js?v=20261216024527');
    return modul.daftarPresetPintasan();
  }
  if (jenis === 'ritme') {
    const { SLOT_WAKTU } = await import('../ritme/fitur-b1.js?v=20261216024527');
    return SLOT_WAKTU.filter(x => x.id !== 'kapan').map(x => ({id:x.id,nama:t(x.label)}));
  }
  if (jenis === 'zine') return (await daftarZine()).map(({id,judul}) => ({id,nama:judul}));
  if (jenis === 'foto' || jenis === 'pixel') {
    const db = jenis === 'foto' ? await import('../foto/simpan.js?v=20261216024527')
      : await import('../pixel/simpan.js?v=20261216024527');
    return (await db.daftarProyek({buatStarter:false})).map(({id,nama}) => ({id,nama:nama || t('Tanpa judul')}));
  }
  if (jenis === 'playlist') {
    const { semuaDaftar } = await import('../musik/daftar.js?v=20261216024527');
    return semuaDaftar().map(({id,nama}) => ({id,nama}));
  }
  const { daftarRekaman } = await import('../rekaman/simpan.js?v=20261216024527');
  return (await daftarRekaman()).map(({id,judul}) => ({id,nama:judul}));
}

export function pasangPemilihMedia(bg) {
  bg.addEventListener('toggle', async e => {
    const panel = e.target;
    const jenis = panel.dataset?.tautanMedia;
    if (!jenis) return;
    const isi = panel.querySelector('.bh-tautan-isi');
    isi.replaceChildren();
    if (!panel.open) return;
    const status = document.createElement('small');
    status.setAttribute('role','status');
    status.textContent = t('Memuat…');
    let aktif = bacaTujuanMedia(jenis);
    function tombol(id, nama) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = nama;
      btn.setAttribute('aria-pressed', String(aktif === id));
      btn.onclick = () => {
        try {
          if (id) localStorage.setItem(kunci(jenis),id);
          else localStorage.removeItem(kunci(jenis));
        } catch { status.textContent = t('Pengaturan gagal disimpan'); return; }
        aktif = id;
        isi.querySelectorAll('[aria-pressed]').forEach(b => b.setAttribute('aria-pressed',String(b === btn)));
        status.textContent = t('Pintasan diperbarui');
      };
      return btn;
    }
    isi.append(tombol('',t('Bawaan')),status);
    let daftar;
    try { daftar = await daftarMedia(jenis); }
    catch { status.textContent = t('Tujuan pintasan tidak tersedia'); return; }
    if (!status.isConnected || !panel.open) return;
    const cari = document.createElement('input');
    cari.type = 'search';
    cari.className = 'bh-sh-in';
    cari.placeholder = t('Cari berdasarkan nama');
    cari.setAttribute('aria-label',cari.placeholder);
    const hasil = document.createElement('div');
    hasil.className = 'bh-tautan-daftar';
    const berikut = document.createElement('button');
    berikut.type = 'button';
    berikut.textContent = t('Tampilkan lebih banyak');
    let batas = 40;
    const index = daftar.findIndex(x => x.id === aktif);
    if (index > 0) daftar.unshift(...daftar.splice(index,1));
    function render() {
      const q = cari.value.trim().toLowerCase();
      const cocok = daftar.filter(x => x.nama.toLowerCase().includes(q));
      hasil.replaceChildren(...cocok.slice(0,batas).map(x => tombol(x.id,x.nama)));
      berikut.hidden = cocok.length <= batas;
      status.textContent = `${Math.min(batas,cocok.length)} / ${cocok.length}`;
    }
    cari.oninput = () => { batas = 40; hasil.scrollTop = 0; render(); };
    berikut.onclick = () => { batas += 40; render(); hasil.children[batas-40]?.focus(); };
    isi.append(cari,hasil,berikut,status);
    render();
    if (aktif && index < 0) status.textContent = t('Tujuan pintasan tidak tersedia');
    else if (!daftar.length) status.textContent = t('Belum ada pilihan tersimpan');
  },true);
}
