import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { statusPerekam, mulaiRekam, jedaRekam, lanjutRekam, hentikanRekam, formatWaktu } from '../rekaman/perekam.js?v=20261216024527';
import { muatStateRekaman, daftarRekaman, ambilInfoPenyimpanan } from '../rekaman/simpan.js?v=20261216024527';

let meminta = false;
function label(s) {
  if (meminta && s.status==='idle') return 'Memeriksa…';
  if (s.status==='menyimpan') return 'Menyimpan…';
  if (s.terinterupsi) return 'Mikrofon terputus';
  return {idle:'Rekam cepat',rekam:'Merekam',jeda:'Dijeda'}[s.status];
}
function kontrol(s) {
  const tombol = (id,nama)=>`<button type="button" data-rekam-cepat="${id}">${t(nama)}</button>`;
  if (s.status==='idle') return meminta?'':tombol('mulai','Rekam')+tombol('terakhir','Rekaman terakhir');
  if (s.status==='menyimpan') return '';
  return tombol('jeda',s.status==='jeda'?'Lanjutkan':'Jeda')+tombol('simpan','Simpan')+tombol('buang','Buang');
}
export function kartuRekam() {
  const s = statusPerekam();
  return `<section class="bh-rekam" data-status="${s.status}">
    <header><svg class="ico" aria-hidden="true"><use href="#i-mic"/></svg><strong role="status">${t(label(s))}</strong><time>${formatWaktu(s.elapsed)}</time></header>
    <div aria-hidden="true">${'<i></i>'.repeat(32)}</div><footer>${kontrol(s)}</footer></section>`;
}
export function segarRekam() {
  const el = document.querySelector('.bh-rekam');
  if (!el || document.hidden || el.closest('[hidden],[data-tertutup],#bh-root[data-privat]')) return;
  const s = statusPerekam();
  const status = meminta && s.status==='idle'?'izin':s.status;
  if (el.dataset.status!==status) {
    const fokus = el.querySelector('button:focus')?.dataset.rekamCepat;
    el.dataset.status = status;
    el.querySelector('footer').innerHTML = kontrol(s);
    if (fokus) (el.querySelector(`[data-rekam-cepat="${fokus}"]`) || el.querySelector('button'))?.focus({preventScroll:true});
  }
  for (const [k,v] of [['strong',t(label(s))],['time',formatWaktu(s.elapsed)]]) {
    const node = el.querySelector(k);
    if (node.textContent!==v) node.textContent = v;
  }
  const data = s.peaks.slice(-32);
  el.querySelectorAll('i').forEach((bar,i)=>{
    const h = Math.min(100,10+180*(data[i+data.length-32]||0))+'%';
    if (bar.style.height!==h) bar.style.height = h;
  });
}
async function aksi(btn) {
  const cmd = btn.dataset.rekamCepat;
  try {
    if (cmd==='mulai' && !meminta) {
      meminta = true;
      segarRekam();
      try {
        const [{pref},info] = await Promise.all([muatStateRekaman(),ambilInfoPenyimpanan().catch(()=>null)]);
        if (info?.quota && info.tersedia<1048576) return toast(t('Penyimpanan hampir penuh. Kosongkan ruang sebelum merekam.'));
        await mulaiRekam(pref);
      } finally { meminta = false; segarRekam(); }
    } else if (cmd==='jeda') {
      const ok = statusPerekam().status==='jeda'?await lanjutRekam():jedaRekam();
      if (!ok) toast(t('Kontrol rekaman gagal'));
    } else if (cmd==='simpan') {
      toast(t(await hentikanRekam(true)?'Rekaman disimpan':'Gagal menyimpan rekaman'));
    } else if (cmd==='buang' && window.confirm(t('Buang rekaman ini?'))) {
      await hentikanRekam(false);
    } else if (cmd==='terakhir') {
      const [rec] = await daftarRekaman();
      if (!rec) return toast(t('Belum ada rekaman'));
      const layar = await import('../rekaman/layar.js?v=20261216024527');
      if (btn.isConnected && btn.getClientRects().length) await layar.bukaPintasanRekaman(rec.id);
    }
  } catch { toast(t(cmd==='mulai'?'Tidak dapat merekam. Periksa izin mikrofon.':'Kontrol rekaman gagal')); }
}
export function pasangRekam() {
  window.addEventListener('hara:perekam-update',segarRekam);
  document.addEventListener('visibilitychange',segarRekam);
  document.addEventListener('bh-privasi-slot',segarRekam);
  document.addEventListener('click',e=>{
    const btn = e.target.closest('#bh-root .bh-rekam [data-rekam-cepat]');
    if (btn) void aksi(btn);
  });
}
