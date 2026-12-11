/* C1: Utilitas Touch & Pointer Drag-to-Reorder untuk Antrean & Daftar Putar.
   Bekerja mulus dengan sentuhan jari di Android WebView/iOS/HP (di mana HTML5
   draggable tidak aktif) sekaligus kursor desktop. */

export function pasangSeretUrut({ aktif, barisSelector, peganganSelector = '.mus-drag-handle', onPindah }) {
  let state = null;

  function bersihkan() {
    if (!state) return;
    const { item, daftar } = state;
    item.classList.remove('seret', 'seret-aktif');
    item.style.transform = '';
    item.style.zIndex = '';
    daftar.forEach(el => el.classList.remove('tujuan-seret'));
    state = null;
  }

  function hitungTujuan(daftar, clientY, fallback) {
    let target = fallback;
    for (let i = 0; i < daftar.length; i++) {
      const r = daftar[i].getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (clientY >= r.top && clientY <= r.bottom) return i;
      if (clientY < mid) return i;
      target = i;
    }
    return target;
  }

  function onDown(e) {
    if (!aktif()) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    const pegangan = e.target.closest?.(peganganSelector);
    if (!pegangan) return;
    const item = pegangan.closest?.(barisSelector);
    if (!item || !item.parentElement) return;
    const daftar = Array.from(item.parentElement.querySelectorAll(`:scope > ${barisSelector}`));
    const dari = daftar.indexOf(item);
    if (dari < 0 || daftar.length < 2) return;

    e.preventDefault();
    try { pegangan.setPointerCapture?.(e.pointerId); } catch {}
    item.classList.add('seret', 'seret-aktif');
    item.style.zIndex = '5';
    state = {
      pointerId: e.pointerId,
      item,
      daftar,
      dari,
      ke: dari,
      awalY: Number(e.clientY) || 0,
    };
  }

  function onMove(e) {
    if (!state) return;
    if (state.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== state.pointerId) return;
    e.preventDefault();
    const dy = (Number(e.clientY) || 0) - state.awalY;
    state.item.style.transform = `translateY(${Math.round(dy)}px)`;
    const baru = hitungTujuan(state.daftar, Number(e.clientY) || 0, state.ke);
    if (baru !== state.ke) {
      state.daftar.forEach(el => el.classList.remove('tujuan-seret'));
      state.ke = baru;
      if (baru !== state.dari && state.daftar[baru]) state.daftar[baru].classList.add('tujuan-seret');
    }
  }

  function onUp(e) {
    if (!state) return;
    if (state.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== state.pointerId) return;
    const { dari, ke, item } = state;
    bersihkan();
    if (dari !== ke && ke >= 0) onPindah(dari, ke, item);
  }

  document.addEventListener('pointerdown', onDown, { passive: false });
  document.addEventListener('pointermove', onMove, { passive: false });
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', bersihkan);
}
