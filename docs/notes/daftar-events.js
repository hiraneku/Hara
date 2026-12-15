/* Delegasi interaksi daftar catatan, pencarian, templat (lazy), sampah,
   dan layar Tugas / Kalender. Diekstrak dari docs/notes/index.js (Gelombang 2). */

import { cur, go } from '../core/router.js?v=20261215050408';
import { toast } from '../core/toast.js?v=20261215050408';
import { t as tr } from '../core/i18n.js?v=20261215050408';
import { pasangMuatLebih, tambahBatasDaftar, setKueriDaftar, renderIsiDaftarNotes, toggleTodoDaftar } from './views/list.js?v=20261215050408';
import { pasangDaftarVirtual } from './daftar-virtual.js?v=20261215050408';
import { renderHasilCari, daftarTagHtml, setSaringTag, setKueriCari, toggleOperatorKueri } from './views/misc.js?v=20261215050408';
import {
  tundaTodo, geserKalender, unduhIcs, imporIcs, bukaPratinjauImporIcs, bukaDialogEksporIcs, toggleTodoDariDaftar,
  ubahLapisanKalender, ubahTampilanKalender, cariKalender, pilihBulanKalender, pilihTanggalTahun,
  bukaEditAcara, hapusAcaraKalender, simpanAcaraKalender, pindahAcaraKalender, isiPratinjauAcaraCepat,
  simpanBlokJadwal, hapusBlokJadwal, kecualikanKejadianKalender, terapkanTemplatAcara,
} from './views/tugas.js?v=20261215050408';
import { togglePengingatKalender, setPengingatDariKontrol, tanganiAksiBanner } from './kalender-pengingat.js?v=20261215050408';
import { openPop, closeAll } from './menus/pop.js?v=20261215050408';
import { pasangThumbDaftar } from './editor/image.js?v=20261215050408';
import { pulihkanSampah, hapusPermanen, openNote, sematDariList, hapusNoteDariList, arsipNoteId } from './model.js?v=20261215050408';
import { setUrut, menuUrut, namaUrut } from './urut.js?v=20261215050408';
import { bukaJurnalHari, bukaJurnalTanggal, navigasiJurnal } from './harian.js?v=20261215050408';
import {
  setRuangAktif, ruangAktif, tambahRuang, hapusRuang, toggleModeTampilDaftar,
  pohonRuang, ubahNamaRuang, ubahIndukRuang,
} from './ruang.js?v=20261215050408';
import { gantiNamaTagMassal, gabungTagMassal, hapusTagMassal } from './tags.js?v=20261215050408';
import { inputSheet, konfirmasiSheet } from './sheet.js?v=20261215050408';
import { esc } from '../core/dom.js?v=20261215050408';
import { setTag, stt } from './views/data.js?v=20261215050408';
import { simpanRiwayat, hapusRiwayat } from './cari.js?v=20261215050408';
import { lompatKe } from './lompat-tautan.js?v=20261215050408';
import { muatFiturLanjutan, muatStatistik, muatTemplat, muatTanyaVault, muatInboxCerdas, muatKanvasSpasial } from './lazy-loader.js?v=20261215050408';
import { bacaGulir, aturGulir } from '../core/scroll.js?v=20261215050408';

let tambatTpl = null;
let timerYakin = null;

/* P3: tampilkan LANGKAH_DAFTAR baris berikutnya tanpa reset mode pilih/gulir. */
export function muatLebihDaftar() {
  if (cur !== 'notes') return;
  const y = bacaGulir();
  tambahBatasDaftar();
  go('notes', { segar: true, gulir: y });
}

function segarkanSetelahSapuan() {
  const sblm = bacaGulir();
  go(cur === 'notes' || cur === 'arsip' ? cur : 'notes');
  aturGulir(sblm);
}

function segarkanIsiDaftarCepat() {
  const body = document.getElementById('notes-body');
  if (!body) return;
  body.innerHTML = renderIsiDaftarNotes();
  pasangThumbDaftar(body);
  pasangMuatLebih(muatLebihDaftar);
  pasangDaftarVirtual();
}

