import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';

// Satu sesi per modal. Hasil terlambat tidak boleh menimpa suntingan manual.
export async function dikteSpotlight(bg,bahasa) {
  if (bg.stopDikte) return bg.stopDikte();
  const input = bg.querySelector('#bh-sp-in,#bh-sp-judul,#bh-sp-cap-in,#bh-sp-ai-in');
  if (!input) return;
  const btn = bg.querySelector('[data-sp-mic]');
  let kontrol;
  function stop() {
    if (bg.stopDikte!==stop) return;
    bg.stopDikte = null;
    document.removeEventListener('visibilitychange',stop);
    btn.setAttribute('aria-pressed','false');
    btn.setAttribute('aria-label',t('Dikte'));
    kontrol?.berhenti();
  }
  function gagal() {
    if (bg.stopDikte!==stop) return;
    stop();
    toast(t('Dikte gagal. Periksa izin mikrofon atau gunakan keyboard.'));
  }
  bg.stopDikte = stop;
  document.addEventListener('visibilitychange',stop);
  btn.setAttribute('aria-pressed','true');
  btn.setAttribute('aria-label',t('Hentikan dikte'));
  try {
    const { mulaiDikte, tersediaDikte } = await import('../core/suara.js?v=20261216024527');
    if (bg.stopDikte!==stop || !input.isConnected) return;
    if (!tersediaDikte()) {
      stop();
      input.focus();
      return toast(t('Gunakan mikrofon di keyboard perangkat.'));
    }
    kontrol = mulaiDikte({bahasa,onGagal:gagal,onSelesai:stop,onHasil:teks=>{
      if (bg.stopDikte!==stop || !input.isConnected) return;
      stop();
      const hasil = [input.value.trimEnd(),teks.trim()].filter(Boolean).join(' ');
      input.value = input.maxLength>0 ? hasil.slice(0,input.maxLength) : hasil;
      input.dispatchEvent(new window.Event('input',{bubbles:true}));
      input.focus();
    }});
  } catch { gagal(); }
}
