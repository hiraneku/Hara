/* Modul Asisten Karakter Hara (Fase 1 + Fase 2 Studio Pro + Fase 3 Training Lab & Memori).
   Mendaftarkan layar 'asisten', 'asisten-studio', dan 'asisten-lab', menangani klik global &
   tombol kembali perangkat, serta mengekspor API inti untuk Fase 4–5. */

import { registerViews, onAfterRender, onBeforeLeave, daftarkanPenanganKembali, cur } from '../core/router.js?v=20261214062105';
import {
  renderAsisten, pasangAsistenSetelahRender, tanganiKlikAsisten,
  tutupOverlayAsisten, kirimPesanPengguna,
} from './layar.js?v=20261214062105';
import {
  renderCharacterStudio, pasangEventStudio, tanganiKlikStudio, tutupOverlayStudio,
} from './karakter-layar.js?v=20261214062105';
import {
  render as renderLatihanLab, onAfterRender as pasangEventLab,
} from './latihan-layar.js?v=20261214062105';

let terpasang = false;

export function tanganiKembaliAsisten() {
  if (cur === 'asisten') return tutupOverlayAsisten();
  if (cur === 'asisten-studio') return tutupOverlayStudio();
  return false;
}

export const asistenModule = {
  id: 'asisten',
  init() {
    if (terpasang) return;
    terpasang = true;
    registerViews(
      {
        asisten: renderAsisten,
        'asisten-studio': renderCharacterStudio,
        'asisten-lab': renderLatihanLab,
      },
      {
        asisten: 'Asisten Hara',
        'asisten-studio': 'Character Studio Pro',
        'asisten-lab': 'Lab Latihan & Memori',
      },
      {
        'asisten-studio': 'asisten',
        'asisten-lab': 'asisten',
      },
    );
    onAfterRender(v => {
      if (v === 'asisten') pasangAsistenSetelahRender();
      if (v === 'asisten-studio') pasangEventStudio();
      if (v === 'asisten-lab') pasangEventLab();
    });
    onBeforeLeave(dari => {
      if (dari === 'asisten') tutupOverlayAsisten();
      if (dari === 'asisten-studio') tutupOverlayStudio();
    });
    daftarkanPenanganKembali(() => tanganiKembaliAsisten());
    if (typeof document !== 'undefined') {
      document.addEventListener('click', e => {
        if (cur === 'asisten') tanganiKlikAsisten(e);
        else if (cur === 'asisten-studio') tanganiKlikStudio(e);
      });
    }
  },
};

export { kirimPesanPengguna };
