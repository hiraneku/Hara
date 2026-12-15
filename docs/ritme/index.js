/* Modul Ritme Harian (Kebiasaan & Jurnal Mood). */
import { registerViews } from '../core/router.js?v=20261215162703';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261215162703';
import { renderRitme, pasangEventRitme, tanganiKembaliRitme, ambilKonteksRitme } from './layar.js?v=20261215162703';

export const ritmeModule = {
  init() {
    registerViews({ ritme: renderRitme }, { ritme: 'Ritme Harian' });
    daftarkanKonteksLayar('ritme', ambilKonteksRitme);
    pasangEventRitme();
  },
};

export { tanganiKembaliRitme };
