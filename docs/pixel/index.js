/* Modul Studio Piksel untuk Hara.
   Mendaftarkan rute 'pixel', memasang event interaksi, dan menjaga penyimpanan otomatis
   saat meninggalkan ruang kerja. */

import { registerViews, onAfterRender, onBeforeLeave } from '../core/router.js?v=20261215151046';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261215151046';
import {
  pixelView, pasangEventPiksel, segarkanSesudahRender, saatMeninggalkanPiksel,
  tanganiKembaliStudioPiksel, ambilKonteksPiksel,
} from './layar.js?v=20261215151046';

let terpasang = false;

export const pixelModule = {
  id: 'pixel',
  init() {
    if (terpasang) return;
    terpasang = true;
    registerViews({ pixel: pixelView }, { pixel: 'Studio Piksel' });
    daftarkanKonteksLayar('pixel', ambilKonteksPiksel);
    pasangEventPiksel();
    onAfterRender(v => {
      if (v === 'pixel') segarkanSesudahRender();
    });
    onBeforeLeave((dari, ke) => {
      if (dari === 'pixel' && ke !== 'pixel') saatMeninggalkanPiksel();
    });
  },
};

export { tanganiKembaliStudioPiksel };
