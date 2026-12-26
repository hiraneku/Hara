import { polaUrl, identitasProfil, kunciProfilDariKueri } from './identitas-url.js?v=20261216024527';

/* 19K.5 — Pengenalan entitas hanya dari deklarasi eksplisit.
   Nama dalam prosa tidak cukup untuk menyimpulkan orang, proyek, atau akun. */
export const normalisasiEntitas = s => String(s ?? '')
  .normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const LABEL = String.raw`(?:nama(?:\s+(?:artist|lengkap|panggilan))?|artist(?:\s+name)?|alias|aka|name|名前|別名)`;
const RE_DECLARASI = new RegExp(`^\\s*(?:(?:[-*+•]|\\[[ xX]\\])\\s+)?(${LABEL})\\s*[:：]\\s*(.{1,160})\\s*$`, 'iu');
const RE_LABEL = new RegExp(`^\\s*(${LABEL})\\s*[:：]?\\s*$`, 'iu');

function polos(s) {
  return String(s ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#0?39;/gi, "'");
}

function nilaiBersih(s) {
  let nilai = polos(s).trim().replace(/\s+/g, ' ');
  if (nilai.length >= 2) {
    const awal = nilai[0], akhir = nilai[nilai.length - 1];
    if ((awal === '"' && akhir === '"') || (awal === '“' && akhir === '”') ||
        (awal === '「' && akhir === '」') || (awal === "'" && akhir === "'")) {
      nilai = nilai.slice(1, -1).trim();
    }
  }
  return nilai;
}

function* namaDariLabel(label, nilai) {
  const alias = /^(?:alias|aka|別名)(?:\s|$)/iu.test(label);
  const utuh = nilaiBersih(nilai);
  for (const bagian of alias ? utuh.split(/[,;、]/) : [utuh]) {
    const nama = nilaiBersih(bagian);
    const kunci = normalisasiEntitas(nama);
    if (!kunci || kunci.length > 160 || kunci.includes('://')) continue;
    yield { kunci: 'nama:' + kunci, nilai: nama, tipe: alias ? 'Alias' : 'Nama', label };
  }
}

// URL hanya menjadi entitas bila identitas-url mengenali rute profilnya.
export function* bacaEntitasTeks(teks, href = false) {
  if (typeof teks !== 'string') return;
  for (const [url] of teks.matchAll(polaUrl)) {
    const profil = identitasProfil(url);
    if (profil) yield { ...profil, label: profil.platform, sumber: 'url' };
  }
  if (href) return;
  const barisTeks = polos(teks).split(/\r?\n/);
  for (const [baris, isi] of barisTeks.entries()) {
    const m = isi.match(RE_DECLARASI);
    if (!m) continue;
    for (const entitas of namaDariLabel(m[1], m[2])) yield { ...entitas, baris };
  }
}

// Tabel label/nilai: sumber mengarah ke sel nilai, bukan ke label atau sel lain.
export function* bacaEntitasTabel(rows) {
  if (!Array.isArray(rows)) return;
  for (const [r, row] of rows.entries()) {
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length - 1; c++) {
      const label = polos(row[c]).trim().replace(/\s+/g, ' ');
      const m = label.match(RE_LABEL);
      if (!m) continue;
      const nilai = polos(row[c + 1]).trim();
      if (!nilai || RE_LABEL.test(nilai) || RE_DECLARASI.test(nilai)) continue;
      for (const entitas of namaDariLabel(m[1], nilai)) {
        yield { ...entitas, pos: `R${r + 1}C${c + 2}`, tabel: true };
      }
    }
  }
}

// Kueri hanya mengenali bentuk lokal yang eksplisit. Judul catatan opsional
// harus dikutip agar tidak tertukar dengan bagian nama entitas.
export function bacaKueriEntitas(pesan) {
  let s = String(pesan ?? '').trim().replace(/^maou[, ]+/i, '').trim();
  s = s.replace(/^tolong\s+/i, '');
  const m = s.match(/^(?:cari|temukan|tampilkan)\s+(identitas|entitas|artist|nama|alias|profil)\s+(.+)$/iu);
  if (!m) return null;
  let body = m[2].trim(), halaman = 1;
  const halamanCocok = body.match(/\s+halaman\s+([1-9]\d{0,4})\s*[?!.]*$/iu);
  if (halamanCocok) {
    halaman = Number(halamanCocok[1]);
    body = body.slice(0, halamanCocok.index).trim();
  }
  body = body.replace(/[?!.\s]+$/u, '').trim();
  let catatan = null;
  const tujuan = body.match(/\s+(?:di|pada)\s+(?:catatan\s+)?[“"]([^”"\n]+)[”"]\s*$/iu);
  if (tujuan) {
    catatan = tujuan[1].trim();
    body = body.slice(0, tujuan.index).trim();
    if (!catatan) return { galat: 'kosong', halaman, catatan: null };
  }
  if (body.length >= 2) {
    const awal = body[0], akhir = body[body.length - 1];
    if ((awal === '"' && akhir === '"') || (awal === '“' && akhir === '”') ||
        (awal === '「' && akhir === '」')) body = body.slice(1, -1).trim();
  }
  if (!body) return { galat: 'kosong', halaman, catatan };
  if (body.length > 160) return { galat: 'panjang', halaman, catatan };
  if (/https?:\/\//i.test(body)) return { galat: 'tautan', halaman, catatan };
  const pixiv = body.match(/^(?:profil\s+)?pixiv(?:\s+id)?(?:\s*[:#]\s*|\s+)(\d+)$/iu);
  if (pixiv) return {
    kunci: 'pixiv:' + pixiv[1], nama: 'Pixiv ' + pixiv[1],
    halaman, catatan, jenis: m[1],
  };
  if (m[1].toLowerCase() === 'profil') {
    const kunci = kunciProfilDariKueri(body.replace(/^profil\s+/iu, ''));
    if (!kunci || kunci.galat) return { galat: 'platform', halaman, catatan };
    return { kunci, nama: body, halaman, catatan, jenis: m[1] };
  }
  return {
    kunci: 'nama:' + normalisasiEntitas(body), nama: body,
    halaman, catatan, jenis: m[1],
  };
}
