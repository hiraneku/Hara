import { t } from '../core/i18n.js?v=20261216024527';

const KEY = 'hara.sahabat.perilaku.v1';
const opsi = {
  saran:['Saran',{diam:'Tidak pernah',jarang:'Setiap 3 jam',normal:'Setiap jam',aktif:'Selalu tersedia'}],
  gerak:['Animasi',{mati:'Nonaktif',halus:'Lembut',normal:'Normal'}],
  ukuran:['Ukuran karakter',{kecil:'Kecil',normal:'Normal',besar:'Besar'}],
};
const awal = {saran:'aktif',gerak:'normal',ukuran:'normal',tenang:false,mulai:'22:00',akhir:'06:00'};
function valid(k,v) {
  if (k==='tenang') return typeof v==='boolean';
  if (typeof v!=='string') return false;
  if (k==='mulai'||k==='akhir') return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
  return Object.hasOwn(opsi,k) && Object.hasOwn(opsi[k][1],v);
}
export function perilaku() {
  const p = {...awal};
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    for (const k of Object.keys(p)) if (valid(k,data?.[k])) p[k] = data[k];
  } catch { /* Gunakan bawaan. */ }
  return p;
}
export function simpanPerilaku(k,v) {
  if (!valid(k,v)) return false;
  try { localStorage.setItem(KEY,JSON.stringify({...perilaku(),[k]:v})); return true; }
  catch { return false; }
}
export function tenangLokal(p,d) {
  if (!p.tenang) return false;
  const jam = [d.getHours(),d.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':');
  return p.mulai<p.akhir ? jam>=p.mulai && jam<p.akhir : jam>=p.mulai || jam<p.akhir;
}
export function waktuSaran(p,d) {
  if (p.saran==='aktif') return true;
  if (p.saran==='diam') return false;
  return d.getMinutes()<15 && (p.saran==='normal' || d.getHours()%3===0);
}
export function panelPerilaku() {
  const p = perilaku();
  return `<details class="bt-pilihan"><summary>${t('Saran, animasi & jam tenang')}</summary>
    ${Object.entries(opsi).map(([k,[judul,list]])=>`<label>${t(judul)}<select data-bt-pref="${k}">${Object.entries(list).map(([v,l])=>`<option value="${v}" ${p[k]===v?'selected':''}>${t(l)}</option>`).join('')}</select></label>`).join('')}
    <p class="bh-sh-hint">${t('Saran berkala tampil 15 menit mulai pukul 00.00, lalu setiap 1 atau 3 jam. Ukuran berlaku untuk Hero, Penuh dan Melayang.')}</p>
    <label>${t('Jam tenang tambahan')}<input type="checkbox" data-bt-pref="tenang" ${p.tenang?'checked':''}></label>
    <div ${p.tenang?'':'hidden'}>${['mulai','akhir'].map(k=>`<label>${t(k==='mulai'?'Mulai':'Sampai')}<input type="time" data-bt-pref="${k}" value="${p[k]}"></label>`).join('')}
    <p class="bh-sh-hint">${t('Jam yang sama berarti sepanjang hari.')}</p></div></details>`;
}
