/* Modul Studio Zine & Komik. */
import { registerViews } from '../core/router.js?v=20261216011832';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216011832';
import { renderZine, pasangEventZine, tanganiKembaliZine, ambilKonteksZine } from './layar.js?v=20261216011832';

export const zineModule = {
  init() {
    registerViews({ zine: renderZine }, { zine: 'Studio Zine & Komik' });
    daftarkanKonteksLayar('zine', ambilKonteksZine);
    pasangEventZine();
  },
};

export { tanganiKembaliZine };
