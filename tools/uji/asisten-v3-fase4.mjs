/* Uji otomatis AI Hara v3 — Fase 4 (Quiet Brilliance Engine — 7 Pilar):
   1. Adaptive Cognitive Depth (ringkas | sedang | mendalam).
   2. Proactive Intent & Subtext Reading (berisiko, kelelahan, ambigu, XY problem, lintas giliran).
   3. Multi-Domain Mastery (5 ranah Playbooks: teknis, strategi, riset, kreativitas, high_eq).
   4. Smart Auto-Memory Anti-Noise (tolak fana, hipotesis, API key/secret) & Fuzzy Recall 2-kompartemen.
   5. Smart Multi-Step Tool Orchestration Planner (tool Hara + Web Opsional).
   6. Self-Verification & Honest Epistemics (cek aritmetika + klaim tool palsu + info terkini).
   7. Socratic & Adaptive Teaching.
   8. Integrasi Layer 2 ramah KV-cache (system[0] identik lintas ranah/kedalaman) & UI chat netral. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
assert.ok(V, 'Versi V di docs/app.js harus terbaca');

const { karakterAktif, resetCacheKarakter } = await import(`../../docs/asisten/karakter.js?v=${V}`);
const {
  PLAYBOOK_DOMAIN_5, deteksiKedalamanKognitif, analisisSubteksDanBlindSpot,
  deteksiDomainKeahlian, adalahKandidatNoiseMemori, rencanakanLangkahTool,
  deteksiKlaimFaktaTerkini, verifikasiJawabanMandiri, deteksiNiatBelajar,
  susunBlokBrillianceDinamis,
} = await import(`../../docs/asisten/brilliance.js?v=${V}`);
const {
  tambahFaktaUser, tambahEpisodikManual, cariProfilRelevan, cariEpisodikRelevan,
  ekstrakKandidatMemoriDariSesi, resetCacheMemori,
} = await import(`../../docs/asisten/memori.js?v=${V}`);
const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js?v=${V}`);
const { inspeksiPromptPenuh } = await import(`../../docs/asisten/inspektor.js?v=${V}`);
const { renderAsisten } = await import(`../../docs/asisten/layar.js?v=${V}`);

let lulus = 0;
let gagal = 0;

async function uji(nama, fn) {
  try {
    await fn();
    console.log(`  OK  ${nama}`);
    lulus++;
  } catch (e) {
    console.error(`  FAIL ${nama}:`, e);
    gagal++;
  }
}

function bersih() {
  localStorage.clear();
  resetCacheKarakter();
  resetCacheMemori();
}

console.log('Uji AI Hara v3 — Fase 4 (Quiet Brilliance Engine — 7 Pilar)');

await uji('1. Adaptive Cognitive Depth (ringkas | sedang | mendalam)', () => {
  assert.equal(deteksiKedalamanKognitif('Halo pagi!'), 'ringkas');
  assert.equal(deteksiKedalamanKognitif('Jelaskan cara kerja indeks database'), 'sedang');
  assert.equal(deteksiKedalamanKognitif('Bandingkan arsitektur dan trade-off migrasi monolit ke microservices'), 'mendalam');
});

await uji('2. Proactive Intent & Subtext Reading', () => {
  assert.ok(analisisSubteksDanBlindSpot('Langsung hapus semua file lama tanpa backup saja').some(s => s.id === 'keputusan_berisiko'));
  assert.ok(analisisSubteksDanBlindSpot('Aku begadang lagi biar bisa push terus sampai selesai').some(s => s.id === 'kelelahan_tersembunyi'));
  assert.ok(analisisSubteksDanBlindSpot('Semua penting, bingung pilih prioritas yang mana').some(s => s.id === 'ambigu_multi_tujuan'));
  assert.ok(analisisSubteksDanBlindSpot('Mau pakai regex buat parse HTML aja').some(s => s.id === 'xy_problem'));
  const lintas = analisisSubteksDanBlindSpot('ya udah bingung', [{ peran: 'user', teks: 'Aku capek banget dan stres' }, { peran: 'assistant', teks: 'Pelan-pelan ya.' }]);
  assert.ok(lintas.some(s => s.id === 'butuh_ruang_tenang'));
});

await uji('3. Multi-Domain Mastery (5 ranah Playbooks)', () => {
  assert.equal(Object.keys(PLAYBOOK_DOMAIN_5).length, 5);
  assert.equal(deteksiDomainKeahlian('Ada bug error stack trace di JavaScript')?.id, 'teknis');
  assert.equal(deteksiDomainKeahlian('Bagaimana strategi memilih prioritas roadmap?')?.id, 'strategi');
  assert.equal(deteksiDomainKeahlian('Tolong riset sumber dan ringkas dokumen ini')?.id, 'riset');
  assert.equal(deteksiDomainKeahlian('Ayo brainstorm ide cerita dan karakter baru')?.id, 'kreativitas');
  assert.equal(deteksiDomainKeahlian('Aku sedih dan capek banget malam ini')?.id, 'high_eq');
});

await uji('4. Smart Auto-Memory Anti-Noise (tolak fana/hipotesis/API key) & Fuzzy Recall 2-kompartemen', () => {
  bersih();
  assert.equal(adalahKandidatNoiseMemori('Aku lagi makan nasi goreng'), true);
  assert.equal(adalahKandidatNoiseMemori('Kalau aku jadi presiden nanti'), true);
  assert.equal(adalahKandidatNoiseMemori('api key saya sk-1234567890abcdefghijklmnop'), true);
  assert.equal(adalahKandidatNoiseMemori('kata kunci owner: bulan tenang'), true);
  assert.equal(adalahKandidatNoiseMemori('Menyukai / hobi: membaca buku sejarah klasik'), false);

  const hasilEkstrak = ekstrakKandidatMemoriDariSesi({
    id: 's_noise',
    karakterId: 'maou-sylvaine',
    kompartemen: 'ordinary',
    pesan: [
      { peran: 'user', teks: 'Aku suka banget baca novel fantasi di malam hujan.' },
      { peran: 'user', teks: 'Kalau aku suka terbang di luar angkasa.' },
      { peran: 'user', teks: 'Aku suka sk-1234567890abcdefghijklmnop' },
      { peran: 'user', teks: 'Aku lagi makan siang sekarang.' },
    ],
  }, { kompartemen: 'ordinary' });
  assert.equal(hasilEkstrak.fakta.length, 1, 'Hanya fakta tahan lama non-rahasia yang lolos');
  assert.ok(hasilEkstrak.fakta[0].isi.toLowerCase().includes('novel fantasi'));

  /* Fuzzy recall tetap terisolasi ketat per kompartemen */
  for (let i = 0; i < 10; i++) {
    tambahFaktaUser({ kategori: 'lainnya', isi: `Fakta umum filler nomor ${i}`, kompartemen: 'ordinary' });
  }
  tambahFaktaUser({ kategori: 'minat', isi: 'Gemar belajar astronomi klasik', kompartemen: 'ordinary' });
  tambahFaktaUser({ kategori: 'identitas', isi: 'Rahasia astronomi privat owner', kompartemen: 'owner' });
  tambahEpisodikManual({ judul: 'Diskusi Perpustakaan', ringkasan: 'Membahas buku sejarah Sylvaine', karakterId: 'maou-sylvaine', kompartemen: 'ordinary' });
  tambahEpisodikManual({ judul: 'Privat Owner', ringkasan: 'Catatan sejarah rahasia Hira', karakterId: 'maou-sylvaine', kompartemen: 'owner' });

  const prof = cariProfilRelevan('astrnomi', 3, { kompartemen: 'ordinary' });
  assert.ok(prof.some(p => p.isi.includes('astronomi klasik')), 'Fuzzy recall menemukan fakta ordinary dengan typo');
  assert.ok(!prof.some(p => p.isi.includes('privat owner')), 'Fuzzy recall tidak pernah membocorkan kompartemen owner');

  const epi = cariEpisodikRelevan('sejrah', 'maou-sylvaine', 3, { kompartemen: 'ordinary' });
  assert.ok(epi.some(e => e.judul === 'Diskusi Perpustakaan'));
  assert.ok(!epi.some(e => e.judul === 'Privat Owner'));
});

