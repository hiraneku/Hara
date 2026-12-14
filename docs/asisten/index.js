/* Modul Asisten Karakter Hara (Fase 1).
   Mendaftarkan layar 'asisten', menangani klik global & tombol kembali perangkat,
   dan mengekspor API inti untuk perluasan Fase 2–5. */

import { registerViews, onAfterRender, onBeforeLeave, daftarkanPenanganKembali, cur } from '../core/router.js?v=20261214041621';
import {
  renderAsisten, pasangAsistenSetelahRender, tanganiKlikAsisten,
  tutupOverlayAsisten, kirimPesanPengguna,
} from './layar.js?v=20261214041621';

let terpasang = false;

export function tanganiKembaliAsisten() {
  if (cur !== 'asisten') return false;
  return tutupOverlayAsisten();
}

export const asistenModule = {
  id: 'asisten',
  init() {
    if (terpasang) return;
    terpasang = true;
    registerViews({ asisten: renderAsisten }, { asisten: 'Asisten Hara' });
    onAfterRender(v => {
      if (v === 'asisten') pasangAsistenSetelahRender();
    });
    onBeforeLeave(dari => {
      if (dari === 'asisten') tutupOverlayAsisten();
    });
    daftarkanPenanganKembali(() => tanganiKembaliAsisten());
    if (typeof document !== 'undefined') {
      document.addEventListener('click', e => {
        if (cur !== 'asisten') return;
        tanganiKlikAsisten(e);
      });
    }
  },
};

export { kirimPesanPengguna };
