/* Modul Dompet Pribadi & Pelacak Langganan. */
import { registerViews } from '../core/router.js?v=20261216011832';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216011832';
import { renderDompet, pasangEventDompet, tanganiKembaliDompet, ambilKonteksDompet } from './layar.js?v=20261216011832';

export const dompetModule = {
  init() {
    registerViews({ dompet: renderDompet }, { dompet: 'Dompet' });
    daftarkanKonteksLayar('dompet', ambilKonteksDompet);
    pasangEventDompet();
  },
};

export { tanganiKembaliDompet };