await uji('5. Multi-Step Tool Orchestration Planner', () => {
  const planWeb = rencanakanLangkahTool('Cari web info terbaru lalu simpan jadi catatan', { izinkanWeb: true });
  assert.deepEqual(planWeb, ['web_cari', 'catatan_buat']);

  const planOffline = rencanakanLangkahTool('Cari web info terbaru lalu simpan jadi catatan', { izinkanWeb: false });
  assert.deepEqual(planOffline, ['catatan_buat'], 'Saat offline, web_cari tidak boleh dimasukkan ke rencana');

  const planMusik = rencanakanLangkahTool('Putar musik tenang lalu pasang sleep timer dan slowed reverb');
  assert.ok(planMusik.includes('musik_cari_putar') && planMusik.includes('musik_sleep_timer') && planMusik.includes('musik_atur_efek'));
});

await uji('6. Self-Verification & Honest Epistemics', () => {
  assert.equal(deteksiKlaimFaktaTerkini('Berapa harga emas hari ini?'), true);
  assert.equal(deteksiKlaimFaktaTerkini('Bagaimana cuaca sekarang?'), true);

  const vToolPalsu = verifikasiJawabanMandiri('Sudah kubuatkan catatan belanja buatmu.', { adaTool: false });
  assert.equal(vToolPalsu.dikoreksi, true);
  assert.ok(vToolPalsu.temuan.some(t => t.jenis === 'klaim_tool_tanpa_eksekusi'));
  assert.ok(vToolPalsu.teks.includes('belum benar-benar menjalankan'));

  const vToolAsli = verifikasiJawabanMandiri('Sudah kubuatkan catatan belanja buatmu.', { adaTool: true });
  assert.equal(vToolAsli.dikoreksi, false);

  const vMath = verifikasiJawabanMandiri('Hasilnya jelas 12 * 4 = 46.', { adaTool: false });
  assert.equal(vMath.dikoreksi, true);
  assert.ok(vMath.teks.includes('48'), 'Koreksi aritmetika deterministik harus memperbaiki 12 * 4 = 48');

  const vInfo = susunBlokBrillianceDinamis({ pesanUser: 'Berapa harga dolar hari ini?', sumberWebAda: false });
  assert.equal(vInfo.meta.butuhWebTerkini, true);
  assert.ok(vInfo.teks.includes('Epistemik jujur'));
});

