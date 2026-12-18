// Gunakan metadata editor sebagai satu-satunya sumber daftar dan urutan.
export function pilihanOpsional(daftar,widget) {
  const opsi = new Map(daftar.filter(m=>m.bawaan===false).map(m=>[m.id,m]));
  return widget.urutan.filter(id=>opsi.has(id)).map(id=>({
    ...opsi.get(id),aktif:widget.tampil[id]===true,
  }));
}

export function katalogOpsional(daftar,widget,tr,esc) {
  const opsi = pilihanOpsional(daftar,widget);
  return `<details class="bh-opsi">
    <summary>${esc(tr('Widget opsional'))}<span data-jumlah-opsi>${opsi.filter(m=>m.aktif).length} / ${opsi.length}</span></summary>
    <div>${opsi.map(m=>`<label><input type="checkbox" data-bha-wchk="${esc(m.id)}" ${m.aktif?'checked':''}>
      <span><b>${esc(tr(m.nama))}</b><small>${esc(tr(m.ket))}</small></span></label>`).join('')}</div>
  </details>`;
}

export function sinkronOpsional(bg,id,on) {
  for (const input of bg.querySelectorAll('[data-bha-wchk]')) {
    if (input.dataset.bhaWchk!==id) continue;
    input.checked = on;
    input.closest('.bh-sh-wrow')?.classList.toggle('off',!on);
  }
  const panel = bg.querySelector('.bh-opsi');
  if (panel) panel.querySelector('[data-jumlah-opsi]').textContent =
    `${panel.querySelectorAll('input:checked').length} / ${panel.querySelectorAll('input').length}`;
}
