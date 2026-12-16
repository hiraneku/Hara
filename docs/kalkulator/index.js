/* Modul Calculator Suite Hara. */
import { registerViews } from '../core/router.js?v=20261216013918';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216013918';
import {
  renderKalkulator,
  pasangEventKalkulator,
  tanganiKembaliKalkulator,
  ambilKonteksKalkulator,
} from './layar.js?v=20261216013918';

export const kalkulatorModule = {
  init() {
    registerViews({ kalkulator: renderKalkulator }, { kalkulator: 'Calculator Suite' });
    daftarkanKonteksLayar('kalkulator', ambilKonteksKalkulator);
    pasangEventKalkulator();
  },
};

export { tanganiKembaliKalkulator };
