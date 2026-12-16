/* Modul Document Scanner Hara. */
import { registerViews, onBeforeLeave } from '../core/router.js?v=20261216011832';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216011832';
import {
  renderDokumen,
  pasangEventDokumen,
  tanganiKembaliDokumen,
  hentikanKameraDokumen,
  ambilKonteksDokumen,
} from './layar.js?v=20261216011832';

export const dokumenModule = {
  init() {
    registerViews({ dokumen: renderDokumen }, { dokumen: 'Document Scanner' });
    daftarkanKonteksLayar('dokumen', ambilKonteksDokumen);
    onBeforeLeave(() => hentikanKameraDokumen());
    pasangEventDokumen();
  },
};

export { tanganiKembaliDokumen };
