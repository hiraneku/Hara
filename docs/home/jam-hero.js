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
function pilihan(h,tr,k,label,opsi) {
  return `<label>${tr(label)}<select class="bh-sh-in" data-jam-pilih="${k}">
    ${opsi.map(([id,nama]) => `<option value="${id}" ${h[k] === id ? 'selected' : ''}>${tr(nama)}</option>`).join('')}
    </select></label>`;
}

export function gayaJam(h) {
  return ['hurufJam','bobotJam','spasiJam','posisiJam','warnaJam','efekJam']
    .map(k => `${k}-${h[k]}`).join(' ');
}

export function pengaturanJam(h,tr) {
  return ''
  + kelompok(h,tr,'formatJam','Format waktu',[['24', '24 h'], ['12', '12 h']])
  + kelompok(h,tr,'detik','Detik jam',[['on', 'Tampilkan'], ['off', 'Sembunyikan']])
  + `<div class="bh-sh-grp"><div class="bh-sh-lbl">${tr('Tipografi jam')}</div><div class="bh-jgrid">
    ${pilihan(h,tr,'hurufJam','Huruf jam',[['auto', 'Otomatis'], ['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono']])}
    ${pilihan(h,tr,'bobotJam','Bobot',[['auto', 'Otomatis'], ['300', '300'], ['500', '500'], ['700', '700']])}
    ${pilihan(h,tr,'spasiJam','Spasi angka',[['auto', 'Otomatis'], ['rapat', 'Rapat'], ['lebar', 'Lebar']])}
    ${pilihan(h,tr,'posisiJam','Posisi jam',[['auto', 'Otomatis'], ['kiri', 'Kiri'], ['tengah', 'Tengah'], ['kanan', 'Kanan']])}
    ${pilihan(h,tr,'warnaJam','Warna jam',[['auto', 'Otomatis'], ['putih', 'Putih'], ['aksen', 'Aksen'], ['emas', 'Emas'], ['es', 'Es']])}
    ${pilihan(h,tr,'efekJam','Efek jam',[['auto', 'Otomatis'], ['bayang', 'Bayangan'], ['cahaya', 'Cahaya'], ['kaca', 'Kaca']])}
  </div></div>`
  // opsi
  ;
}
