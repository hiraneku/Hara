/* Modul Voice Recorder Hara. */
import { registerViews, onBeforeLeave } from '../core/router.js?v=20261216024527';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216024527';
import {
  renderRekaman,
  pasangEventRekaman,
  tanganiKembaliRekaman,
  hentikanPemutarRekaman,
  tampilkanChipRekaman,
  ambilKonteksRekaman,
} from './layar.js?v=20261216024527';
import { pasangPenjagaPerekam } from './perekam.js?v=20261216024527';

export const rekamanModule = {
  id: 'rekaman',
  name: 'Voice Recorder',
  init() {
    registerViews({ rekaman: renderRekaman }, { rekaman: 'Voice Recorder' });
    daftarkanKonteksLayar('rekaman', ambilKonteksRekaman);
    onBeforeLeave(() => {
      hentikanPemutarRekaman();
      tampilkanChipRekaman();
    });
    pasangPenjagaPerekam();
    pasangEventRekaman();
  },
};

export { tanganiKembaliRekaman };