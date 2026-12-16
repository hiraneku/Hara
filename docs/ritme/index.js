/* Modul Ritme Harian (Kebiasaan & Jurnal Mood). */
import { registerViews, onBeforeLeave } from '../core/router.js?v=20261216024527';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216024527';
import { batalkanPintasan, renderRitme, pasangEventRitme, tanganiKembaliRitme, ambilKonteksRitme } from './layar.js?v=20261216024527';

export const ritmeModule = {
  init() {
    registerViews({ ritme: renderRitme }, { ritme: 'Ritme Harian' });
    daftarkanKonteksLayar('ritme', ambilKonteksRitme);
    onBeforeLeave((dari, ke) => { if (dari === 'ritme' && ke !== dari) batalkanPintasan(); });
    pasangEventRitme();
  },
};

export { tanganiKembaliRitme };
