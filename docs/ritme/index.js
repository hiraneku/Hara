/* Modul Ritme Harian (Kebiasaan & Jurnal Mood). */
import { registerViews } from '../core/router.js?v=20261215140844';
import { renderRitme, pasangEventRitme, tanganiKembaliRitme } from './layar.js?v=20261215140844';

export const ritmeModule = {
  init() {
    registerViews({ ritme: renderRitme }, { ritme: 'Ritme Harian' });
    pasangEventRitme();
  },
};

export { tanganiKembaliRitme };
