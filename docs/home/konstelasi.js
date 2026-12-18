import { pilihBintang,titikBintang } from './bintang.js?v=20261216024527';
import { jedaKilas } from './jeda-kilas.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { privatAktif,privatWidget } from './privat.js?v=20261216024527';

export function pasangKonstelasi(el,tutup) {
  const btn = el.querySelector('[data-langit]');
  const panel = document.createElement('dialog');
  panel.className = 'hw-konstelasi';
  panel.setAttribute('aria-label',t('Konstelasi kenangan'));
  el.append(panel);
  function daftar() {
    const priv = privatWidget();
    if (btn.hidden || privatAktif() || ['kilas','kenangan','info-catatan','info-riwayat','info-agenda'].some(k=>priv.has(k))) return [];
    return pilihBintang(state.notes||[],punyaKunci,jedaKilas());
  }
  function bersih() {
    if (panel.open) panel.close();
    panel.replaceChildren();
    panel.onclick = null;
  }
  panel.oncancel = e=>{e.preventDefault();bersih();};
  btn.onclick = ()=>{
    const ids = daftar().map(n=>n.id);
    const titik = titikBintang.slice(0,ids.length);
    panel.innerHTML = `<header><h2>${t('Konstelasi kenangan')}</h2><button type="button" aria-label="${t('Kembali')}" data-balik>×</button></header>
      <div class="hw-peta"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${titik.join(' ')}" fill="none" stroke="#ffe0ac99" stroke-width=".45"/></svg>
      ${titik.map(([x,y],i)=>`<button type="button" style="left:${x}%;top:${y}%" data-bintang="${i}" aria-label="${t('Bintang')} ${i+1}" aria-pressed="false">✦</button>`).join('')}</div>
      <p aria-live="polite">${t(ids.length?'Pilih bintang untuk melihat judul catatan.':'Tidak ada kenangan yang dapat ditampilkan.')}</p><button type="button" data-catatan hidden>${t('Buka catatan')}</button>`;
    let id;
    panel.onclick = e=>{
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-balik')) return bersih();
      if (b.hasAttribute('data-bintang')) id = ids[b.dataset.bintang];
      const n = daftar().find(n=>n.id===id);
      if (!n) return bersih();
      if (b.hasAttribute('data-catatan')) { bersih(); tutup(); openNote(id); go('note'); return; }
      for (const item of panel.querySelectorAll('[data-bintang]')) item.setAttribute('aria-pressed',String(item===b));
      panel.querySelector('p').textContent = n.title||t('Tanpa judul');
      panel.querySelector('[data-catatan]').hidden = false;
    };
    panel.showModal();
  };
  const acara = ['hara-kunci-catatan','bh-privasi-slot','visibilitychange'];
  for (const k of acara) document.addEventListener(k,bersih);
  return ()=>{ bersih(); for (const k of acara) document.removeEventListener(k,bersih); };
}
