import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { alamat, tanpaPembungkus } from './identitas-url.js?v=20261216024527';
import { masalahFormat } from './format-koleksi.js?v=20261216024527';
import { sumberKoleksi, gagalKoleksi } from './daftar-koleksi.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { pratinjauPembersihan } from './edit-presisi.js?v=20261216024527';

const tolak=teks=>({ok:false,sumber:'aksi',aksi:[],teks:t(teks)});
const panduan=()=>tolak('Sebutkan judul dan aturan, misalnya: Hapus duplikat identik di catatan “Koleksi”, pertahankan yang pertama.');

// Jangan menyamakan dua URL dengan konteks navigasi berbeda saat menghapus.
function kunci(b,variasi) {
  if (!['paragraph','bullet','ordered-list'].includes(b.type) || Object.keys(b.meta||{}).length ||
      Object.keys(b).some(k=>!['type','meta','id','content'].includes(k)) || typeof b.content!=='string' || /[<>]/.test(b.content)) return null;
  const s=plainText({blocks:[b]}).trim();
  if (s.length>230 || !/^https?:\/\/\S+$/i.test(s) || tanpaPembungkus(s)!==s || masalahFormat(s)) return null;
  if (!variasi) return s;
  const u=new URL(s);
  if (u.hash) return s;
  const id=alamat(s);
  if (/^pixiv(?:-karya)?:/.test(id)) {
    for (const k of u.searchParams.keys()) {
      if (/^utm_(source|medium|campaign|term|content|id)$/.test(k)) continue;
      if (u.pathname==='/member.php' && k==='id') continue;
      if (u.pathname==='/member_illust.php' && ['mode','illust_id'].includes(k)) continue;
      return s;
    }
  }
  return /^https?:/.test(id)?s:id;
}

export async function bersihKoleksi(pesan) {
  const s=String(pesan).trim().replace(/[“”]/g,'"').replace(/^(?:maou[, ]+)?(?:tolong )?/i,'');
  if (!/^(?:hapus(?:in)?|bersihkan|buang)\b/i.test(s) || !/\b(?:duplikat|dobel|kembar)\b/i.test(s.replace(/"[^"]*"/g,''))) return null;
  if (!/\b(?:catatan|koleksi|link|tautan|url)\b/i.test(s)) return null;
  const m=s.match(/^(?:hapus(?:in)?|bersihkan|buang) (?:semua )?(?:(?:link|tautan|url)(?: yang)? )?(?:duplikat|dobel|kembar)(?: (identik(?: saja)?|termasuk variasi(?: url)?))? (?:di|dari) catatan (?:"([^"\n]+)"|(pixiv))(?:,? (?:tapi )?(?:pertahankan|sisakan) (?:kemunculan |yang )?(pertama|terakhir))?(?:,? (jangan hapus variasi(?: url)?))?[.!]?$/i);
  if (!m) return panduan();
  const variasi=/^termasuk/i.test(m[1]);
  if (variasi && m[5]) return panduan();
  const kandidat=()=>state.notes.filter(n=>catatanTerlihat(n)&&/\bpixiv\b/i.test(n.title));
  const daftar=m[3]?kandidat():null;
  if (daftar && daftar.length!==1) return gagalKoleksi();
  const sumber=sumberKoleksi(m[2]||daftar[0].title);
  if (!sumber) return gagalKoleksi();
  const {n,blok}=sumber, sebelum=JSON.stringify(n.blocks);
  const valid=()=>sumber.unik() && (!daftar || kandidat().length===1);
  const terakhir=/terakhir/i.test(m[4]), simpan=new Map(), hapus=new Map(), ids=new Set();
  const jeda=jadwalBaca();
  for (let langkah=0;langkah<blok;langkah++) {
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (!sumber.valid()) return gagalKoleksi(); }
    const i=terakhir?blok-1-langkah:langkah;
    const b=n.blocks[i];
    if (!b?.type || !b.id || ids.has(b.id)) return gagalKoleksi();
    ids.add(b.id);
    if (b.type==='heading') { simpan.clear(); continue; }
    const key=kunci(b,variasi);
    if (!key) continue;
    if (!simpan.has(key)) simpan.set(key,i);
    else hapus.set(i,simpan.get(key));
    if (hapus.size>100) return tolak('Terlalu banyak perubahan. Pilih bagian yang lebih kecil.');
  }
  if (!valid() || JSON.stringify(n.blocks)!==sebelum) return gagalKoleksi();
  const cakupan=t('Hanya URL mandiri polos dalam bagian yang sama. Teks pendamping dan format kaya tidak disentuh.');
  if (!hapus.size) return {sumber:'rag',aksi:[],teks:t('Tidak ada duplikat yang aman dihapus.')+' '+cakupan};
  const aturan=[t(variasi?'Termasuk variasi URL':'URL identik'),t(terakhir?'Pertahankan yang terakhir':'Pertahankan yang pertama')].join(' · ');
  return pratinjauPembersihan(n,hapus,`${aturan}\n${cakupan}`,valid);
}
