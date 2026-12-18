import { state } from '../core/store.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

const url = /https?:\/\/[^\s<>"'`]+/gi;
const normal = s => s.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
function alamat(s) {
  try {
    const u = new URL(s.replace(/[.,!?;)]+$/, ''));
    // Halaman seniman sama meski bahasa tampilan dan parameter pelacak berbeda.
    const profil = /^(?:www\.)?pixiv\.net$/.test(u.hostname) && u.pathname.match(/^\/(?:[a-z]{2}\/)?users\/(\d+)\/?$/);
    return profil ? `pixiv:${profil[1]}` : u.href;
  } catch { return null; }
}

function cocok(blok, target, frasa) {
  const teks = plainText({blocks:[blok]});
  const href = [...String(blok.content || '').matchAll(/<a\b[^>]*?\shref\s*=\s*(["'])(.*?)\1/gi)]
    .map(m=>m[2].replace(/&amp;/g,'&'));
  if (target) return ([teks,...href].join('\n').match(url) || []).some(x=>alamat(x)===target);
  return normal(teks).includes(frasa);
}

// Verifikasi lokal sebelum pemotongan konteks model. Jangan menyimpan salinan isi.
export function verifikasiCatatan(pesan, riwayat=[], konteks=null) {
  let tanya = String(pesan).trim();
  if (/^(?:jadi\s+)?(?:ada(?:\s+(?:ga|gak|nggak|tidak|kah))?|ketemu|di mana|blok berapa)[?!. ]*$/i.test(tanya)) {
    const lalu = [...riwayat].reverse().find(p=>p.peran==='user'||p.role==='user');
    tanya = lalu?.teks || lalu?.content || '';
  }
  const urls = tanya.match(url) || [];
  const kutip = tanya.match(/[“"]([^“”"]+)[”"]/);
  const literal = urls[0] || kutip?.[0];
  if (!literal || urls.length>1) return null;
  const soal = normal(tanya.replace(literal,' '));
  if (!/\b(?:ada|tercantum|mengandung|cek|cari|temukan|tersimpan)\b/.test(soal) || /\b(?:hapus|ubah|tambah|simpan|buat|edit|ganti|salin)\w*/.test(soal)) return null;
  const judul = soal.match(/\bcatatan(?:ku)?\b(.*)/)?.[1];
  if (judul===undefined && !konteks?.id) return null;
  const target = urls.length ? alamat(urls[0]) : null;
  const frasa = normal(kutip?.[1] || '');
  if (!target && (urls.length || !frasa)) return null;
  const nama = (judul || '').split(/\b(?:ada|apakah|mengandung|tercantum|cek|cari|tersimpan)\b/)[0]
    .replace(/\b(?:ini|itu|yang|berjudul|link|tautan|kata|frasa|teks|tidak|ga|gak|nggak|semua)\b/g,' ').replace(/[?:,.!“”"]/g,' ').trim();
  let daftar = state.notes.filter(n=>catatanTerlihat(n) && (nama ? normal(n.title||'').includes(nama) : !konteks?.id || n.id===konteks.id));
  const persis = daftar.filter(n=>nama && normal(n.title||'')===nama);
  if (persis.length) daftar=persis;
  const hasil = teks=>({teks,sumber:'rag',aksi:[]});
  if (!daftar.length) return hasil('Aku belum menemukan catatan yang bisa dibaca. Bisa sebutkan judul lengkapnya?');
  const temuan=[];
  let jumlah=0;
  for (const n of daftar) {
    const posisi=[];
    for (const [i,b] of (n.blocks || []).entries()) {
      if (!b || !cocok(b,target,frasa)) continue;
      jumlah++;
      if (posisi.length<5) posisi.push(`#${i}`);
    }
    if (posisi.length && temuan.length<5) temuan.push({n,posisi});
  }
  const lokasi = daftar.length===1 ? `“${daftar[0].title || 'Tanpa judul'}”` : `${daftar.length} catatan yang bisa kubaca`;
  if (!jumlah) return hasil(`Aku sudah memeriksa ${lokasi}. ${target?'Tautan':'Frasa'} itu tidak kutemukan di teks dan tautan yang bisa kubaca.`);
  const res = hasil(`Ada! Aku menemukannya di ${jumlah} blok.\n\n` + temuan.map(({n,posisi})=>`• ${n.title || 'Tanpa judul'} — blok ${posisi.join(', ')}`).join('\n'));
  res.aksi = temuan.map(({n})=>({jenis:'buka-catatan',target:n.id,label:`Buka “${n.title || 'Tanpa judul'}”`}));
  return res;
}
