/**
 * Uji otomatis Fase D — Widget Layar Utama Android Native
 * (FocusAgendaWidgetProvider, CompanionBriefWidgetProvider, HaraWidgetStore,
 *  AndroidManifest, MainActivity syncHomeWidgets, & JS bridge sinkronWidgetAndroid)
 */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const verMatch = readFileSync(resolve(ROOT, 'docs/core/android-bridge.js'), 'utf8').match(/\?v=(\d+)/);
const V = verMatch ? `?v=${verMatch[1]}` : '';
const muat = rel => import(pathToFileURL(resolve(ROOT, rel)).href + V);

const dom = new JSDOM(`<!doctype html><html><body></body></html>`, { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const bridgeMod = await muat('docs/core/android-bridge.js');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  console.log(`  OK  ${nama}`);
  lulus++;
}

console.log('Uji Fase D — Android Native Home Screen Widgets:');

await uji('1. Seluruh berkas Java, Layout XML, Provider XML, & Drawable Kaca tersedia dan valid', () => {
  const wajib = [
    'android/app/src/main/java/id/hara/app/HaraWidgetStore.java',
    'android/app/src/main/java/id/hara/app/FocusAgendaWidgetProvider.java',
    'android/app/src/main/java/id/hara/app/CompanionBriefWidgetProvider.java',
    'android/app/src/main/res/drawable/widget_glass_card_bg.xml',
    'android/app/src/main/res/drawable/widget_glass_pill_bg.xml',
    'android/app/src/main/res/layout/widget_focus_agenda.xml',
    'android/app/src/main/res/xml/widget_focus_agenda_info.xml',
    'android/app/src/main/res/layout/widget_companion_brief.xml',
    'android/app/src/main/res/xml/widget_companion_brief_info.xml',
  ];
  for (const rel of wajib) {
    assert.ok(existsSync(resolve(ROOT, rel)), `Berkas hilang: ${rel}`);
  }
});

await uji('2. AndroidManifest.xml & MainActivity.java mendaftarkan kedua widget & syncHomeWidgets', () => {
  const manifest = readFileSync(resolve(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('.FocusAgendaWidgetProvider'));
  assert.ok(manifest.includes('.CompanionBriefWidgetProvider'));
  assert.ok(manifest.includes('@xml/widget_focus_agenda_info'));
  assert.ok(manifest.includes('@xml/widget_companion_brief_info'));

  const mainAct = readFileSync(resolve(ROOT, 'android/app/src/main/java/id/hara/app/MainActivity.java'), 'utf8');
  assert.ok(mainAct.includes('public boolean syncHomeWidgets(String json)'));
  assert.ok(mainAct.includes('HaraWidgetStore.saveAndRefresh'));
});

await uji('3. sinkronWidgetAndroid mengirim snapshot JSON tervalidasi ke window.HaraNative.syncHomeWidgets', () => {
  let terkirim = '';
  window.HaraNative = {
    syncHomeWidgets(json) { terkirim = json; return true; },
  };
  const payload = bridgeMod.sinkronWidgetAndroid({
    fokusBadge: '2/3',
    fokus: [
      { teks: 'Selesaikan presentasi', selesai: true },
      { teks: 'Olahraga sore', selesai: true },
      { teks: 'Baca 10 halaman', selesai: false },
    ],
    agendaTeks: 'Rapat produk · 14:00',
    sahabatNama: 'Hara',
    ringkasFase: 'Briefing Pagi',
    sahabatSapa: 'Pagi! 2 dari 3 fokusmu sudah tuntas.',
  });

  assert.ok(terkirim, 'HaraNative.syncHomeWidgets wajib terpanggil');
  const parsed = JSON.parse(terkirim);
  assert.equal(parsed.fokusBadge, '2/3');
  assert.equal(parsed.fokus.length, 3);
  assert.equal(parsed.fokus[0].selesai, true);
  assert.equal(parsed.agendaTeks, 'Rapat produk · 14:00');
  assert.equal(payload.sahabatNama, 'Hara');
  delete window.HaraNative;
});

await uji('4. docs/app.js menangani aksi deep-link widget (fokus, asisten, jurnal, kalender)', () => {
  const appSrc = readFileSync(resolve(ROOT, 'docs/app.js'), 'utf8');
  assert.ok(appSrc.includes("aksi === 'asisten'"));
  assert.ok(appSrc.includes("aksi === 'kalender'"));
  assert.ok(appSrc.includes("aksi === 'jurnal'"));
  assert.ok(appSrc.includes("aksi === 'fokus'"));
});

console.log(`\nSemua ${lulus} uji Fase D (Android Native Widgets) LULUS.`);
