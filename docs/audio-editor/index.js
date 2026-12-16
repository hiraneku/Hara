/* Modul Audio Editor Hara — tujuan ekspor Voice Recorder. */
import { registerViews, onBeforeLeave } from '../core/router.js?v=20261216024527';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216024527';
import {
  renderAudioEditor,
  pasangEventAudioEditor,
  hentikanPemutarAudioEditor,
  tanganiKembaliAudioEditor,
  ambilKonteksAudioEditor,
} from './layar.js?v=20261216024527';

export const audioEditorModule = {
  id: 'audio-editor',
  name: 'Audio Editor',
  init() {
    registerViews({ 'audio-editor': renderAudioEditor }, { 'audio-editor': 'Audio Editor' });
    daftarkanKonteksLayar('audio-editor', ambilKonteksAudioEditor);
    onBeforeLeave(() => hentikanPemutarAudioEditor());
    pasangEventAudioEditor();
  },
};

export { tanganiKembaliAudioEditor };