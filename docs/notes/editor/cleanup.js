/* Kebersihan DOM + hitungan huruf/kata + status tombol + autosave. */
import { docEl, sel, curBlock } from './caret.js?v=20261216024527';
import { renumber, pastikanKolomAkhir } from './blocks.js?v=20261216024527';
import { seimbangkanGagangGambar } from '../tata-gambar.js?v=20261216024527';
import { MARKSEL, markActive, pending } from './marks.js?v=20261216024527';
import { state, save, simpanTahan } from '../../core/store.js?v=20261216024527';
import { findNote } from '../model.js?v=20261216024527';
import { domToBlocks, touch, pastikanBlockId, pastikanGandel } from '../note-model.js?v=20261216024527';
import { sinkronTag } from '../tags.js?v=20261216024527';
import { tandaiTautan } from '../wikilink.js?v=20261216024527';
import { tandaiBerubah, flush } from '../../core/autosave.js?v=20261216024527';
import { cur } from '../../core/router.js?v=20261216024527';
import { canUndo, canRedo, record, isReplaying } from './history.js?v=20261216024527';
import { GROUPS } from '../bar/config.js?v=20261216024527';
import { warnaSekarang, warnaPending } from './warna.js?v=20261216024527';
import { sorotSekarang, sorotPending } from './sorotan.js?v=20261216024527';
import { rekamVersiCatatan } from '../ruang.js?v=20261216024527';
import { teksProgresTargetKata } from '../navigasi-fokus.js?v=20261216024527';
import { t as tr, LOKALE } from '../../core/i18n.js?v=20261216024527';

export function cleanup(){
  const d=docEl(); if(!d) return;

  /* ── Buang penanda zero-width warisan ──
     Versi lama menyisipkan U+200B sebagai pijakan caret. Penanda itu ikut
     tersimpan dan merusak spasi saat browser menggabungkan elemen mark
     bersebelahan ("satu dua tiga" jadi "satu duatiga"). Sekarang penanda
     tidak pernah dibuat lagi; sisa yang sudah terlanjur ada dibersihkan
     di sini — kecuali node tempat caret sedang berada, supaya posisi
     mengetik tidak melompat. */
  {
    const s0=sel();
    const anc=s0&&s0.anchorNode;
    const jalan=document.createTreeWalker(d,4,null);
    const buang=[];
    let n;
    while((n=jalan.nextNode())){
      if(n!==anc && n.data && n.data.indexOf('\u200b')>=0) buang.push(n);
    }
    buang.forEach(t=>{ t.data=t.data.replace(/\u200b/g,''); });
  }

  /* ── Ratakan span BERSARANG (font fnt, warna wrn, sorotan wsr) ──
     Span di dalam span membuat "keluar dari bungkus" hanya melepas satu
     lapis, sehingga bungkus LUAR yang lama muncul lagi. Yang paling dalam
     yang berlaku, jadi bungkus luarnya dibuang. */
  ['fnt', 'wrn', 'wsr'].forEach(kls => {
    let putar = 0;
    while (putar++ < 8) {
      const sarang = d.querySelector(`span.${kls} span.${kls}`);
      if (!sarang) break;
      const induk = sarang.parentNode;
      if (!induk || !induk.classList || !induk.classList.contains(kls)) break;
      /* isi induk selain span dalam tetap memakai bungkus induk */
      const sisaTeks = Array.from(induk.childNodes).some(
        n => n !== sarang && (n.textContent || '').replace(/[\u200b\u00a0]/g, '') !== '');
      if (sisaTeks) {
        /* PECAH induk: teks sebelum dan sesudah span dalam masing-masing
           memakai salinan induk (warna/font sama), span dalam di tengahnya.
           Urutan huruf tetap. (Dulu span dalam hanya dipindah ke luar induk,
           sehingga "Aw[xy]al" berubah jadi "Awal[xy]" — teks ikut tertukar.) */
        /* Memindah node yang memuat caret membuat caret jatuh ke titik pelepasan
           (level blok). Karena itu caret dicatat dulu, lalu dipulihkan. */
        const s2 = sel();
        const caretDalam = s2 && s2.rangeCount && s2.isCollapsed && induk.contains(s2.anchorNode);
        const jangkarNode = caretDalam ? s2.anchorNode : null;
        const jangkarOff = caretDalam ? s2.anchorOffset : 0;
        const sebelum = induk.cloneNode(false);
        const sesudah = induk.cloneNode(false);
        let duluDariSarang = true;
        Array.from(induk.childNodes).forEach(n => {
          if (n === sarang) { duluDariSarang = false; return; }
          (duluDariSarang ? sebelum : sesudah).appendChild(n);
        });
        const bagian = [];
        if (sebelum.childNodes.length) bagian.push(sebelum);
        bagian.push(sarang);
        if (sesudah.childNodes.length) bagian.push(sesudah);
        induk.replaceWith(...bagian);
        if (caretDalam && jangkarNode.isConnected && d.contains(jangkarNode)) {
          const rk = document.createRange();
          rk.setStart(jangkarNode, Math.min(jangkarOff, jangkarNode.nodeType === 3 ? jangkarNode.length : jangkarNode.childNodes.length));
          rk.collapse(true);
          s2.removeAllRanges(); s2.addRange(rk);
        }
      } else {
        /* induk cuma membungkus span dalam -> buang induknya */
        induk.replaceWith(sarang);
      }
    }
  });

  /* Span bungkus kosong = sisa pergantian font/warna. Kalau dibiarkan ia
     menumpuk dan caret bisa tersangkut di dalamnya, sehingga pengaturan
     baru tampak tidak berlaku sementara menu menampilkan yang lama. */
  ['fnt', 'wrn', 'wsr'].forEach(kls => {
    Array.from(d.querySelectorAll(`span.${kls}`)).forEach(el=>{
      const s1=sel();
      if(el.textContent.replace(/[\u200b\u00a0]/g,'')==='' &&
         !(s1 && s1.anchorNode && el.contains(s1.anchorNode))) el.remove();
    });
  });
  Object.keys(MARKSEL).forEach(m=>{
    Array.from(d.querySelectorAll(MARKSEL[m])).forEach(e=>{
      if(e.textContent.replace(/[\u200b\u00a0]/g,'')==='' && !e.contains(sel().anchorNode))
        e.remove();
    });
  });
  Array.from(d.children).forEach(b=>{
    if(b.classList.contains('b-div')||b.classList.contains('b-toggle')||b.classList.contains('b-table')||b.classList.contains('b-audio')||b.classList.contains('b-math')||b.classList.contains('b-bmk')||b.classList.contains('b-file')) return;
    /* <br> hasil Shift+Enter adalah baris baru SAH dan dipertahankan —
       hanya blok KOSONG yang tidak boleh menyimpan <br> pengganjal. */
    if(b.textContent.replace(/[\u200b\u00a0]/g,'')!==''){
      /* buang text node kosong sisa penempatan caret */
      const s2=sel(); const anc=s2&&s2.anchorNode;
      Array.from(b.childNodes).forEach(n=>{
        if(n.nodeType===3 && n.data==='' && n!==anc) n.remove();
      });
    }
    if(b.textContent.replace(/[\u200b\u00a0\s]/g,'')==='' && !b.querySelector('img')){
      /* Blok kosong tidak perlu <br> — tingginya dijaga CSS.
         Menyisipkan <br> justru membuat huruf pertama loncat. */
      Array.from(b.querySelectorAll(':scope > br')).forEach(br=>br.remove());
    }
  });
}

