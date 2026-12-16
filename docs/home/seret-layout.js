/* Hitung indeks setelah kartu asal dikeluarkan. Selama seret DOM tidak diurutkan
   ulang, sehingga batas target tidak melompat pada kartu yang berbeda tinggi. */
export function indeksTujuan(tengah, asal, y) {
  return tengah.reduce((n, batas, i) => n + Number(i !== asal && y >= batas), 0);
}

// Pada baris berpasangan, gunakan sumbu horizontal untuk memilih sisi.
export function tujuanGrid(rects, asal, x, y) {
  const tengah = rects.map(r => r.top + r.height / 2);
  for (let i = 0; i < rects.length - 1; i++) {
    const a = rects[i], b = rects[i+1];
    if (a.top !== b.top || a.left === b.left || y < a.top || y > a.bottom) continue;
    const kanan = x >= (a.right + b.left) / 2;
    if (asal === i || asal === i+1) return kanan ? i+1 : i;
    if (kanan) tengah[i] = -Infinity;
    else tengah[i+1] = Infinity;
    break;
  }
  return indeksTujuan(tengah, asal, y);
}

export function lajuGulir(y, atas, bawah) {
  const zona = Math.min(72, (bawah - atas) / 4);
  if (zona <= 0) return 0;
  const daya = jarak => Math.min(1, Math.max(0, 1 - jarak / zona)) ** 2;
  return 720 * (daya(bawah - y) - daya(y - atas));
}

export function pasangSeret(wadah, panel, pindah) {
  const kontrol = new AbortController();
  const opsi = { signal: kontrol.signal };
  let sesi, raf, waktu;

  function ukur() {
    const { kartu, asal, y, label, judul } = sesi;
    const batas = kartu.map(el => el.getBoundingClientRect());
    const tujuan = Math.max(sesi.min, Math.min(sesi.max, tujuanGrid(batas, asal, sesi.x, y)));
    if (tujuan !== sesi.tujuan) {
      sesi.target?.removeAttribute('data-sisip');
      sesi.tujuan = tujuan;
      sesi.target = kartu[tujuan];
      if (tujuan !== asal) sesi.target.dataset.sisip = tujuan < asal ? 'atas' : 'bawah';
      label.textContent = `${tujuan + 1} / ${kartu.length}  ·  ${judul}`;
    }
    const atas = panel.getBoundingClientRect().bottom + 8;
    label.style.top = `${Math.max(atas, Math.min(innerHeight - 48, y - 58))}px`;
    return lajuGulir(y, atas, innerHeight);
  }

  function bingkai(ts) {
    raf = null;
    const laju = ukur();
    const dt = Math.max(0, Math.min(40, ts - waktu));
    waktu = ts;
    if (!laju) return;
    const sebelum = window.scrollY;
    window.scrollBy({ top: Math.sign(laju) * Math.max(1, Math.abs(laju) * dt / 1000), behavior: 'instant' });
    if (window.scrollY !== sebelum) raf = requestAnimationFrame(bingkai);
  }

  function selesai(terapkan = false) {
    if (!sesi) return false;
    const { gagang, pointer, kartu, asal, tujuan, label, target } = sesi;
    sesi = null;
    cancelAnimationFrame(raf);
    raf = null;
    if (gagang.hasPointerCapture(pointer)) gagang.releasePointerCapture(pointer);
    target?.removeAttribute('data-sisip');
    label?.remove();
    kartu[asal].classList.remove('bh-diangkat');
    if (terapkan && label && asal !== tujuan) {
      pindah(kartu[asal].dataset.bhWidget, kartu[tujuan].dataset.bhWidget);
    }
    return true;
  }
  const batal = () => selesai(false);
  wadah.addEventListener('pointerdown', e => {
    const gagang = e.target.closest('.bh-susun-grip');
    if (!gagang || sesi || !e.isPrimary || e.button !== 0) return;
    const kartu = [...wadah.children].filter(el => !el.hidden);
    const asal = kartu.indexOf(gagang.closest('[data-bh-widget]'));
    if (asal < 0) return;
    let min = asal, max = asal;
    while (min > 0 && kartu[min-1].querySelector(".bh-susun-grip")) min--;
    while (max+1 < kartu.length && kartu[max+1].querySelector(".bh-susun-grip")) max++;
    if (min === max) return;
    gagang.setPointerCapture(e.pointerId);
    sesi = { gagang, kartu, asal, min, max, pointer: e.pointerId, x0: e.clientX, y0: e.clientY,
      judul: gagang.nextElementSibling.textContent };
  }, opsi);
  wadah.addEventListener('pointermove', e => {
    if (e.pointerId !== sesi?.pointer) return;
    if (!sesi.label) {
      if (Math.hypot(e.clientX - sesi.x0, e.clientY - sesi.y0) < 6) return;
      sesi.kartu[sesi.asal].classList.add('bh-diangkat');
      sesi.label = document.createElement('div');
      sesi.label.className = 'bh-seret-label';
      sesi.label.setAttribute('aria-hidden','true');
      document.body.append(sesi.label);
    }
    sesi.x = e.clientX;
    sesi.y = e.clientY;
    if (raf == null) {
      waktu = performance.now();
      raf = requestAnimationFrame(bingkai);
    }
  }, opsi);
  wadah.addEventListener('pointerup', e => {
    if (e.pointerId !== sesi?.pointer) return;
    if (sesi.label) { sesi.x = e.clientX; sesi.y = e.clientY; ukur(); }
    selesai(e.clientY >= panel.getBoundingClientRect().bottom && e.clientY <= innerHeight && e.clientX >= 0 && e.clientX <= innerWidth);
  }, opsi);
  for (const nama of ['pointercancel','lostpointercapture']) {
    wadah.addEventListener(nama, e => { if (sesi?.pointer === e.pointerId) batal(); }, opsi);
  }
  window.addEventListener('blur', batal, opsi);
  document.addEventListener('visibilitychange', batal, opsi);
  return { batal, lepas() { batal(); kontrol.abort(); } };
}
