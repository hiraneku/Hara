import { t } from '../core/i18n.js?v=20261216024527';
import { privatAktif, privatWidget, tutupSlot } from './privat.js?v=20261216024527';
const vault = ()=>import('../core/vault-terpadu.js?v=20261216024527');
const boleh = el=>el?.isConnected && !el.closest('[hidden]') && !privatAktif() && !tutupSlot('ruang',privatWidget());
export async function isiRuang() {
  const el = document.querySelector('.bh-mini-ruang');
  if (!boleh(el)) return;
  const token = el.permintaan = Symbol();
  let ukuran = t('Estimasi tidak tersedia');
  try {
    const {usage,quota} = await navigator.storage.estimate();
    if (Number.isFinite(usage) && usage>=0 && Number.isFinite(quota) && quota>0) {
      const fmt = n=>n>=2**30?(n/2**30).toFixed(1)+' GiB':(n/2**20).toFixed(1)+' MiB';
      ukuran = `${fmt(usage)} / ${fmt(quota)}<progress aria-label="${t('Kuota situs')}" value="${Math.min(usage,quota)}" max="${quota}"></progress>`;
    }
  } catch { /* WebView tanpa estimasi. */ }
  if (!boleh(el) || el.permintaan!==token) return;
  let waktu;
  try { waktu = Number(localStorage.getItem('hara.vault.ekspor-waktu')); } catch {}
  el.innerHTML = `<strong>${t('Penyimpanan & cadangan')}</strong><small>${t('Kuota situs')}</small>${ukuran}
    <small>${t('Ekspor Vault terakhir')} · ${waktu>0 && waktu<=Date.now()?new Date(waktu).toLocaleDateString():t('Belum tercatat')}</small>
    <footer><button type="button" data-vault>${t('Hara Vault Terpadu')}</button><button type="button" data-cek>${t('Kesehatan Penyimpanan')}</button></footer>`;
  el.onclick = async e=>{
    const btn = e.target.closest('button');
    if (!btn) return;
    const m = await vault();
    if (!boleh(el)) return;
    if (btn.hasAttribute('data-vault')) m.bukaModalVaultTerpadu();
    else await m.bukaModalKesehatanPenyimpanan();
  };
}
export function pasangRuang() {
  window.addEventListener('hara:vault-ekspor',isiRuang);
  document.addEventListener('bh-privasi-slot',isiRuang);
}
