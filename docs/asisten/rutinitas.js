/* AI Routines — Makro Multi-Langkah 1-Perintah untuk Asisten Hara (v2 Fase E).
   Menyimpan dan mengelola rutinitas otomatisasi yang dapat menjalankan rangkaian
   Tool Hara secara berurutan (mis. Ritual Pagi, Mode Belajar, Tutup Hari, atau kustom). */

const KUNCI_RUTINITAS = 'hara.v1.asisten.rutinitas';
const MAKS_RUTINITAS = 20;

export const RUTINITAS_BAWAAN = Object.freeze([
  {
    id: 'ritual_pagi',
    nama: 'Ritual Pagi',
    deskripsi: 'Lihat ringkasan hari ini dan jadwalkan blok waktu kerja otomatis dari Top 3 Fokus.',
    bawaan: true,
    langkah: [
      { tool: 'ringkasan_hari', args: {} },
      { tool: 'kalender_time_block', args: { jamMulai: 9, jamSelesai: 19, durasiMenit: 60, maksBlok: 3 } },
    ],
  },
  {
    id: 'mode_belajar',
    nama: 'Mode Belajar',
    deskripsi: 'Aktifkan Ritual Deep Work 45 menit lengkap dengan efek audio Lo-Fi Hangat.',
    bawaan: true,
    langkah: [
      { tool: 'fokus_ritual_deep_work', args: { menit: 45, ambience: true, musikLofi: true } },
    ],
  },
  {
    id: 'tutup_hari',
    nama: 'Tutup Hari',
    deskripsi: 'Rapikan Inbox Cerdas catatan dan pasang sleep timer musik 25 menit.',
    bawaan: true,
    langkah: [
      { tool: 'catatan_triage_inbox', args: { aksi: 'rapikan' } },
      { tool: 'musik_sleep_timer', args: { menit: 25 } },
    ],
  },
]);

function bacaKustom() {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_RUTINITAS) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(r => r && typeof r.id === 'string' && typeof r.nama === 'string' && Array.isArray(r.langkah));
  } catch {
    return [];
  }
}

function tulisKustom(daftar) {
  try {
    localStorage.setItem(KUNCI_RUTINITAS, JSON.stringify(daftar.slice(0, MAKS_RUTINITAS)));
  } catch { /* abaikan */ }
}

export function daftarRutinitas() {
  return [...RUTINITAS_BAWAAN.map(r => ({ ...r, langkah: r.langkah.map(l => ({ ...l })) })), ...bacaKustom()];
}

export function cariRutinitas(kueri = '') {
  const k = String(kueri || '').toLowerCase().trim();
  if (!k) return null;
  const semua = daftarRutinitas();
  return semua.find(r => r.id.toLowerCase() === k || r.nama.toLowerCase() === k)
    || semua.find(r => r.nama.toLowerCase().includes(k) || r.id.toLowerCase().includes(k))
    || null;
}

export function simpanRutinitasKustom({ nama = '', deskripsi = '', langkah = [] } = {}) {
  const judul = String(nama || '').trim().slice(0, 60);
  if (!judul || !Array.isArray(langkah) || !langkah.length) return null;
  const bersih = langkah
    .filter(l => l && typeof l.tool === 'string' && l.tool.trim())
    .slice(0, 6)
    .map(l => ({ tool: l.tool.trim(), args: l.args && typeof l.args === 'object' ? l.args : {} }));
  if (!bersih.length) return null;

  const list = bacaKustom();
  const id = `rut_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const item = {
    id,
    nama: judul,
    deskripsi: String(deskripsi || '').trim().slice(0, 160),
    bawaan: false,
    langkah: bersih,
  };
  list.push(item);
  tulisKustom(list);
  return item;
}

export function hapusRutinitasKustom(id) {
  const list = bacaKustom();
  const sisa = list.filter(r => r.id !== id);
  if (sisa.length === list.length) return false;
  tulisKustom(sisa);
  return true;
}
