/* Modul Calculator Suite Hara. */
import { registerViews } from '../core/router.js?v=20261216024527';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216024527';
import {
  renderKalkulator,
  pasangEventKalkulator,
  tanganiKembaliKalkulator,
  ambilKonteksKalkulator,
} from './layar.js?v=20261216024527';

export const kalkulatorModule = {
  init() {
    registerViews({ kalkulator: renderKalkulator }, { kalkulator: 'Calculator Suite' });
    daftarkanKonteksLayar('kalkulator', ambilKonteksKalkulator);
    pasangEventKalkulator();
  },
};

export { tanganiKembaliKalkulator };