function bukaMenuKelolaTag(namaTag, anchor) {
  if (!namaTag) return;
  openPop(`
    <div class="pop-h">#${esc(namaTag)}</div>
    <button type="button" class="pop-i" data-tm-aksi="rename" data-tm-tag="${esc(namaTag)}">${esc(tr('Ganti nama tag massal'))}</button>
    <button type="button" class="pop-i" data-tm-aksi="merge" data-tm-tag="${esc(namaTag)}">${esc(tr('Gabung ke tag lain'))}</button>
    <button type="button" class="pop-i" data-tm-aksi="delete" data-tm-tag="${esc(namaTag)}" style="color:var(--danger)">${esc(tr('Hapus tag dari semua catatan'))}</button>
  `, anchor);
  const pop = document.getElementById('pop');
  if (!pop) return;
  const tangani = async e => {
    const b = e.target.closest('[data-tm-aksi]');
    if (!b) return;
    pop.removeEventListener('click', tangani);
    const aksi = b.dataset.tmAksi;
    const tag = b.dataset.tmTag;
    closeAll();
    if (aksi === 'rename') {
      const baru = await inputSheet({
        judul: tr('Ganti nama tag massal'),
        pesan: tr('Mengubah #{tag} (termasuk sub-tag) di semua catatan terbuka.', { tag }),
        nilaiAwal: tag,
        placeholder: 'induk/anak',
        labelOk: tr('Ubah'),
      });
      if (!baru) return;
      const n = gantiNamaTagMassal(tag, baru);
      toast(n ? tr('{n} catatan diperbarui', { n }) : tr('Tidak ada perubahan'));
      if (cur === 'tags') go('tags', { segar: true });
    } else if (aksi === 'merge') {
      const tujuan = await inputSheet({
        judul: tr('Gabung tag'),
        pesan: tr('Masukkan nama tag tujuan untuk menggabungkan #{tag}.', { tag }),
        placeholder: 'tag-tujuan',
        labelOk: tr('Gabung'),
      });
      if (!tujuan) return;
      const n = gabungTagMassal(tag, tujuan);
      toast(n ? tr('{n} catatan digabungkan', { n }) : tr('Tidak ada perubahan'));
      if (cur === 'tags') go('tags', { segar: true });
    } else if (aksi === 'delete') {
      const ok = await konfirmasiSheet({
        judul: tr('Hapus tag massal'),
        pesan: tr('Hapus #{tag} dari semua catatan terbuka? Isi teks lain tidak ikut terhapus.', { tag }),
        labelOk: tr('Hapus'),
        bahaya: true,
      });
      if (!ok) return;
      const n = hapusTagMassal(tag, true);
      toast(n ? tr('Tag dihapus dari {n} catatan', { n }) : tr('Tidak ada perubahan'));
      if (cur === 'tags') go('tags', { segar: true });
    }
  };
  pop.addEventListener('click', tangani);
}