/* To-do selesai wajib membawa waktu centang (data-done) supaya panel
   Tugas/Reminder bisa membedakan yang baru selesai. Dipanggil tiap
   refresh; tanpa ini to-do lama yang di-undo lalu dicentang ulang
   tidak tercatat. */
function isiDataDone() {
  const d = docEl();
  if (!d) return;
  Array.from(d.querySelectorAll('.b-todo.done')).forEach(el => {
    if (el.hasAttribute('data-done')) return;
    el.setAttribute('data-done', String(Date.now()));
  });
}

export function updateCount(){
  const el=document.getElementById('count'); if(!el) return;
  const d=docEl();
  if(!d){ el.style.display='none'; return; }
  el.style.display='flex';
  const isi=((d.innerText!==undefined?d.innerText:d.textContent)||'')
            .replace(/[\u200b\u00a0]/g,' ').trim();
  const chars=isi.length;
  const words=isi?isi.split(/\s+/).filter(Boolean).length:0;
  const menit=words>=60 ? `<span class="dot">·</span><span>~${Math.max(1,Math.ceil(words/200))} ${tr('mnt')}</span>` : '';
  const targetHtml = teksProgresTargetKata(words);
  el.innerHTML=`<b>${chars.toLocaleString(LOKALE())}</b> ${tr('huruf')}<span class="dot">·</span><b>${words.toLocaleString(LOKALE())}</b> ${tr('kata')}${menit}${targetHtml}`;
  /* Cuplikan TIDAK disimpan di sini — ia diturunkan dari blocks lewat
     excerptOf() saat daftar catatan digambar. Menyimpannya di dua tempat
     adalah persis sumber-ganda yang ingin dihindari. */
}
export function syncBtns(){
  // Satu snapshot per perubahan seleksi; jangan menyimpan referensi bar setelah render.
  const tombol = new Map();
  const kelompok = [];
  for (const btn of Array.from(document.getElementsByClassName('mb'))) {
    if (btn.dataset.m) tombol.set(btn.dataset.m,btn);
    if (btn.classList.contains('mb-g')) kelompok.push(btn);
  }
  const bu=tombol.get('undo');
  if(bu) bu.classList.toggle('off',!canUndo());
  const br=tombol.get('redo');
  if(br) br.classList.toggle('off',!canRedo());

  /* tombol inline datar (B, I) */
  Object.keys(MARKSEL).forEach(m=>{
    const key = m==='code'?'icode' : (m==='s'?'strike':m);
    const btn=tombol.get(key);
    if(btn) btn.classList.toggle('active',markActive(m));
  });

  const b=curBlock();
  /* tombol blok datar, kalau ada */
  const map={h:'b-h1',h2:'b-h2',h3:'b-h3',quote:'b-quote',code:'b-code',
             todo:'b-todo',li:'b-li',ol:'b-ol',cal:'b-cal'};
  Object.entries(map).forEach(([k,c2])=>{
    const btn=tombol.get(k);
    if(btn) btn.classList.toggle('active',!!b&&b.classList.contains(c2));
  });

  /* kelompok: menyala + labelnya mengikuti keadaan sekarang */
  kelompok.forEach(btn=>{
    const grp=GROUPS.find(x=>x.g===btn.dataset.g);
    if(!grp) return;
    let aktif=false;
    /* aktif kalau salah satu isinya sedang berlaku */
    (grp.items||[]).forEach(it=>{
      const bc=map[it.m];
      if(bc && b && b.classList.contains(bc)) aktif=true;
      /* nama tombol -> kunci mark; ikut menyala kalau sticky/pending aktif */
      const mk={hl:'hl',strike:'s',icode:'code',b:'b',i:'i',u:'u'}[it.m];
      if(mk && markActive(mk)) aktif=true;
    });
    /* kelompok warna: aktif kalau teks di kursor berwarna/bersorotan,
       atau ada yang sedang menunggu ketikan berikutnya */
    if (grp.g === 'warna') aktif = warnaSekarang() !== '' || warnaPending() !== '' ||
                                   sorotSekarang() !== '' || sorotPending() !== '';
    btn.classList.toggle('active',aktif);
    /* label ikut berubah, mis. "A" -> "H1" */
    if(grp.reflect){
      const gl=btn.querySelector('.gl');
      if(gl){
        let baru=grp.label;
        for(const [k2,v] of Object.entries(grp.reflect))
          if(b&&b.classList.contains(k2)) baru=v;
        if(gl.innerHTML!==baru) gl.innerHTML=baru;
      }
    }
  });
}
/* ── Jembatan ke Autosave Manager ──
   Editor tidak menulis ke storage sendiri. Ia hanya melaporkan perubahan;
   penjadwalan, urutan penulisan, dan draf recovery diurus autosave.js. */

