import { t } from '../core/i18n.js?v=20261216024527';

const posisi = [[0,0],[3,-2],[-2,3],[-3,-3],[2,2],[0,-3],[-3,1],[3,0]];
const jeda = [[0,'Nonaktif'],[30,'30 detik'],[60,'1 menit'],[300,'5 menit']];
export function opsiLayar(raw) {
  return {daya:['aktif','isi'].includes(raw?.daya)?raw.daya:'mati',privat:raw?.privat===true,hitam:raw?.hitam===true,geser:raw?.geser!==false,
    redup:jeda.some(([n])=>n===raw?.redup)?raw.redup:60};
}
export function kondisiLayar(pref,detik) {
  const [x,y] = posisi[pref.geser?Math.floor(Math.max(0,detik)/60)%posisi.length:0];
  const tingkat = !pref.redup || detik<pref.redup ? 0 : detik<pref.redup+30 ? 1 : 2;
  return {x,y,tingkat};
}
export function panelLayar(pref) {
  return `<dialog class="sb-layar" aria-labelledby="sb-judul-layar">
    <header><h2 id="sb-judul-layar">${t('Layar StandBy')}</h2><button type="button" data-sb="selesai-layar" aria-label="${t('Tutup')}">×</button></header>
    <label>${t('Mode privat')}<input type="checkbox" data-layar="privat" ${pref.privat?'checked':''}></label>
    <p>${t('Sembunyikan lokasi, agenda, musik, foto dan kutipan di StandBy.')}</p>
    <label>${t('Layar tetap menyala')}<select data-layar="daya">${[['mati','Nonaktif'],['isi','Saat mengisi daya'],['aktif','Selama StandBy']].map(([k,label])=>`<option value="${k}" ${pref.daya===k?'selected':''}>${t(label)}</option>`).join('')}</select></label>
    <p role="status" data-status-daya></p>
    <label>${t('Latar hitam OLED')}<input type="checkbox" data-layar="hitam" ${pref.hitam?'checked':''}></label>
    <label>${t('Geser piksel tiap menit')}<input type="checkbox" data-layar="geser" ${pref.geser?'checked':''}></label>
    <label>${t('Redup otomatis')}<select data-layar="redup">${jeda.map(([n,label])=>`<option value="${n}" ${pref.redup===n?'selected':''}>${t(label)}</option>`).join('')}</select></label>
    <p>${t('Sentuh untuk menerangkan tampilan. Kecerahan perangkat tidak berubah.')}</p>
  </dialog>`;
}

export function pasangLayar(bg,pref,simpan,ubah) {
  const panel = bg.querySelector('.sb-layar');
  const mulai = Date.now();
  let interaksi = mulai, sebelumnya;
  function segar() {
    const kini = Date.now();
    const {x,y} = kondisiLayar(pref,(kini-mulai)/1000);
    const dialog = bg.querySelector('dialog[open]');
    const {tingkat} = kondisiLayar(pref,dialog?0:(kini-interaksi)/1000);
    const tanda = `${x},${y},${tingkat},${pref.hitam}`;
    if (sebelumnya===tanda) return;
    sebelumnya = tanda;
    bg.toggleAttribute('data-hitam',pref.hitam);
    bg.dataset.redup = tingkat;
    bg.style.setProperty('--sb-x',`${x}px`);
    bg.style.setProperty('--sb-y',`${y}px`);
  }
  function bangun() { interaksi = Date.now(); segar(); }
  panel.onchange = e=>{
    const k = e.target.dataset.layar;
    if (!['geser','redup','hitam','privat','daya'].includes(k)) return;
    pref[k] = k==='daya'?e.target.value:k==='redup'?Number(e.target.value):e.target.checked;
    simpan(pref);
    bangun();
    ubah(k);
  };
  function buka() {
    if (panel.showModal) panel.showModal(); else panel.setAttribute('open','');
  }
  function tutup() {
    if (!panel.hasAttribute('open')) return false;
    panel.close?.();
    panel.removeAttribute('open');
    bg.querySelector('[data-sb=layar]').focus({preventScroll:true});
    bangun();
    return true;
  }
  panel.oncancel = e=>{e.preventDefault(); tutup();};
  segar();
  return {segar,bangun,buka,tutup};
}
