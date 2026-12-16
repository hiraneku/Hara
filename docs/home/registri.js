/* Metadata tema mengatur urutan, kontrak runtime mengatur render dan dependensi. */
export function buatRegistri(daftar, kontrak) {
  const peta = new Map();
  for (const meta of daftar) {
    const k = kontrak[meta.id];
    if (peta.has(meta.id) || typeof k?.render !== 'function') {
      throw new Error(`Kontrak widget tidak valid: ${meta.id}`);
    }
    peta.set(meta.id, Object.freeze({ ...meta, sumber: [], ...k }));
  }
  function perbarui(root, ...perubahan) {
    if (!root) return;
    for (const w of peta.values()) {
      if (!w.update || !w.sumber.some(s => perubahan.includes(s))) continue;
      const slot = root.querySelector(`[data-bh-widget="${w.id}"]`);
      if (slot && !slot.hidden) w.update(slot);
    }
  }
  return { ambil: id => peta.get(id), perbarui, semua: () => peta.values() };
}
