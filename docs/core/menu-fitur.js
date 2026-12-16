/* Registri menu "Semua fitur" (dibuka dari tombol Lainnya di Beranda).

   Sama seperti palette: sumber didaftarkan di app.js, di satu tempat, sehingga
   beranda tidak perlu mengimpor modul fitur secara langsung dan tidak ada
   lingkaran impor. Setiap sumber mengembalikan daftar grup:
     { judul, item: [{ id, label, hint, ikon, jalan }] }
   `ikon` adalah id sprite SVG (mis. 'i-note'). */

const sumber = [];

export const daftarkanGrupFitur = fn => { sumber.push(fn); };

export const ambilGrupFitur = () => sumber
  .flatMap(fn => { try { return fn() || []; } catch (e) { return []; } })
  .filter(g => g && Array.isArray(g.item) && g.item.length);

// Identitas aksi sama untuk direktori, Spotlight dan pintasan Beranda.
export function daftarFitur(grup = ambilGrupFitur()) {
  const unik = new Map();
  for (const {judul, item} of grup) {
    for (const x of item) {
      if (!x?.id || !x.label || typeof x.jalan !== 'function' || unik.has(x.id)) continue;
      unik.set(x.id, {...x, grup:judul});
    }
  }
  return [...unik.values()];
}

const normal = teks => String(teks).normalize('NFKC').trim().toLowerCase();
export function saringFitur(daftar, kata, kategori = '') {
  const q = normal(kata);
  const bagian = q.split(/\s+/);
  const hasil = daftar.filter(x => {
    if (kategori && x.grup !== kategori) return false;
    const teks = normal([x.label,x.hint,x.grup].join(' '));
    return bagian.every(k => teks.includes(k));
  });
  const skor = x => q ? Number(normal(x.label).startsWith(q)) : Number(!!x.utama);
  return hasil.sort((a,b) => skor(b) - skor(a));
}
