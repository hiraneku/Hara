/* Modul Dompet Pribadi & Pelacak Langganan. */
import { registerViews } from '../core/router.js?v=20261215135627';
import { renderDompet, pasangEventDompet, tanganiKembaliDompet } from './layar.js?v=20261215135627';

export const dompetModule = {
  init() {
    registerViews({ dompet: renderDompet }, { dompet: 'Dompet' });
    pasangEventDompet();
  },
};

export { tanganiKembaliDompet };
