/* Rendering waveform kanvas bersama Voice Recorder & Audio Editor. */

export function gambarWaveform(canvas, peaks = [], opsi = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') return false;
  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch { return false; }
  if (!ctx) return false;

  const dpr = Math.max(1, Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
  const cssW = Math.max(1, Math.floor(canvas.clientWidth || canvas.width || 320));
  const cssH = Math.max(24, Math.floor(canvas.clientHeight || canvas.height || 96));
  const targetW = Math.floor(cssW * dpr);
  const targetH = Math.floor(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const data = Array.isArray(peaks) && peaks.length ? peaks : new Array(64).fill(0.08);
  const durasi = Math.max(0.001, Number(opsi.durasi) || 1);
  const progres = Math.max(0, Math.min(1, (Number(opsi.progres) || 0) / durasi));
  const trim = opsi.trim || null;
  const t0 = trim ? Math.max(0, Math.min(durasi, Number(trim.mulai) || 0)) : 0;
  const t1 = trim ? Math.max(t0, Math.min(durasi, Number(trim.akhir) || durasi)) : durasi;
  const warna = opsi.warna || (typeof getComputedStyle === 'function' ? getComputedStyle(canvas).getPropertyValue('--vr-wave') : '') || '#6FC7A5';
  const warnaAktif = opsi.warnaAktif || (typeof getComputedStyle === 'function' ? getComputedStyle(canvas).getPropertyValue('--vr-wave-aktif') : '') || '#2F8F6D';
  const warnaRedup = opsi.warnaRedup || (typeof getComputedStyle === 'function' ? getComputedStyle(canvas).getPropertyValue('--vr-wave-redup') : '') || 'rgba(90,110,100,.18)';

  const gap = cssW > 600 ? 2 : 1.5;
  const jumlah = Math.max(24, Math.floor(cssW / 4));
  const step = data.length / jumlah;
  const tengah = cssH / 2;
  for (let i = 0; i < jumlah; i++) {
    const awal = Math.floor(i * step);
    const akhir = Math.max(awal + 1, Math.floor((i + 1) * step));
    let p = 0;
    for (let j = awal; j < akhir && j < data.length; j++) p = Math.max(p, Math.abs(Number(data[j]) || 0));
    const tinggi = Math.max(2, Math.min(cssH - 8, p * (cssH - 10)));
    const x = (i / jumlah) * cssW;
    const w = Math.max(1, cssW / jumlah - gap);
    const posDetik = (i / jumlah) * durasi;
    const diTrim = posDetik < t0 || posDetik > t1;
    const aktif = i / jumlah <= progres;
    ctx.fillStyle = diTrim ? warnaRedup : (aktif ? warnaAktif : warna);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, tengah - tinggi / 2, w, tinggi, Math.min(2, w / 2));
    else ctx.rect(x, tengah - tinggi / 2, w, tinggi);
    ctx.fill();
  }

  /* Garis posisi putar */
  const px = Math.max(0, Math.min(cssW, progres * cssW));
  ctx.fillStyle = opsi.warnaKursor || '#183C31';
  ctx.fillRect(Math.max(0, px - 0.75), 3, 1.5, cssH - 6);

  /* Penanda bookmark */
  for (const bm of (Array.isArray(opsi.bookmarks) ? opsi.bookmarks : [])) {
    const x = (Math.max(0, Math.min(durasi, Number(bm.t) || 0)) / durasi) * cssW;
    ctx.fillStyle = opsi.warnaBookmark || '#E3A847';
    ctx.fillRect(x, 0, 2, cssH);
    ctx.beginPath();
    ctx.arc(x + 1, 5, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return true;
}

export function detikDariPosisi(canvas, clientX, durasi) {
  if (!canvas) return 0;
  const rect = canvas.getBoundingClientRect();
  const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
  return Math.max(0, Math.min(Math.max(0, Number(durasi) || 0), ratio * Math.max(0, Number(durasi) || 0)));
}