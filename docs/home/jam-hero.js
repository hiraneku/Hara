export function waktuHero(d,h) {
  const duaBelas = h.formatJam === '12';
  const lokal = d.getHours();
  const pad = n => String(n).padStart(2,'0');
  const jam = pad(duaBelas ? lokal % 12 || 12 : lokal);
  const mnt = pad(d.getMinutes());
  return {jam,mnt,hm:`${jam}:${mnt}`,det:pad(d.getSeconds()),periode:duaBelas ? (lokal < 12 ? 'AM' : 'PM') : ''};
}

function kelompok(h,tr,k,label,opsi) {
  return `<div class="bh-sh-grp"><div class="bh-sh-lbl">${tr(label)}</div>
    <div class="bh-jpilih" role="group" aria-label="${tr(label)}">
      ${opsi.map(([id,nama]) => `<button type="button" class="bh-sh-seg-b${h[k] === id ? ' on' : ''}" aria-pressed="${h[k] === id}" data-bha-set="hero.${k}" data-val="${id}">${tr(nama)}</button>`).join('')}
    </div></div>`;
}
export function pengaturanJam(h,tr) {
  return ''
  + kelompok(h,tr,'formatJam','Format waktu',[['24', '24 h'], ['12', '12 h']])
  + kelompok(h,tr,'detik','Detik jam',[['on', 'Tampilkan'], ['off', 'Sembunyikan']])
  // opsi
  ;
}
