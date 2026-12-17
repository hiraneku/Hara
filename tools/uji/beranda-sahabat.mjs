/* Uji Regresi Widget "Sahabat Hara" (Companion Card — Beranda Paket 5.1):
   1. Widget 'sahabat' terdaftar pada URUTAN_WIDGET_BAWAAN & DAFTAR_WIDGET_BERANDA (default aktif).
   2. Render kartu Editorial Glass menampilkan karakter aktif, Sprite Pack ekspresi dinamis,
      relasi/tagline, sapaan adaptif Living Context, chip aksi cepat, & input Tanya Kilat.
   3. Quick Character Switcher 1-ketuk (putarKarakterBeranda) mengganti karakter aktif & memperbarui DOM.
   4. Chip aksi cepat kontekstual merespons musik aktif, agenda hari ini, & tugas terbuka.
   5. Anti-XSS total pada nama/tagline/sapaan karakter & paritas kamus i18n EN/JA 100%. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.FormData = dom.window.FormData;

const verMatch = fs.readFileSync('docs/home/beranda-sahabat.js', 'utf8').match(/\?v=\d+/);
const vq = verMatch ? verMatch[0] : '';

const {
  URUTAN_WIDGET_BAWAAN, DAFTAR_WIDGET_BERANDA, ambilTemaBeranda,
} = await import(`../../docs/home/beranda-tema.js${vq}`);
const {
  buatKarakter, karakterAktif, pilihKarakter, resetCacheKarakter,
} = await import(`../../docs/asisten/karakter.js${vq}`);
const {
  segarkanSahabatDOM, sahabatWidgetHtml, susunAksiCepatSahabat, ringkasSuasanaSahabat, putarKarakterBeranda,
} = await import(`../../docs/home/beranda-sahabat.js${vq}`);
const { EN } = await import(`../../docs/core/bahasa-en.js${vq}`);
const { JA } = await import(`../../docs/core/bahasa-ja.js${vq}`);

let lulus = 0;
function uji(nama, fn) {
  fn();
  console.log('  ✓', nama);
  lulus++;
}

console.log('=== Uji Beranda Paket 5.1: Widget "Sahabat Hara" (Companion Card) ===');

uji('1. Slot widget "sahabat" terdaftar lengkap di beranda-tema.js & aktif default', () => {
  assert.ok(URUTAN_WIDGET_BAWAAN.includes('sahabat'), 'sahabat ada di URUTAN_WIDGET_BAWAAN');
  assert.ok(DAFTAR_WIDGET_BERANDA.some(w => w.id === 'sahabat' && w.bawaan === true), 'sahabat terdaftar sebagai widget bawaan');
  const tema = ambilTemaBeranda();
  assert.equal(tema.widget.tampil.sahabat, true, 'tampil.sahabat aktif default');
});

uji('2. Render Companion Card memuat karakter, Sprite Pack ekspresi, relasi, sapaan, chip & input Tanya Kilat', () => {
  resetCacheKarakter();
  const spriteLarut = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  const kar = buatKarakter({
    nama: 'Yuki Senja',
    tagline: 'Teman menulis malam',
    aksen: '#8CC8F0',
    relasi: { status: 'Sahabat dekat', tingkatAkrab: 90, moodDefault: 'Tenang' },
    avatar: {
      jenis: 'gambar',
      dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAAC',
      ekspresiSprites: { larut: spriteLarut },
    },
  });
  pilihKarakter(kar.id);

  /* Jam 23:00 -> ekspresi larut malam memakai spriteLarut */
  const malam = new Date(2026, 11, 14, 23, 15, 0);
  const html = sahabatWidgetHtml(ambilTemaBeranda(), malam);
  assert.ok(html.includes('id="bh-sahabat-card"'), 'kartu sahabat dirender');
  assert.ok(html.includes('Yuki Senja'), 'nama karakter tampil');
  assert.ok(html.includes('Sahabat dekat · Tenang'), 'relasi & mood tampil');
  assert.ok(html.includes(spriteLarut), 'Sprite Pack ekspresi larut malam otomatis dipakai');
  assert.ok(html.includes('id="bh-sahabat-form"') && html.includes('id="bh-sahabat-input"'), 'kotak Tanya Kilat hadir');
  assert.ok(html.includes('data-comp="ganti-kar"'), 'tombol Quick Character Switcher hadir');
});

uji('3. Quick Character Switcher 1-ketuk mengganti karakter aktif berurutan', () => {
  const sebelum = karakterAktif().id;
  const sesudah = putarKarakterBeranda();
  assert.notEqual(sesudah.id, sebelum, 'karakter berpindah ke karakter berikutnya');
  assert.equal(karakterAktif().id, sesudah.id, 'karakter aktif tersimpan konsisten');
});

