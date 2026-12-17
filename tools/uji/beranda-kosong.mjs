import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ajakanKosong } from '../../docs/home/kosong.js';
const tujuan = {
  hari:'[data-bh=buat-agenda]',agenda:'[data-bh=buat-agenda]',terlambat:'[data-bh=kalender]',
  fokus:'[data-f3=edit][data-idx="0"]',foto:'[data-pb=pilih-foto]',catatan:'[data-bh=buat-catatan]',
  habit:'[data-bwx=habit-edit]',musik:'[data-bh=musik-buka]',
};
for (const [id,sel] of Object.entries(tujuan)) {
  const el = JSDOM.fragment(ajakanKosong(id));
  assert.equal(el.querySelectorAll('button').length,1);
  const btn = el.querySelector(sel);
  assert.equal(btn.type,'button');
  assert.ok(btn.querySelector('strong').textContent.trim().length>1);
  assert.ok(btn.querySelector('svg[aria-hidden=true]'));
}