await uji('7. Socratic & Adaptive Teaching', () => {
  assert.equal(deteksiNiatBelajar('Ajari aku pelan-pelan cara kerja rekursi'), true);
  const b = susunBlokBrillianceDinamis({ pesanUser: 'Ajari aku pelan-pelan cara kerja rekursi' });
  assert.equal(b.meta.modeSokratik, true);
  assert.ok(b.teks.includes('Sokratik'));
});

await uji('8. KV-cache system[0] tetap identik lintas ranah/kedalaman, Inspektor lengkap, & UI chat netral', () => {
  bersih();
  const maou = karakterAktif();
  const c1 = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Halo pagi', modePrompt: 'padat', sertakanRag: false });
  const c2 = rakitKonteksOptimal({ karakter: maou, pesanTerbaru: 'Bandingkan arsitektur dan trade-off bug SQL lalu ajari aku pelan-pelan', modePrompt: 'padat', sertakanRag: false });
  assert.equal(c1.pesan[0].content, c2.pesan[0].content, 'Layer 1 system[0] wajib tetap identik');
  assert.equal(c2.dipicu.kedalamanKognitif, 'mendalam');
  assert.equal(c2.dipicu.domainKeahlian, 'teknis');
  assert.equal(c2.dipicu.modeSokratik, true);
  assert.ok(c2.pesan.slice(1, -1).some(m => m.content.startsWith('[Quiet Brilliance]')));

  const insp = inspeksiPromptPenuh(maou, { pesanUji: 'Bagaimana strategi dan trade-off keputusan besar ini?' });
  assert.ok(insp.pesan.some(p => p.label === 'Quiet Brilliance (v3 Fase 4)'));

  const wrap = document.getElementById('wrap');
  wrap.innerHTML = renderAsisten();
  assert.ok(!/Quiet Brilliance|Sokratik|Mode Owner|Mode Tamu/i.test(wrap.innerHTML));
  assert.ok(!wrap.innerHTML.includes('🔒'));
});

console.log(`\nSelesai: ${lulus} lulus, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