function bukaPengelolaRuang() {
  const daftar = pohonRuang();
  const opsiInduk = (kecualiId, pilihId) => {
    const o = [`<option value="">${esc(tr('(Akar — tanpa induk)'))}</option>`];
    for (const r of daftar) {
      if (r.id === kecualiId) continue;
      o.push(`<option value="${esc(r.id)}"${r.id === pilihId ? ' selected' : ''}>${esc(r.jalur)}</option>`);
    }
    return o.join('');
  };
  const isi = daftar.length
    ? daftar.map(r => `<div class="rg-mgr-row" data-rgm-id="${esc(r.id)}" style="padding-left:${8 + r.kedalaman * 14}px">
        <span class="rg-mgr-nm">${r.kedalaman ? '↳ ' : ''}${esc(r.nama)}</span>
        <select class="rg-mgr-sel" data-rgm-induk="${esc(r.id)}" aria-label="${esc(tr('Induk ruang'))}">${opsiInduk(r.id, r.parentId || '')}</select>
        <button type="button" class="btn btn-sec" data-rgm-ren="${esc(r.id)}" style="height:30px;padding:0 8px;font-size:12px">${esc(tr('Ubah'))}</button>
        <button type="button" class="btn btn-sec" data-rgm-del="${esc(r.id)}" style="height:30px;padding:0 8px;font-size:12px;color:var(--danger)">${esc(tr('Hapus'))}</button>
      </div>`).join('')
    : `<p class="dm-kosong">${esc(tr('Belum ada ruang.'))}</p>`;

  openPop(`<div class="rn-modal-box" style="max-width:540px;max-height:80vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
        <h3 class="rn-modal-title">${esc(tr('Kelola pohon ruang'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <div class="rg-mgr-list">${isi}</div>
    </div>`);
  const pop = document.getElementById('pop');
  if (!pop) return;
  pop.onchange = e => {
    const sel = e.target.closest('[data-rgm-induk]');
    if (!sel) return;
    const ok = ubahIndukRuang(sel.dataset.rgmInduk, sel.value || null);
    if (!ok) toast(tr('Tidak bisa memindahkan ruang ke sub-ruangnya sendiri'));
    else { toast(tr('Struktur ruang diperbarui')); go('notes'); }
    bukaPengelolaRuang();
  };
  pop.onclick = async e => {
    const ren = e.target.closest('[data-rgm-ren]');
    if (ren) {
      const id = ren.dataset.rgmRen;
      const lama = daftar.find(x => x.id === id);
      closeAll();
      const baru = await inputSheet({
        judul: tr('Ganti nama ruang'),
        nilaiAwal: lama ? lama.nama : '',
        labelOk: tr('Simpan'),
      });
      if (baru && ubahNamaRuang(id, baru)) {
        toast(tr('Nama ruang diperbarui'));
        go('notes');
      }
      return;
    }
    const del = e.target.closest('[data-rgm-del]');
    if (del) {
      hapusRuang(del.dataset.rgmDel);
      toast(tr('Ruang dihapus (catatan tetap aman)'));
      go('notes');
      bukaPengelolaRuang();
    }
  };
}

function hapusDuaKetuk(b) {
  if (b.classList.contains('yakin')) { hapusPermanen(b.dataset.putus); return; }
  b.classList.add('yakin');
  b.textContent = tr('Yakin?');
  clearTimeout(timerYakin);
  timerYakin = setTimeout(() => {
    document.querySelectorAll('[data-putus].yakin').forEach(x => {
      x.classList.remove('yakin');
      x.textContent = tr('Hapus');
    });
  }, 3500);
}