uji('4. Chip aksi cepat & badge suasana adaptif terhadap musik, agenda, dan tugas', () => {
  const lc = {
    musik: { sedangPutar: true, judul: 'Midnight City Lo-Fi' },
    agendaHariIni: [{ judul: 'Review Desain', waktuLabel: '14:00' }],
    tugasTerbuka: 4,
  };
  const aksi = susunAksiCepatSahabat(lc, { nama: 'Hara' });
  assert.equal(aksi.length, 4, 'menghasilkan 4 chip kontekstual');
  assert.ok(aksi.some(a => a.label.includes('Tugas (4)')), 'chip tugas menampilkan jumlah aktual');
  assert.ok(aksi.some(a => a.teks.includes('Midnight City Lo-Fi')), 'chip bahas lagu membawa judul lagu aktif');

  const su = ringkasSuasanaSahabat(lc);
  assert.equal(su.ikon, '♪');
  assert.ok(su.teks.includes('Midnight City Lo-Fi'), 'badge suasana menyorot lagu yang sedang diputar');
});

uji('5. Anti-XSS total & paritas 100% kamus i18n EN & JA untuk docs/home/beranda-sahabat.js', () => {
  const karXss = buatKarakter({
    nama: '<img src=x onerror=alert(1)>',
    tagline: '<script>evil()</script>',
  });
  pilihKarakter(karXss.id);
  const html = sahabatWidgetHtml(ambilTemaBeranda());
  assert.ok(!html.includes('<script>') && !html.includes('<img src=x'), 'anti-XSS: HTML mentah di-escape');

  const src = fs.readFileSync('docs/home/beranda-sahabat.js', 'utf8');
  const re = /\btr\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
  const missEn = [];
  const missJa = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    const k = m[2].replace(/\\'/g, "'").replace(/\\"/g, '"');
    if (!(k in EN)) missEn.push(k);
    if (!(k in JA)) missJa.push(k);
  }
  assert.deepEqual(missEn, [], `Kunci hilang EN: ${missEn.join(', ')}`);
  assert.deepEqual(missJa, [], `Kunci hilang JA: ${missJa.join(', ')}`);
});

pilihKarakter('hara');

