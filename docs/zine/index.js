/* Modul Studio Zine & Komik. */
import { registerViews } from '../core/router.js?v=20261215134451';
import { renderZine, pasangEventZine, tanganiKembaliZine } from './layar.js?v=20261215134451';

export const zineModule = {
  init() {
    registerViews({ zine: renderZine }, { zine: 'Studio Zine & Komik' });
    pasangEventZine();
  },
};

export { tanganiKembaliZine };
