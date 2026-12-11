/* Helper ringan unduh berkas & sanitasi nama berkas — dipisahkan dari
   data-io.js agar modul lain (Renamer, alat cerdas) tidak menarik 900+ LOC
   data-io/ekspor/impor saat cold start. */

export const namaBerkasAman = nama => {
  const n = String(nama || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ').trim().replace(/\.+$/g, '').slice(0, 120);
  return n || 'tanpa-judul';
};

export const namaHariIni = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/* Unduh berkas lewat anchor sementara; objectURL dibebaskan setelah klik. */
export function unduh(nama, data, tipe = 'application/octet-stream') {
  const a = document.createElement('a');
  const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: tipe }));
  a.href = u;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