const {izinSahabat,ubahIzinSahabat,konteksSahabat} = await import(`../../docs/home/izin-sahabat.js${vq}`);
uji('6. Izin kartu terpisah dan tunduk pada batas Asisten',()=>{
  const mati = {agenda:false,tugas:false,musik:false};
  assert.deepEqual(izinSahabat(),mati);
  for (const k of Object.keys(mati)) assert.ok(ubahIzinSahabat(k,true));
  assert.deepEqual(izinSahabat(),{agenda:true,tugas:true,musik:true});
  assert.deepEqual(izinSahabat({izinKonteksHidup:true,izinKalender:false,izinMusik:false}),{...mati,tugas:true});
  assert.deepEqual(Object.keys(konteksSahabat(new Date(),{izinKonteksHidup:false})),['faseWaktu']);
  assert.equal(ubahIzinSahabat('mood',true),false);
  localStorage.setItem('hara.sahabat.izin.v1','{');
  assert.deepEqual(izinSahabat(),mati);
  localStorage.removeItem('hara.sahabat.izin.v1');
});
uji('7. Mode Sahabat: satu tampilan, formulir hanya untuk kartu dan penuh',()=>{
  const tema = ambilTemaBeranda();
  for (const mode of ['avatar','compact','hero','pixel','melayang','penuh','kartu']) {
    tema.sahabat.mode = mode;
    const html = sahabatWidgetHtml(tema);
    assert.ok(html.includes(`bt-${mode}`));
    assert.equal(html.includes('bh-sahabat-form'),['penuh','kartu'].includes(mode));
  }
  tema.widget.tampil.sahabat = false;
  assert.equal(sahabatWidgetHtml(tema),'');
});
uji('8. Paket Maou memakai ilustrasi sesuai mode dan indikator malam',()=>{
  pilihKarakter('maou-sylvaine');
  const tema = ambilTemaBeranda();
  for (const [mode,aset] of Object.entries({hero:'hero.webp',penuh:'penuh.webp',melayang:'chibi.webp',pixel:'avatar.jpg'})) {
    tema.sahabat.mode = mode;
    const html = sahabatWidgetHtml(tema,new Date(2026,0,1,23));
    assert.ok(html.includes(`asisten/aset/maou-${aset}`));
    assert.ok(html.includes('bh-comp-expr-larut'));
    assert.ok(fs.existsSync(`docs/asisten/aset/maou-${aset}`));
  }
});
const {pantauSahabat,lepasGerakSahabat,rayakanSahabat} = await import(`../../docs/home/gerak-sahabat.js${vq}`);
uji('9. Animasi mengikuti visibilitas, izin, hemat dan pelepasan kartu',()=>{
  let lapor, lepas = 0;
  window.IntersectionObserver = class {
    constructor(cb) { lapor = cb; }
    observe() {}
    disconnect() { lepas++; }
  };
  Object.defineProperty(document,'hidden',{configurable:true,value:false});
  const el = document.createElement('div');
  document.body.append(el);
  pantauSahabat(el);
  lapor([{target:el,isIntersecting:true}]);
  assert.ok(el.classList.contains('bt-hidup'));
  rayakanSahabat();
  assert.ok(!el.classList.contains('bt-rayakan'));
  ubahIzinSahabat('tugas',true);
  el.classList.add('bh-gerak-hemat');
  rayakanSahabat();
  assert.ok(!el.classList.contains('bt-rayakan'));
  el.classList.remove('bh-gerak-hemat');
  rayakanSahabat();
  assert.ok(el.classList.contains('bt-rayakan'));
  lapor([{target:el,isIntersecting:false}]);
  assert.equal(el.className,'');
  lepasGerakSahabat();
  assert.equal(lepas,1);
  lapor([{target:el,isIntersecting:true}]);
  assert.equal(el.className,'');
});
const {pesanSahabat} = await import(`../../docs/home/sapaan-sahabat.js${vq}`);
uji('10. Satu saran, batas agenda, fase dan jam tenang',()=>{
  const d = new Date(2026,11,17,9);
  const agenda = {judul:'Rapat',mulai:+d+3600000};
  const lc = {faseWaktu:'pagi',agendaHariIni:[agenda],tugasTerbuka:2,musik:{sedangPutar:true,judul:'Lagu'}};
  const pilih = hening=>pesanSahabat(lc,d,{maou:true,hening});
  assert.equal(pilih().jenis,'agenda');
  assert.equal(pilih(true).jenis,undefined);
  agenda.mulai++;
  assert.equal(pilih().jenis,'tugas');
  agenda.mulai = +d-1000;
  lc.tugasTerbuka = 0;
  assert.equal(pilih().jenis,'musik');
  delete lc.musik;
  const pagi = pilih().teks;
  assert.equal(pagi,pilih().teks);
  d.setDate(18);
  assert.notEqual(pagi,pilih().teks);
});
const {jedaSaran,sedangJeda} = await import(`../../docs/home/sapaan-sahabat.js${vq}`);
uji('11. Tunda tepat 30 menit atau sampai tengah malam lokal',()=>{
  const d = new Date(2026,11,17,23,45);
  assert.ok(jedaSaran('nanti',d));
  assert.ok(sedangJeda(new Date(+d+1799999)));
  assert.ok(!sedangJeda(new Date(+d+1800000)));
  assert.ok(jedaSaran('tutup',d));
  assert.ok(sedangJeda(new Date(2026,11,17,23,59)));
  assert.ok(!sedangJeda(new Date(2026,11,18)));
});
const {perilaku,simpanPerilaku,tenangLokal,waktuSaran} = await import(`../../docs/home/perilaku-sahabat.js${vq}`);
uji('12. Preferensi lokal, batas waktu saran dan jam tenang lintas malam',()=>{
  const jam = (h,m=0)=>new Date(2026,11,17,h,m);
  assert.ok(!simpanPerilaku('mulai','25:00'));
  assert.ok(simpanPerilaku('tenang',true));
  assert.ok(simpanPerilaku('saran','jarang'));
  const p = perilaku();
  assert.ok(tenangLokal(p,jam(22)) && tenangLokal(p,jam(5,59)));
  assert.ok(!tenangLokal(p,jam(6)));
  assert.ok(waktuSaran(p,jam(9,14)));
  assert.ok(!waktuSaran(p,jam(9,15)) && !waktuSaran(p,jam(10)));
  p.akhir=p.mulai;
  assert.ok(tenangLokal(p,jam(12)));
});
uji('13. Draf tidak berpindah pemilik dan bertahan saat mode berganti',()=>{
  const w = document.createElement('div');
  w.id = 'bh-sahabat-wadah';
  document.body.append(w);
  const tema = ambilTemaBeranda();
  const input = ()=>w.querySelector('#bh-sahabat-input');
  const awal = karakterAktif().id;
  segarkanSahabatDOM(tema);
  input().value = 'Draf pribadi';
  tema.sahabat.mode = 'avatar';
  segarkanSahabatDOM(tema);
  putarKarakterBeranda();
  tema.sahabat.mode = 'kartu';
  segarkanSahabatDOM(tema);
  assert.equal(input().value,'');
  pilihKarakter(awal);
  segarkanSahabatDOM(tema);
  assert.equal(input().value,'Draf pribadi');
  input().value = '';
  tema.sahabat.mode = 'penuh';
  segarkanSahabatDOM(tema);
  assert.equal(input().value,'');
  w.remove();
});
console.log(`✓ ${lulus} uji Sahabat Hara lulus`);
