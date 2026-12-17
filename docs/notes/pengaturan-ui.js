import { pantauProses } from '../core/proses.js?v=20261216024527';
/* Halaman Pengaturan + Data Masuk-Keluar (Ekspor/Impor/Cadangan/Sinkronisasi).
   Diekstrak dari docs/notes/index.js (Gelombang 2); modul berat (data-io.js,
   fitur-lanjutan-ui.js, sinkronisasi-ui.js) dimuat on-demand lewat lazy-loader. */

import { cur, go } from '../core/router.js?v=20261216024527';
import { state, sinkronWelcome } from '../core/store.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { pakaiRuang, ukuranTerbaca } from '../core/blobs.js?v=20261216024527';
import { labelMode, toggle as toggleTema, setAk } from '../core/theme.js?v=20261216024527';
import { t as tr, setBahasa, bahasaSekarang, terjemahStatis } from '../core/i18n.js?v=20261216024527';
import { BISA_SEMBUNYI, MAKS_SEMATAN, prefs, tersembunyi, tersemat, toggleTampil, toggleSematan, setGetar } from './bar/prefs.js?v=20261216024527';
import { renderBar as gambarBar } from './bar/render.js?v=20261216024527';
import { bukaJendelaLog, setLogAktif, logAktif } from './log-ketik.js?v=20261216024527';
import { aturPasangan } from './editor/pasangan.js?v=20261216024527';
import { aturModeTempel } from './editor/tempel-mode.js?v=20261216024527';
import { aturSaranTugas } from './editor/auto-tugas.js?v=20261216024527';
import { aturMutu, opsiMutu } from './mutu-gambar.js?v=20261216024527';
import { muatMutuGambar } from './views/misc.js?v=20261216024527';
import { openPop, closeAll } from './menus/pop.js?v=20261216024527';
import { punyaKunci, terlihat as catatanTerlihat, setPengaturanAutoLock, pengaturanAutoLock } from './kunci.js?v=20261216024527';
import { bukaPemeriksaanVault, bukaPusatLampiran } from './vault-tools-ui.js?v=20261216024527';
import { namaBerkasAman, unduh } from './berkas-unduh.js?v=20261216024527';
import { muatDataIo, muatFiturLanjutan, muatSinkronisasi } from './lazy-loader.js?v=20261216024527';
import { versiLokal } from '../core/pembaruan.js?v=20261216024527';

/* Halaman Pengaturan: daftar kontrol bar + saklar getar + ruang terpakai. */
export function isiPengaturan() {
  const box = document.getElementById('bar-prefs');
  if (box) {
    box.innerHTML = BISA_SEMBUNYI.map(x => {
      const k = x.g || x.m;
      const on = !tersembunyi(k);
      const semat = tersemat(k);
      const lbl = tr(semat ? 'Lepas sematan' : 'Sematkan di bar');
      return `<div class="row"><div class="row-b"><div class="row-t">${tr(x.nama)}</div></div>
        <button type="button" class="pinx${semat ? ' on' : ''}" data-sematan="${k}"
          aria-pressed="${semat}" aria-label="${lbl}" title="${lbl}"${!on && !semat ? ' disabled' : ''}>
          <svg class="ico"><use href="#i-pin"/></svg></button>
        <button class="sw${on ? ' on' : ''}" data-bar="${k}" role="switch"
          aria-checked="${on}"><span></span></button></div>`;
    }).join('');
  }
  const sg = document.querySelector('[data-getar]');
  if (sg) sg.classList.toggle('on', prefs.getar);

  const temaSt = document.getElementById('tema-st');
  if (temaSt) temaSt.textContent = labelMode();

  const versiEl = document.getElementById('pmb-versi-kini');
  if (versiEl) {
    versiLokal().then(v => {
      if (versiEl.isConnected) versiEl.textContent = v ? `${tr('Versi')} ${v}` : tr('Versi web');
    }).catch(() => {});
  }

  const ruang = document.getElementById('ruang');
  if (ruang) {
    const n = state.notes.length;
    pakaiRuang().then(({ pakai }) => {
      ruang.textContent = `${tr('{n} catatan', { n })} · ${pakai ? ukuranTerbaca(pakai) + ' ' + tr('terpakai') : tr('ukuran tak diketahui')}`;
    });
  }
}

/* ════════ DATA MASUK-KELUAR (lazy data-io.js) ════════ */
let imporTertunda = null;
let _sinkronDimuat = false;

async function eksporMdCatatanSekarang() {
  const n = state.notes.find(x => x.id === state.openId);
  if (!n) return;
  const { markdownDariCatatan } = await muatDataIo();
  const teks = markdownDariCatatan(n);
  unduh(`${namaBerkasAman(n.title)}.md`, teks, 'text/markdown');
  toast(`${tr('Ekspor .md')}: ${namaBerkasAman(n.title)}.md`);
}

