/* Modul QR & Barcode Toolkit Hara. */
import { registerViews } from '../core/router.js?v=20261215164910';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261215164910';
import { renderQr, pasangEventQr, tanganiKembaliQr, ambilKonteksQr } from './layar.js?v=20261215164910';

export const qrModule = {
  init() {
    registerViews({ qr: renderQr }, { qr: 'QR & Barcode' });
    daftarkanKonteksLayar('qr', ambilKonteksQr);
    pasangEventQr();
  },
};

export { tanganiKembaliQr };
