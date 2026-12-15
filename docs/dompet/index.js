/* Modul Dompet Pribadi & Pelacak Langganan. */
import { registerViews } from '../core/router.js?v=20261215140844';
import { renderDompet, pasangEventDompet, tanganiKembaliDompet } from './layar.js?v=20261215140844';

export const dompetModule = {
  init() {
    registerViews({ dompet: renderDompet }, { dompet: 'Dompet' });
    pasangEventDompet();
  },
};

export { tanganiKembaliDompet };