export function bindDaftarDanKalender() {
  /* templat dari lembar + baru (lazy templat.js) */
  document.addEventListener('click', e => {
    if (e.target.closest('[data-buka-tanya-vault]')) {
      muatTanyaVault().then(m => m.bukaTanyaVault());
      return;
    }
    if (e.target.closest('[data-buka-tangkap]')) {
      muatInboxCerdas().then(m => m.bukaTangkapCepat());
      return;
    }
    if (e.target.closest('[data-buka-inbox]')) {
      muatInboxCerdas().then(m => m.bukaTriageInbox());
      return;
    }
    if (e.target.closest('[data-buka-kanvas]')) {
      muatKanvasSpasial().then(m => m.bukaKanvasSpasial());
      return;
    }
    const t = e.target.closest('[data-new="tpl"]');
    if (t) {
      e.stopImmediatePropagation();
      closeAll();
      const fab = document.getElementById('fab');
      tambatTpl = fab;
      muatTemplat().then(m => openPop(m.menuTemplat(), fab || t));
      return;
    }
    const pi = e.target.closest('[data-tpl-id]');
    if (pi) {
      const id = pi.dataset.tplId;
      muatTemplat().then(m => {
        const form = m.formIsianTemplat(id);
        if (form) { openPop(form, null); return; }
        closeAll();
        m.terapkanTemplat(id);
      });
      return;
    }
    const pb = e.target.closest('[data-tpl-buat]');
    if (pb) {
      const id = pb.dataset.tplBuat;
      const isian = {};
      document.querySelectorAll('[data-tpl-isi]').forEach(i => { isian[i.dataset.tplIsi] = i.value; });
      closeAll();
      muatTemplat().then(m => m.terapkanTemplat(id, isian));
      return;
    }
    const pd = e.target.closest('[data-tpl-del]');
    if (pd) {
      const id = pd.dataset.tplDel;
      muatTemplat().then(m => {
        m.hapusTemplat(id);
        if (tambatTpl && tambatTpl.isConnected) openPop(m.menuTemplat(), tambatTpl);
        else closeAll();
      });
      return;
    }

    /* daftar catatan: to-do lipat, pencarian cepat, ruang, tampilan, shortcut */
    const tl = e.target.closest('[data-todo-lipat]');
    if (tl) {
      const buka = toggleTodoDaftar();
      const kartu = tl.closest('[data-todo-kartu]');
      const badan = kartu?.querySelector('.todo-body');
      if (kartu) kartu.classList.toggle('open', buka);
      tl.setAttribute('aria-expanded', buka ? 'true' : 'false');
      if (badan) badan.hidden = !buka;
      return;
    }
    if (e.target.closest('[data-nq-bersih]')) {
      setKueriDaftar('');
      const inp = document.getElementById('notes-q');
      if (inp) { inp.value = ''; inp.focus(); }
      const btnX = document.querySelector('.nq-bar [data-nq-bersih]');
      if (btnX) btnX.hidden = true;
      segarkanIsiDaftarCepat();
      return;
    }
    const ck = e.target.closest('[data-todo-cek]');
    if (ck) {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggleTodoDariDaftar(ck.dataset.todoCek, ck.dataset.todoBid);
      return;
    }
    const rp = e.target.closest('[data-ruang-pilih]');
    if (rp) { setRuangAktif(rp.dataset.ruangPilih || null); go('notes'); return; }
    const rt = e.target.closest('[data-ruang-tambah]');
    if (rt) {
      const ruangInduk = ruangAktif();
      openPop(`
        <div class="pop-h">${ruangInduk ? tr('Buat sub-ruang') : tr('Buat ruang baru')}</div>
        <div style="display:flex;gap:6px;padding:6px 10px 10px">
          <input id="rg-nama-baru" class="pop-in" placeholder="${ruangInduk ? tr('Nama sub-ruang…') : tr('Mis. Kerja, Kuliah, Pribadi')}" maxlength="32">
          <button type="button" class="btn btn-pri" data-ruang-simpan style="height:34px;flex:none">${tr('Buat')}</button>
        </div>`, rt);
      const inp = document.getElementById('rg-nama-baru');
      if (inp) inp.focus();
      return;
    }
    if (e.target.closest('[data-ruang-simpan]')) {
      const inp = document.getElementById('rg-nama-baru');
      const dibuat = tambahRuang(inp ? inp.value : '', ruangAktif());
      if (!dibuat) { toast(tr('Masukkan nama ruang')); return; }
      closeAll();
      setRuangAktif(dibuat.id);
      go('notes');
      toast(`${tr('Ruang dibuat')}: ${dibuat.nama}`);
      return;
    }
    const rh = e.target.closest('[data-ruang-hapus]');
    if (rh) {
      hapusRuang(rh.dataset.ruangHapus);
      go('notes');
      toast(tr('Ruang dihapus (catatan tetap aman)'));
      return;
    }

    /* Pengelola pohon ruang (Gelombang 4): ganti nama, ubah induk, atau hapus ruang */
    if (e.target.closest('[data-ruang-kelola]')) {
      bukaPengelolaRuang();
      return;
    }

    /* Kelola tag massal di halaman Tag (Gelombang 4): ganti nama, gabung, hapus */
    const tk = e.target.closest('[data-tag-kelola]');
    if (tk) {
      e.preventDefault();
      e.stopImmediatePropagation();
      bukaMenuKelolaTag(tk.dataset.tagKelola, tk);
      return;
    }
    if (e.target.closest('[data-tampil-toggle]')) { toggleModeTampilDaftar(); go('notes'); return; }
    if (e.target.closest('[data-buka-db]')) { muatFiturLanjutan().then(m => m.bukaTabelProperti()); return; }
    if (e.target.closest('[data-buka-stat]')) { muatStatistik().then(m => m.bukaStatistik()); return; }

    /* lompat to-do & tunda */
    const td = e.target.closest('[data-todo-lompat]');
    if (td) { lompatKe(td.dataset.todoLompat, td.dataset.todoBid || null); return; }
    const bTunda = e.target.closest('[data-tunda]');
    if (bTunda) { tundaTodo(bTunda.dataset.note, bTunda.dataset.bid, bTunda.dataset.tunda); return; }

    /* Lompat langsung ke blok yang cocok dari hasil pencarian (Gelombang 3) */
    const ob = e.target.closest('[data-open][data-open-bid]');
    if (ob && !e.target.closest('[data-pinx],[data-tag]')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      lompatKe(ob.dataset.open, ob.dataset.openBid);
      return;
    }

    /* jurnal, urut, pin, tag, sampah, sapuan, muat lagi, riwayat cari */
    if (e.target.closest('[data-jurnal-hari]')) { bukaJurnalHari(); return; }
    const ub = e.target.closest('[data-urut-buka]');
    if (ub) { openPop(menuUrut(), ub); return; }
    const us = e.target.closest('[data-urut-set]');
    if (us) {
      closeAll();
      setUrut(us.dataset.urutSet);
      go(cur);
      toast(tr('Diurutkan') + ': ' + tr(namaUrut()));
      return;
    }
    const px = e.target.closest('[data-pinx]');
    if (px) {
      e.preventDefault();
      e.stopImmediatePropagation();
      sematDariList(px.dataset.pinx);
      const sblm = bacaGulir();
      if (cur === 'search') {
        const ci = document.getElementById('cari-in');
        renderHasilCari(ci ? ci.value : '');
      } else {
        go(cur);
        aturGulir(sblm);
      }
      return;
    }
    const tg = e.target.closest('[data-tag], .ed-doc .tg');
    if (tg) {
      const tagEditor = !!e.target.closest('.ed-doc .tg');
      const edKelas = document.querySelector('.ed');
      const modeBaca = edKelas && edKelas.classList.contains('baca');
      if (tagEditor && !modeBaca && !(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      let nama = tg.dataset ? tg.dataset.tag : null;
      if (!nama && tg.textContent) nama = tg.textContent.replace(/^#/, '').trim();
      if (!nama) return;
      setTag(stt.tag === nama ? null : nama);
      go('notes');
      return;
    }
    const tx = e.target.closest('[data-tag-x]');
    if (tx) { e.preventDefault(); setTag(null); go('notes'); return; }

    const ph = e.target.closest('[data-pulih]');
    if (ph) { pulihkanSampah(ph.dataset.pulih); return; }
    const pu = e.target.closest('[data-putus]');
    if (pu) { hapusDuaKetuk(pu); return; }

    const swd = e.target.closest('[data-sw-del]');
    if (swd) { hapusNoteDariList(swd.dataset.swDel); segarkanSetelahSapuan(); return; }
    const swa = e.target.closest('[data-sw-ars]');
    if (swa) { arsipNoteId(swa.dataset.swArs); segarkanSetelahSapuan(); return; }

    if (e.target.closest('[data-muat-tombol]')) { muatLebihDaftar(); return; }

    const cop = e.target.closest('[data-cari-op]');
    if (cop) {
      const ci = document.getElementById('cari-in');
      const baru = toggleOperatorKueri(ci ? ci.value : '', cop.dataset.cariOp);
      if (ci) { ci.value = baru; ci.focus(); }
      setKueriCari(baru);
      const token = new Set(baru.toLowerCase().split(/\s+/).filter(Boolean));
      document.querySelectorAll('[data-cari-op]').forEach(btn => {
        const on = token.has((btn.dataset.cariOp || '').toLowerCase());
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', String(on));
      });
      renderHasilCari(baru);
      return;
    }
    const rx = e.target.closest('[data-cari-riwayat]');
    if (rx) {
      const ci = document.getElementById('cari-in');
      if (ci) ci.value = rx.dataset.cariRiwayat || '';
      simpanRiwayat(rx.dataset.cariRiwayat || '');
      renderHasilCari(rx.dataset.cariRiwayat || '');
      return;
    }
    if (e.target.closest('[data-riwayat-hapus]')) {
      hapusRiwayat();
      renderHasilCari('');
      return;
    }

    /* kalender & tugas */
    if (tanganiAksiBanner(e.target)) return;
    if (e.target.closest('[data-kal-notif-aktif]')) { togglePengingatKalender().then(() => go('task')); return; }
    const kj = e.target.closest('[data-kal-jurnal]');
    if (kj) return bukaJurnalTanggal(new Date(Number(kj.dataset.kalJurnal)));
    const jur = e.target.closest('[data-jur]');
    if (jur) return navigasiJurnal(jur.dataset.jur);
    const mode = e.target.closest('[data-kal-mode]');
    if (mode) return ubahTampilanKalender('mode', mode.dataset.kalMode);
    const bulan = e.target.closest('[data-kal-bulan]');
    if (bulan) return pilihBulanKalender(bulan.dataset.kalBulan);
    const tanggalTahun = e.target.closest('[data-kal-tahun-tanggal]');
    if (tanggalTahun) return pilihTanggalTahun(tanggalTahun.dataset.kalTahunTanggal);
    const hari = e.target.closest('[data-kal-hari]');
    if (hari) return geserKalender('pilih', hari.dataset.kalHari);
    const nav = e.target.closest('[data-kal]');
    if (nav) return geserKalender(nav.dataset.kal);

    const terkait = e.target.closest('[data-kal-catatan]');
    if (terkait) { openNote(terkait.dataset.kalCatatan); return; }
    const templat = e.target.closest('[data-kal-templat]');
    if (templat) {
      const detail = templat.closest('.kal-form-detail');
      if (terapkanTemplatAcara(detail)) detail.querySelector('[name="judul"]')?.focus();
      return;
    }
    const cepat = e.target.closest('[data-kal-cepat-tafsir]');
    if (cepat) { isiPratinjauAcaraCepat(cepat.closest('.kal-form-detail')); return; }
    const skip = e.target.closest('[data-kal-kecualikan]');
    if (skip) { kecualikanKejadianKalender(skip.dataset.kalKecualikan, skip.dataset.kalKejadian); return; }
    const edit = e.target.closest('[data-kal-edit]');
    if (edit) { bukaEditAcara(edit.dataset.kalEdit); return; }
    const hapus = e.target.closest('[data-kal-hapus]');
    if (hapus) { hapusAcaraKalender(hapus.dataset.kalHapus); return; }
    const hapusBlok = e.target.closest('[data-kal-blok-hapus]');
    if (hapusBlok) { hapusBlokJadwal(hapusBlok.dataset.kalBlokHapus); return; }
    if (e.target.closest('[data-kal-batal-edit]')) { bukaEditAcara(''); return; }
    if (e.target.closest('[data-ics-unduh]')) { unduhIcs(); return; }
    if (e.target.closest('[data-ics-selektif]')) { bukaDialogEksporIcs(); return; }
  });

  /* drag-and-drop acara kalender */
  document.addEventListener('dragstart', e => {
    const kartu = e.target.closest('[data-kal-seret]');
    if (!kartu || e.target.closest('.kal-acara-aksi')) { if (kartu) e.preventDefault(); return; }
    e.dataTransfer?.setData('text/plain', kartu.dataset.kalSeret);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragover', e => {
    const target = e.target.closest('[data-kal-drop]');
    if (target) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; target.classList.add('kal-drop-aktif'); }
  });
  document.addEventListener('dragleave', e => e.target.closest('[data-kal-drop]')?.classList.remove('kal-drop-aktif'));
  document.addEventListener('drop', e => {
    const target = e.target.closest('[data-kal-drop]'), id = e.dataTransfer?.getData('text/plain');
    if (target && id) { e.preventDefault(); target.classList.remove('kal-drop-aktif'); pindahAcaraKalender(id, Number(target.dataset.kalDrop)); }
  });

  /* kontrol form kalender, .ics, dan riwayat cari */
  document.addEventListener('change', e => {
    if (e.target && e.target.id === 'cari-in') { simpanRiwayat(e.target.value); return; }
    const f = e.target.closest && e.target.closest('[data-ics-impor]');
    if (f) { bukaPratinjauImporIcs(f.files && f.files[0]); f.value = ''; return; }
    if (e.target.closest('[data-kal-notif-menit],[data-kal-notif-seharian],[data-kal-notif-tenang],[data-kal-notif-mulai],[data-kal-notif-selesai],[data-kal-notif-penting]')) {
      setPengingatDariKontrol(e.target);
      return;
    }
    const layer = e.target.closest('[data-kal-lapisan]');
    if (layer) { ubahLapisanKalender(layer.dataset.kalLapisan, layer.checked); return; }
    if (e.target.matches('[data-kal-sepanjang]')) {
      const waktu = e.target.closest('form')?.querySelector('.kal-waktu');
      if (waktu) {
        waktu.hidden = e.target.checked;
        waktu.querySelectorAll('input').forEach(x => { x.required = !e.target.checked; });
      }
      return;
    }
    const pref = e.target.closest('[data-kal-pref]');
    if (pref) { ubahTampilanKalender(pref.dataset.kalPref, pref.type === 'checkbox' ? pref.checked : pref.value); return; }
    const filter = e.target.closest('[data-kal-filter]');
    if (filter) { ubahTampilanKalender('filter', filter.value); return; }
    const kategori = e.target.closest('[data-kal-kategori]');
    if (kategori) { ubahTampilanKalender('kategori', kategori.value); return; }
    const prio = e.target.closest('[data-kal-prioritas]');
    if (prio) { ubahTampilanKalender('prioritas', prio.value); return; }
    const tagK = e.target.closest('[data-kal-tag]');
    if (tagK) { ubahTampilanKalender('tag', tagK.value); return; }
    const tanggal = e.target.closest('[data-kal-tanggal]');
    if (tanggal && tanggal.value) geserKalender('pilih', new Date(`${tanggal.value}T12:00:00`).getTime());
  });

  document.addEventListener('submit', e => {
    const formCari = e.target.closest('[data-kal-cari-form]');
    if (formCari) { e.preventDefault(); cariKalender(formCari.querySelector('[name="q"]')?.value || ''); return; }
    const formAcara = e.target.closest('[data-kal-acara-form]');
    if (formAcara) { e.preventDefault(); simpanAcaraKalender(formAcara); return; }
    const blok = e.target.closest('[data-kal-blok-form]');
    if (blok) { e.preventDefault(); simpanBlokJadwal(blok); }
  });

  /* input pencarian cepat daftar, pencarian penuh, dan saring tag */
  document.addEventListener('input', e => {
    if (cur === 'notes' && e.target && e.target.id === 'notes-q') {
      const val = e.target.value || '';
      setKueriDaftar(val);
      const btnX = document.querySelector('.nq-bar [data-nq-bersih]');
      if (btnX) btnX.hidden = !val;
      segarkanIsiDaftarCepat();
      return;
    }
    if (cur === 'search' && e.target && e.target.id === 'cari-in') {
      setKueriCari(e.target.value);
      renderHasilCari(e.target.value);
      return;
    }
    if (cur === 'tags' && e.target && e.target.id === 'cari-tag') {
      setSaringTag(e.target.value);
      const w = document.getElementById('tags-daftar');
      if (w) w.innerHTML = daftarTagHtml(e.target.value);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && e.target && e.target.id === 'notes-q' && e.target.value) {
      e.preventDefault();
      e.target.value = '';
      setKueriDaftar('');
      const btnX = document.querySelector('.nq-bar [data-nq-bersih]');
      if (btnX) btnX.hidden = true;
      segarkanIsiDaftarCepat();
      return;
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'cari-in') {
      simpanRiwayat(e.target.value);
      renderHasilCari(e.target.value);
    }
  });
}