function pilihBerkasImpor() {
  const inp = document.getElementById('impor-in');
  if (inp) inp.click();
}

async function prosesBerkasImpor(berkas) {
  const nama = berkas.name || 'berkas';
  try {
    const { siapImpor, markdownDariCatatan } = await muatDataIo();
    let ringkas;
    if (/\.zip$/i.test(nama)) {
      const buf = new Uint8Array(await berkas.arrayBuffer());
      ringkas = await siapImpor(nama, '', buf);
    } else {
      const teks = await berkas.text();
      ringkas = await siapImpor(nama, teks, null);
    }
    imporTertunda = ringkas;
    const jml = ringkas.catatan.length;
    const konflikJson = ringkas.jenis === 'json' ? ringkas.catatan.filter(n => state.notes.some(x => x.id === n.id &&
      JSON.stringify({title:x.title,blocks:x.blocks,tags:x.tags,deletedAt:x.deletedAt}) !== JSON.stringify({title:n.title,blocks:n.blocks,tags:n.tags,deletedAt:n.deletedAt}))) : [];
    const baruJsonNotes = ringkas.jenis === 'json' ? ringkas.catatan.filter(n => !state.notes.some(x => x.id === n.id)) : [];
    const baruJson = baruJsonNotes.length;
    const detil = ringkas.jenis === 'json'
      ? `${tr('{n} catatan', { n: ringkas.catatan.length })} · ${tr('{n} catatan baru',{n:baruJson})} · ${tr('{n} konflik yang perlu ditinjau',{n:konflikJson.length})}` +
        (ringkas.jumlahBlob ? ` + ${ringkas.jumlahBlob} ${tr('lampiran dalam cadangan')}` : '')
      : `${tr('{n} catatan', { n: ringkas.catatan.length })}`;
    const konflikVault = ringkas.catatan.flatMap(n => {
      const local = state.notes.find(x => x.id === n.id);
      if (!local) return [];
      const beda = ringkas.jenis === 'md'
        ? markdownDariCatatan(local) !== markdownDariCatatan(n)
        : JSON.stringify({ title:local.title, blocks:local.blocks, tags:local.tags, deletedAt:local.deletedAt }) !== JSON.stringify({ title:n.title, blocks:n.blocks, tags:n.tags, deletedAt:n.deletedAt });
      return beda ? [{ n, local }] : [];
    });
    const uiBaru = baruJson ? `<div class="n9-conflicts"><b>${tr('Catatan baru yang akan ditambahkan')}</b><ul>${baruJsonNotes.slice(0,20).map(n=>`<li>${esc(n.title||tr('Tanpa judul'))}</li>`).join('')}</ul>${baruJsonNotes.length>20?`<small>${tr('dan {n} lainnya',{n:baruJsonNotes.length-20})}</small>`:''}</div>` : '';
    const tombol = ringkas.jenis === 'json'
      ? `<button class="btn btn-sec" style="flex:1" data-impor-batal>${tr('Batal')}</button>
         <button class="btn btn-sec" style="flex:1" data-impor-terapkan="gabung">${tr('Gabungkan pilihan')}</button>
         <button class="btn btn-pri" style="flex:1" data-impor-terapkan="timpa">${tr('Timpa semua')}</button>`
      : `<button class="btn btn-sec" style="flex:1" data-impor-batal>${tr('Batal')}</button>
         <button class="btn btn-pri" style="flex:1" data-impor-terapkan="gabung">Impor ${jml}</button>`;
    const uiKonflik = konflikVault.length ? `<div class="n9-conflicts"><b>${tr('Konflik Vault — pilih tindakan untuk tiap note')}</b>${konflikVault.map(({n,local})=>{
      const privat = punyaKunci(local) && !catatanTerlihat(local);
      const judulLokal = privat ? tr('Catatan terkunci') : (local.title||tr('Tanpa judul'));
      const judulBerkas = privat ? tr('Versi dalam berkas cadangan') : (n.title||tr('Tanpa judul'));
      return `<label>${esc(judulLokal)}<select aria-label="${tr('Pilihan konflik untuk')} ${esc(judulLokal)}" data-backup-resolution="${esc(n.id)}"><option value="lokal">${tr('Pertahankan versi lokal')}</option><option value="impor">${tr('Gunakan versi berkas')}</option></select><small>${tr('Berkas')}: ${esc(judulBerkas)}</small></label>`;
    }).join('')}</div>` : '';
    openPop(`<section class="rn-modal-box" role="dialog" aria-modal="true" aria-labelledby="impor-preview-title" tabindex="-1" style="max-width:600px;max-height:82vh;overflow:auto">
      <h2 class="rn-modal-title" id="impor-preview-title">${tr('Impor')}: ${esc(nama)}</h2>
      <p class="pop-note">${detil}.${ringkas.jenis === 'json' ? tr(' Gabung = sisip & perbarui; Timpa semua = kembalikan persis cadangan.') : tr(' Impor berulang dikenali lewat ID Vault. Perbedaan ditampilkan dan harus dipilih eksplisit.')}</p>
      ${uiBaru}${uiKonflik}<div style="display:flex;gap:8px;padding:2px 10px 10px">${tombol}</div></section>`);
    document.querySelector('#pop [role="dialog"]')?.focus();
  } catch (e) {
    toast(e && e.message ? e.message : tr('Impor gagal'));
  }
}