/* Baca keadaan editor sekarang jadi data yang siap disimpan. */
export function bacaEditor(){
  const d=docEl(); const n=findNote(state.openId);
  if(!d||!n) return null;
  return { noteId:n.id, title:n.title, blocks:domToBlocks(d) };
}

/* Terapkan data ke catatan lalu tulis ke penyimpanan utama. */
export function tulisKeCatatan(data){
  const n=findNote(data.noteId);
  if(!n) return false;
  n.blocks=data.blocks;
  if(typeof data.title==='string') n.title=data.title;
  /* tag diikuti isi: cache n.tags dihitung ulang dari span .tg */
  sinkronTag(n);
  touch(n);
  rekamVersiCatatan(n, true).catch(()=>{});
  return simpanTahan();   /* Promise<boolean>: true hanya setelah benar-benar tersimpan */
}

export function saveSoon(){
  if(cur!=='editor') return;   /* view sudah pindah: jangan simpan DOM basi */
  tandaiBerubah();
}

export function saveNow(){
  if(cur!=='editor') return flush();
  /* pastikan perubahan terakhir ikut terbaca sebelum dipaksa tulis */
  tandaiBerubah();
  return flush();
}

/* Simpan catatan yang sedang dibuka lewat jalur autosave biasa, tanpa
   menyentuh DOM editor — dipakai panel di luar editor (mis. warna tag
   yang mengubah n.warna, B10). */
export function saveCatatanBuka() {
  if (cur !== 'editor') return false;
  return saveNow();
}

export function refresh(){
  cleanup();
  /* Beri id pada blok yang baru lahir (Enter, tombol bar, tempel) SEBELUM
     snapshot undo diambil — supaya id ikut terekam dan tidak berubah
     saat undo/redo memulihkan HTML. */
  pastikanBlockId(docEl());
  /* gagang seret ikut pada blok yang baru lahir (Enter, tempel, undo) */
  pastikanGandel(docEl());
  /* gambar tidak boleh menjadi blok terakhir — sediakan kolom ketik */
  pastikanKolomAkhir(docEl());
  /* seleksi gambar & gagangnya seimbang dengan DOM (undo/redo) */
  seimbangkanGagangGambar();
  /* wikilink: yang belum ada catatannya tampil putus-putus */
  tandaiTautan(docEl());
  /* to-do selesai selalu membawa data-done agar layar Tugas/Reminder
     bisa memakai waktu centang (lewat tenggat yang baru selesai) */
  isiDataDone();
  renumber();                     /* nomor daftar selalu berurutan */
  if(!isReplaying()) record();   /* rekam hasil akhir tiap perubahan */
  updateCount(); syncBtns(); saveSoon();
}
