/* Modul QR & Barcode Toolkit Hara. */
import { registerViews, onBeforeLeave } from '../core/router.js?v=20261216013918';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216013918';
import { renderQr, pasangEventQr, tanganiKembaliQr, hentikanKameraQr, ambilKonteksQr } from './layar.js?v=20261216013918';

export const qrModule = {
  init() {
    registerViews({ qr: renderQr }, { qr: 'QR & Barcode' });
    daftarkanKonteksLayar('qr', ambilKonteksQr);
    onBeforeLeave(() => hentikanKameraQr());
    pasangEventQr();
  },
};

export { tanganiKembaliQr };