async function terapkanImporTertunda(mode, resolutions = {}) {
  const r = imporTertunda;
  imporTertunda = null;
  if (!r) return;
  try {
    const { terapkanImpor } = await muatDataIo();
    const h = await pantauProses('impor',()=>terapkanImpor(r, mode, resolutions));
    if (h.conflicts?.length) { toast(tr('Pilih tindakan eksplisit untuk setiap konflik Vault.')); return; }
    toast(mode === 'timpa' && r.jenis === 'json'
      ? `${tr('Cadangan dipulihkan')}: ${tr('{n} catatan', { n: h.catatan })}, ${h.dipulihkan} ${tr('lampiran')}`
      : r.jenis === 'json'
        ? `${tr('Impor JSON selesai')}: ${tr('{n} ditambahkan',{n:h.ditambah||0})}, ${tr('{n} diperbarui',{n:h.diganti||0})}, ${tr('{n} lokal dipertahankan',{n:h.dipertahankan||0})}`
        : `${tr('Impor markdown')} ${tr('selesai')}: ${h.baru || h.catatan} ${tr('catatan')}${h.dipulihkan ? ', ' + h.dipulihkan + ' ' + tr('lampiran') : ''}`);
    go(cur || 'notes');
  } catch (e) {
    toast(tr('Impor gagal') + ': ' + (e && e.message ? e.message : e));
  }
}

