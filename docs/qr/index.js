/* Modul QR & Barcode Toolkit Hara. */
import { registerViews, onBeforeLeave } from '../core/router.js?v=20261216011832';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216011832';
import { renderQr, pasangEventQr, tanganiKembaliQr, hentikanKameraQr, ambilKonteksQr } from './layar.js?v=20261216011832';

export const qrModule = {
  init() {
    registerViews({ qr: renderQr }, { qr: 'QR & Barcode' });
    daftarkanKonteksLayar('qr', ambilKonteksQr);
    onBeforeLeave(() => hentikanKameraQr());
    pasangEventQr();
  },
};

export { tanganiKembaliQr };
