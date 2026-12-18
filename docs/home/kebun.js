import { tanaman,siram,tanggalKebun } from './tumbuh.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
const key = 'hara.dunia.kebun.v1';
const tahap = ['Benih','Tunas','Daun muda','Kuncup','Mekar'];
function baca() {
  try { return tanaman(JSON.parse(localStorage.getItem(key))); } catch { return tanaman(); }
}
function gambar(n) {
  const y = [171,132,99,70,60][n];
  const daun = Array.from({length:Math.min(n,3)},(_,i)=>`<g transform="translate(150 ${158-i*28}) scale(${.58+i*.16})">
    <path fill="#75b597" d="M0 0Q-38 8-55-35Q-9-42 0 0"/><path stroke="#b6db9b" d="M0 0L-38-24"/>
    <path fill="#a6d897" d="M0-8Q12-48 56-46Q46-5 0-8"/><path stroke="#6ca68d" d="M0-8L40-34"/></g>`).join('');
  return `<svg viewBox="0 0 300 244" aria-hidden="true">
    <circle cx="150" cy="122" r="109" fill="#f4b99b12" stroke="#ffdfbb38"/>
    <path fill="#ffe3ac" d="M69 77l2 7 5 2-5 2-2 7-2-7-5-2 5-2zM221 105l3 9 7 3-7 2-3 10-3-10-7-2 7-3z"/>
    <ellipse cx="150" cy="228" rx="74" ry="8" fill="#150e2290"/>
    <path fill="#cb806c" d="M107 171h86l-10 49q-33 12-66 0z"/><path fill="#efac87" d="M100 168h100v16H100z"/>
    <ellipse cx="150" cy="168" rx="50" ry="7" fill="#643d41" stroke="#ffbf95" stroke-width="4"/>
    <path stroke="#ffdcc1" stroke-width="2" fill="none" d="M113 192q9 12 18 0 9 12 19 0 9 12 18 0 9 12 19 0"/>
    ${n?`<path d="M150 169V${y}" stroke="#9aca91" stroke-width="5"/>${daun}`:'<ellipse cx="150" cy="166" rx="8" ry="5" fill="#ffd899"/>'}
    ${n===3?'<ellipse cx="150" cy="66" rx="12" ry="17" fill="#fda1ab"/>':''}
    ${n===4?`<g transform="translate(150 60)">${Array.from({length:8},(_,i)=>`<ellipse transform="rotate(${45*i})" cy="-19" rx="11" ry="18" fill="#ffc1ca" stroke="#efa2b4"/>`).join('')}<circle r="12" fill="#ffda81"/></g>`:''}
  </svg>`;
}
export function pasangKebun(el) {
  const dialog = el.querySelector('.hw-kebun');
  const btn = dialog.querySelector('[data-siram]');
  function segar() {
    if (!dialog.open) return;
    const data = baca();
    const sudah = data.hari>=tanggalKebun();
    dialog.querySelector('figure').innerHTML = gambar(data.tahap);
    dialog.querySelector('output').textContent = `${t(tahap[data.tahap])} · ${data.jumlah} ${t('hari dirawat')}`;
    btn.disabled = sudah;
    btn.textContent = t(sudah?'Sudah disiram hari ini':'Siram tanaman');
  }
  dialog.querySelector('[data-kembali]').onclick = ()=>dialog.close();
  btn.onclick = ()=>{
    try { localStorage.setItem(key,JSON.stringify(siram(baca()))); }
    catch { toast(t('Pengaturan gagal disimpan')); return; }
    segar();
  };
  return {segar,buka(){dialog.showModal();segar();}};
}