export function bindPengaturanDanData() {
  /* ganti bahasa, mode tempel, & auto-lock */
  document.addEventListener('change', async e => {
    const mt = e.target.closest('[data-tempel-mode]');
    if (mt) { aturModeTempel(mt.value); return; }

    const al = e.target.closest('[data-autolock-menit]');
    if (al) {
      const baru = setPengaturanAutoLock({ menit: Number(al.value) });
      toast(baru.menit ? tr('Kunci otomatis: {n} menit', { n: baru.menit }) : tr('Kunci otomatis dimatikan'));
      return;
    }

    const inp = e.target.closest ? e.target.closest('#impor-in') : null;
    if (inp && inp.files && inp.files[0]) {
      const f = inp.files[0];
      inp.value = '';
      prosesBerkasImpor(f);
      return;
    }

    const lb = e.target.closest('[data-bahasa]');
    if (!lb) return;
    lb.disabled = true;
    let berhasil = false;
    try { berhasil = await setBahasa(lb.value); } finally { lb.disabled = false; }
    if (!berhasil) {
      lb.value = bahasaSekarang();
      return;
    }
    terjemahStatis(document);
    sinkronWelcome();
    gambarBar();
    if (cur !== 'editor') go(cur);
  });

  /* kontrol Pengaturan + Data Masuk-Keluar */
  document.addEventListener('click', e => {
    const sm = e.target.closest('[data-sematan]');
    if (sm) {
      if (toggleSematan(sm.dataset.sematan) === 'penuh')
        toast(tr('Maksimal {n} alat disematkan — lepas salah satu dulu.', { n: MAKS_SEMATAN }));
      isiPengaturan();
      gambarBar();
      return;
    }
    const sb = e.target.closest('[data-bar]');
    if (sb) {
      toggleTampil(sb.dataset.bar);
      sb.classList.toggle('on');
      sb.setAttribute('aria-checked', sb.classList.contains('on'));
      gambarBar();
      return;
    }
    const sg = e.target.closest('[data-getar]');
    if (sg) {
      setGetar(!prefs.getar);
      sg.classList.toggle('on', prefs.getar);
      return;
    }
    const lk = e.target.closest('[data-log-ketik]');
    if (lk) {
      const on = !logAktif();
      setLogAktif(on);
      lk.classList.toggle('on', on);
      lk.setAttribute('aria-checked', String(on));
      return;
    }
    if (e.target.closest('[data-log-lihat]')) { bukaJendelaLog(); return; }
    const st = e.target.closest('[data-saran-tugas]');
    if (st) {
      const aktif = !st.classList.contains('on');
      aturSaranTugas(aktif);
      st.classList.toggle('on', aktif);
      st.setAttribute('aria-checked', String(aktif));
      return;
    }
    const alp = e.target.closest('[data-autolock-pindah]');
    if (alp) {
      const on = !pengaturanAutoLock().saatPindah;
      setPengaturanAutoLock({ saatPindah: on });
      alp.classList.toggle('on', on);
      alp.setAttribute('aria-checked', String(on));
      return;
    }
    const ap = e.target.closest('[data-pasangan]');
    if (ap) {
      const aktif = !ap.classList.contains('on');
      if (aturPasangan(ap.dataset.pasangan, aktif)) {
        ap.classList.toggle('on', aktif);
        ap.setAttribute('aria-checked', String(aktif));
      }
      return;
    }
    const tt = e.target.closest('[data-toggle-tema]');
    if (tt) {
      toggleTema();
      const s = document.getElementById('tema-st');
      if (s) s.textContent = labelMode();
      return;
    }
    const mu = e.target.closest('[data-mutu]');
    if (mu) {
      aturMutu(mu.dataset.mutu);
      muatMutuGambar();
      toast(tr('Mutu gambar') + ': ' + tr(opsiMutu().nama));
      return;
    }
    const ak = e.target.closest('[data-ak]');
    if (ak) {
      setAk(ak.dataset.ak || null);
      document.querySelectorAll('[data-ak]')
        .forEach(b => b.classList.toggle('on', (b.dataset.ak || '') === (ak.dataset.ak || '')));
      return;
    }

    /* Cadangan terenkripsi (lazy) */
    if (e.target.closest('[data-cad-enkrip]')) {
      muatFiturLanjutan().then(m => m.bukaCadanganTerenkripsiDialog());
      return;
    }
    if (e.target.closest('[data-cad-pulih]')) {
      muatFiturLanjutan().then(m => m.pilihCadanganTerenkripsiUntukPulih());
      return;
    }

    /* Sinkronisasi WebDAV (lazy pada ketukan pertama; setelah dimuat bindSinkronisasi mengambil alih) */
    if (!_sinkronDimuat && e.target.closest('[data-sinkronisasi]')) {
      _sinkronDimuat = true;
      muatSinkronisasi().then(m => {
        if (typeof m.bukaFormSinkronisasi === 'function') m.bukaFormSinkronisasi();
      });
      return;
    }

    if (e.target.closest('[data-vault-terpadu]')) {
      import('../core/vault-terpadu.js?v=20261216024527').then(m => m.bukaModalVaultTerpadu());
      return;
    }
    if (e.target.closest('[data-storage-health]')) {
      import('../core/vault-terpadu.js?v=20261216024527').then(m => m.bukaModalKesehatanPenyimpanan());
      return;
    }
    if (e.target.closest('[data-vault-health]')) { bukaPemeriksaanVault(); return; }
    if (e.target.closest('[data-attachment-center]')) { bukaPusatLampiran(); return; }

    const dash = e.target.closest('[data-dashboard-open]');
    if (dash) { e.preventDefault(); go('dashboard'); return; }
    const nx = e.target.closest('[data-note-act="ekspor"]');
    if (nx) { closeAll(); eksporMdCatatanSekarang(); return; }

    const eks = e.target.closest('[data-ekspor]');
    if (eks) {
      const jenis = eks.dataset.ekspor;
      muatDataIo().then(m => {
        if (jenis === 'json') {
          pantauProses('cadangan',()=>m.cadanganJson().then(({ nama, teks }) => {
            unduh(nama, teks, 'application/json');
            toast(`${tr('Cadangan diunduh')}: ${nama}`);
          })).catch(() => toast(tr('Ekspor JSON gagal')));
        } else {
          pantauProses('ekspor',()=>m.eksporVaultMarkdown().then(({ nama, entri, catatan }) => {
            if (!catatan) { toast(tr('Tidak ada catatan untuk diekspor')); return false; }
            unduh(nama, m.buatZip(entri), 'application/zip');
            toast(`${tr('{n} catatan', { n: catatan })} → ${nama}`);
          })).catch(() => toast(tr('Ekspor Markdown gagal')));
        }
      });
      return;
    }
    const ip = e.target.closest('[data-impor]');
    if (ip) { pilihBerkasImpor(); return; }
    const tb = e.target.closest('[data-impor-batal]');
    if (tb) { closeAll(); imporTertunda = null; return; }
    const it = e.target.closest('[data-impor-terapkan]');
    if (it) {
      const resolutions = Object.fromEntries(
        [...document.querySelectorAll('[data-n9-resolution],[data-backup-resolution]')]
          .map(x => [x.dataset.n9Resolution || x.dataset.backupResolution, x.value])
      );
      closeAll();
      terapkanImporTertunda(it.dataset.imporTerapkan, resolutions);
    }
  });
}
