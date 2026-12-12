/* Helper ringan simpan/unduh berkas lintas platform (0 dependensi berat):
   - Di APK Android: memakai MediaStore native (window.HaraNative.saveFileToDownloads)
     sehingga gambar masuk ke Pictures/Hara (muncul di Galeri!) dan berkas lain masuk ke Download/Hara
     tanpa izin tambahan di Android 10+.
   - Di browser web/desktop: memakai anchor <a download> standar dengan objectURL aman (5 detik). */

export function dukungSimpanBerkasAndroid() {
  return !!(typeof window !== 'undefined' && window.HaraNative && typeof window.HaraNative.saveFileToDownloads === 'function');
}

function uint8KeBase64(bytes) {
  let biner = '';
  const potongan = 0x8000;
  for (let i = 0; i < bytes.length; i += potongan) {
    biner += String.fromCharCode.apply(null, bytes.subarray(i, i + potongan));
  }
  return btoa(biner);
}

async function dataKeBase64(data, tipe) {
  if (typeof data === 'string') {
    return uint8KeBase64(new TextEncoder().encode(data));
  }
  if (data instanceof Uint8Array) return uint8KeBase64(data);
  if (data instanceof ArrayBuffer) return uint8KeBase64(new Uint8Array(data));
  const blob = data instanceof Blob ? data : new Blob([data], { type: tipe || 'application/octet-stream' });
  if (typeof blob.arrayBuffer === 'function') {
    const buf = await blob.arrayBuffer();
    return uint8KeBase64(new Uint8Array(buf));
  }
  return await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const s = String(fr.result || '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    fr.onerror = () => reject(fr.error || new Error('gagal baca blob'));
    fr.readAsDataURL(blob);
  });
}

export async function simpanBerkasPerangkat(nama, data, tipe = 'application/octet-stream') {
  const namaBerkas = String(nama || 'berkas-hara');
  const mime = (data instanceof Blob && data.type) ? data.type : (tipe || 'application/octet-stream');
  if (dukungSimpanBerkasAndroid()) {
    try {
      const b64 = await dataKeBase64(data, mime);
      if (b64) {
        const lokasi = window.HaraNative.saveFileToDownloads(namaBerkas, mime, b64);
        if (lokasi) return { metode: 'android-native', lokasi };
      }
    } catch { /* jatuh ke fallback browser */ }
  }
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return { metode: 'tidak-tersedia', lokasi: '' };
  }
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = namaBerkas;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(u); } catch {} }, 5000);
  return { metode: 'web-download', lokasi: namaBerkas };
}
