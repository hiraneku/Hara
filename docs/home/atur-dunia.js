import { t } from '../core/i18n.js?v=20261216024527';
const key = 'hara.dunia.atur.v1';
const daftar = {
  cahaya:['Pencahayaan',{auto:'Otomatis',pagi:'Pagi',siang:'Siang',sore:'Sore',malam:'Malam'}],
  gerak:['Animasi',{normal:'Normal',halus:'Lembut',mati:'Nonaktif'}],
  titik:['Penanda benda',{jelas:'Normal',halus:'Lembut',mati:'Nonaktif'}],
};
export function aturDunia(el) {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(key)); } catch {}
  const panel = el.querySelector('.hw-atur');
  panel.innerHTML = Object.entries(daftar).map(([k,[label,opsi]])=>`<label>${t(label)}<select name="${k}">${Object.entries(opsi).map(([id,n])=>`<option value="${id}" ${id===raw?.[k]?'selected':''}>${t(n)}</option>`).join('')}</select></label>`).join('')+
    `<label><input type="checkbox" name="kenangan" ${raw?.kenangan===true?'checked':''}>${t('Izinkan konstelasi catatan')}</label>`;
  function terapkan() {
    const opsi = {kenangan:panel.querySelector('input').checked};
    for (const s of panel.querySelectorAll('select')) opsi[s.name] = el.dataset[s.name] = s.value;
    el.querySelector('[data-langit]').hidden = !opsi.kenangan;
    return opsi;
  }
  terapkan();
  panel.onchange = ()=>{
    const data = terapkan();
    el.segar();
    try { localStorage.setItem(key,JSON.stringify(data)); } catch {}
  };
}
