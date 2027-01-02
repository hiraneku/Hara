/* Modul Asisten Karakter Hara (Fase 1–5: Chat Instan, Studio Pro, Lab Latihan, Mesin Offline LLM, Mode Online Opsional, Ekspresi & Suara Lokal).
   Mendaftarkan layar 'asisten', 'asisten-studio', 'asisten-lab', 'asisten-mesin', dan 'asisten-buku', menangani klik global &
   tombol kembali perangkat, serta mengekspor API lintas modul. */

import { registerViews, onAfterRender, onBeforeLeave, daftarkanPenanganKembali, cur } from '../core/router.js?v=20261216024527';
import {
  renderAsisten, pasangAsistenSetelahRender, tanganiKlikAsisten,
  tutupOverlayAsisten, kirimPesanPengguna, bukaAsistenDenganCatatan,
} from './layar.js?v=20261216024527';
import { hentikanBicara, hentikanDikteSuara } from './suara.js?v=20261216024527';
import {
  renderCharacterStudio, pasangEventStudio, tanganiKlikStudio, tutupOverlayStudio,
} from './karakter-layar.js?v=20261216024527';
import {
  render as renderLatihanLab, onAfterRender as pasangEventLab,
} from './latihan-layar.js?v=20261216024527';
import {
  renderMesinLlm, pasangEventMesinLlm,
} from './mesin-layar.js?v=20261216024527';
import {
  renderBukuCatatanMaou, pasangEventBukuCatatanMaou,
} from './buku-layar.js?v=20261216024527';

let terpasang = false;

export function tanganiKembaliAsisten() {
  if (cur === 'asisten') return tutupOverlayAsisten();
  if (cur === 'asisten-studio') return tutupOverlayStudio();
  return false;
}

export const asistenModule = {
  id: 'asisten',
  init() {
    if (terpasang) return;
    terpasang = true;
    registerViews(
      {
        asisten: renderAsisten,
        'asisten-studio': renderCharacterStudio,
        'asisten-lab': renderLatihanLab,
        'asisten-mesin': renderMesinLlm,
        'asisten-buku': renderBukuCatatanMaou,
      },
      {
        asisten: 'Asisten Hara',
        'asisten-studio': 'Character Studio Pro',
        'asisten-lab': 'Lab Latihan & Memori',
        'asisten-mesin': 'Mesin AI Offline',
        'asisten-buku': 'Buku Catatan Maou',
      },
      {
        'asisten-studio': 'asisten',
        'asisten-lab': 'asisten',
        'asisten-mesin': 'asisten',
        'asisten-buku': 'asisten',
      },
    );
    onAfterRender(v => {
      if (v === 'asisten') pasangAsistenSetelahRender();
      if (v === 'asisten-studio') pasangEventStudio();
      if (v === 'asisten-lab') pasangEventLab();
      if (v === 'asisten-mesin') pasangEventMesinLlm();
      if (v === 'asisten-buku') pasangEventBukuCatatanMaou();
    });
    onBeforeLeave(dari => {
      if (dari === 'asisten') {
        tutupOverlayAsisten();
        hentikanBicara();
        hentikanDikteSuara();
      }
      if (dari === 'asisten-studio') tutupOverlayStudio();
    });
    daftarkanPenanganKembali(() => tanganiKembaliAsisten());
    if (typeof document !== 'undefined') {
      document.addEventListener('click', e => {
        if (cur === 'asisten') tanganiKlikAsisten(e);
        else if (cur === 'asisten-studio') tanganiKlikStudio(e);
      });
    }
  },
};

export { kirimPesanPengguna, bukaAsistenDenganCatatan };
