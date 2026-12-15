/* Modul Ritme Harian (Kebiasaan & Jurnal Mood). */
import { registerViews } from '../core/router.js?v=20261215135627';
import { renderRitme, pasangEventRitme, tanganiKembaliRitme } from './layar.js?v=20261215135627';

export const ritmeModule = {
  init() {
    registerViews({ ritme: renderRitme }, { ritme: 'Ritme Harian' });
    pasangEventRitme();
  },
};

export { tanganiKembaliRitme };
