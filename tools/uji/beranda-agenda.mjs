import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
const {window} = new JSDOM('<main id="bh-root"></main>',{url:'https://hara.local'});
Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,self:window});
const v = readFileSync('docs/home/kalender-ringkas.js','utf8').match(/\?v=\d+/)[0];
const muat = path => import(`../../docs/${path}.js${v}`);
const {state} = await muat('core/store');
const {rangkumAgenda,kalenderRingkasHtml} = await muat('home/kalender-ringkas');
const {pasangKunci,bukaSesi} = await muat('notes/kunci');
const jam = h => new Date(2026,11,16,h,0,0);
const tugas = (content,checked=false) => ({type:'todo',content,meta:{checked}});
state.notes = [{id:'n',blocks:[tugas('2026-12-15 Kemarin'),tugas('2026-12-16 09:00 Pagi'),
  tugas('2026-12-16 14:00 Nanti'),tugas('2026-12-16 Selesai',true),
  ...Array.from({length:10},(_,i)=>tugas(`2026-12-16 Tugas ${i}`))]},
  {id:'privat',blocks:[tugas('2026-12-16 Rahasia')]}];
await pasangKunci('privat','1234'); bukaSesi('privat');
const acara = {judul:'Rapat <tim>',mulai:+jam(10),selesai:+jam(12),zonaWaktu:Intl.DateTimeFormat().resolvedOptions().timeZone};
state.acaraKalender = [acara,{...acara,judul:'Rahasia',catatanId:'privat'}];
state.blokKalender = [{...acara,judul:'Rahasia',tipe:'tugas',noteId:'privat'}];
const info = rangkumAgenda('hari',jam(11));
assert.deepEqual([info.total,info.selesai,info.terlambat,info.jumlah,info.rows.length],[13,1,2,13,8]);
assert.equal(info.berlangsung,true);
assert.equal(info.berikut.judul,acara.judul);
assert.equal(rangkumAgenda('hari',jam(12)).berikut.judul,'Nanti');
assert.equal(rangkumAgenda('terlambat',jam(15)).jumlah,3);
assert.equal(rangkumAgenda('hari',jam(24)).terlambat,13);
const html = kalenderRingkasHtml('hari',jam(11));
assert.ok(!html.includes('Rahasia') && !html.includes('<tim>'));
assert.ok(html.includes('Rapat &lt;tim&gt;'));
assert.equal((kalenderRingkasHtml('hari',jam(11),16).match(/class="bh-kalender-item"/g)||[]).length,13);
assert.equal(rangkumAgenda('terlambat',jam(11)).batas,+jam(14)+1);
console.log('Agenda: progres, tenggat, sorotan di luar 8 baris, kunci dan judul aman lulus.');
window.close();
