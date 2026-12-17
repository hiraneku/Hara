// Regresi lintas kartu: interaksi lokal, pergantian periode dan penguncian.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const {window} = new JSDOM('<main id="bh-bento-wadah"></main>', {url:'https://hara.local'});
Object.assign(globalThis, {window,document:window.document,localStorage:window.localStorage,self:window});
const versi = readFileSync('docs/home/beranda.js','utf8').match(/\?v=\d+/)[0];
const muat = path => import(`../../docs/${path}.js${versi}`);
const B = await muat('home/beranda-bento');
const R = await muat('ritme/simpan');
const D = await muat('dompet/simpan');
const {tanggalHariIniISO} = await muat('ritme/logika');
const kunci = await muat('notes/kunci');
const cari = sel => document.querySelector(sel);
const tick = () => new Promise(resolve => setTimeout(resolve,0));
const Asli = Date;
let kini = new Asli(2026,11,16,10,59);
globalThis.Date = class extends Asli {
  constructor(...args) { super(...(args.length ? args : [kini.getTime()])); }
  static now() { return kini.getTime(); }
};
try {
  await D.tambahTransaksi({tanggal:tanggalHariIniISO(),tipe:'keluar',nominal:21000,judul:'Sarapan privat',kategori:'makanan'});
  await D.simpanDompet({...D.muatDompet(),sembunyiNominal:false});
  R.simpanCheckInMood({mood:'cerah',energi:4,catatan:'Jurnal rahasia'});
  B.pasangBentoBeranda();
  cari('main').innerHTML = B.bentoDeckHtml({});
  const dp = cari('[data-bn-dompet]');
  const rt = cari('[data-bn-ritme]');
  assert.ok(!document.body.innerHTML.includes('Sarapan privat'));
  dp.open = rt.open = true;
  await tick();
  assert.ok(dp.textContent.includes('Sarapan privat'));
  assert.ok(!rt.innerHTML.includes('Jurnal rahasia'));
  assert.ok(cari('[data-bn-energi="4"][aria-pressed=true]'));
  B.aturPresetFokus(15);
  B.segarkanPulse();
  assert.equal(cari('[data-bn-dompet]'),dp);
  assert.equal(cari('[data-bn-ritme]'),rt);
  cari('[data-bn=ritme-ukur-cepat]').click();
  assert.ok(cari('[data-bn-ritme]').open);
  assert.equal(cari('[data-bn-dompet]'),dp);
  kini = new Asli(2026,11,16,11,0);
  B.cekPeriodeBento();
  await tick();
  assert.ok(cari('[data-bn-ritme]').open);
  assert.equal(cari('[data-bn-energi]'),null);
  B.setMoodHariIni('tenang');
  await tick();
  assert.equal(R.muatRitme().jurnalMood[tanggalHariIniISO()].checkins.length,2);
  assert.ok(cari('[data-bn-dompet]').textContent.includes('Sarapan privat'));
  kini = new Asli(2026,11,17,0,1);
  B.cekPeriodeBento();
  assert.equal(cari('[data-bn-mood].on'),null);
  assert.equal(cari('[data-rt-item]').dataset.rtHari,'2026-12-17');
  await D.simpanDompet({...D.muatDompet(),sembunyiNominal:true});
  assert.equal(cari('[data-bn-dompet]'),null);
  assert.ok(!document.body.innerHTML.includes('Sarapan privat'));
  await R.aktifkanKunciRitme('UjiBento-123');
  R.kunciUlangRitme();
  assert.equal(cari('[data-bn-ritme]'),null);
  assert.equal(cari('[data-bn-mood]:enabled'),null);
  const n = {id:'privat',blocks:[{type:'todo',content:'Rahasia'}]};
  await kunci.pasangKunci(n.id,'1234');
  kunci.bukaSesi(n.id);
  assert.equal(B.hitungProgresTugas([n]).total,0);
  console.log('Bento: interaksi, siang, tengah malam, privasi dan sesi PIN lulus.');
} finally {
  globalThis.Date = Asli;
  window.close();
}
