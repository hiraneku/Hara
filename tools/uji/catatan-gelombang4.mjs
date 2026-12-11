/* Pengujian Gelombang 4 Notes V2:
   4.1 Enkripsi nyata AES-GCM-256 catatan terkunci, PBKDF2, Recovery Key, Rate Limit & Auto-Lock
   4.2 Tag bersarang (#induk/anak), ganti nama/gabung/hapus tag massal, pohon ruang, & sunting inline Kanban/Properti
   4.3 Integrasi Android Share Sheet (ACTION_SEND), WebDAV via CapacitorHttp, & Ekspor PDF Native */

import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { webcrypto } from 'node:crypto';

let okN = 0, failN = 0;
function ok(nama, cond, info = '') {
  if (cond) { okN++; console.log('  OK ', nama); }
  else { failN++; console.error('  GAGAL', nama, info); }
}

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div><div id="pop" hidden></div><div id="toast"></div></body></html>', {
  url: 'https://hara.local/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.CustomEvent = dom.window.CustomEvent;
try { Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true }); } catch {}

const root = resolve(process.cwd(), 'docs');
const appSrc = readFileSync(resolve(root, 'app.js'), 'utf8');
const qvMatch = appSrc.match(/\?v=\d+/);
const qv = qvMatch ? qvMatch[0] : '';
const imp = rel => import(`file://${resolve(root, rel)}${qv}`);

/* ════════ 4.1 Keamanan Nyata Catatan Terkunci ════════ */
console.log('— 4.1 Keamanan nyata AES-GCM-256, Recovery Key, Rate Limit & Auto-Lock —');
{
  const {
    buatRecoveryKey, bungkusCatatanTerenkripsi, bukaCatatanTerenkripsi,
    gantiPinVault, cekTerkunciSementara, catatGagalPin, resetGagalPin,
  } = await imp('core/kunci-data.js');
  const { state } = await imp('core/store.js');
  const kunci = await imp('notes/kunci.js');

  const rk = buatRecoveryKey();
  ok('4.1a buatRecoveryKey berformat HARA-XXXX-XXXX-XXXX-XXXX tanpa karakter ambigu',
    /^HARA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(rk), rk);

  const noteRahasia = {
    id: 'n-vault-1',
    title: 'Kata Sandi Bank',
    blocks: [{ id: 'b1', type: 'paragraph', content: 'PIN ATM 987654 rahasia' }],
    props: [{ k: 'kategori', v: 'keuangan' }],
    tags: ['rahasia'],
    tagsManual: [],
    stickers: [],
  };
  /* Gunakan iterasi kecil agar uji cepat tetap menjalankan AES-GCM-256 + PBKDF2-SHA256 nyata */
  const vault = await bungkusCatatanTerenkripsi(noteRahasia, '4321', rk, { iterasi: 2000 });
  const rawVault = JSON.stringify(vault);
  ok('4.1b ciphertext AES-GCM-256 tidak membocorkan plaintext judul/isi',
    vault.v === 2 && vault.alg === 'AES-GCM-256' && !rawVault.includes('987654') && !rawVault.includes('Kata Sandi'));

  const bukaPin = await bukaCatatanTerenkripsi(vault, '4321', 'pin');
  ok('4.1c bukaCatatanTerenkripsi dengan PIN benar memulihkan isi utuh',
    bukaPin.title === 'Kata Sandi Bank' && bukaPin.blocks[0].content.includes('987654'));

  const bukaRec = await bukaCatatanTerenkripsi(vault, rk.toLowerCase().replace(/-/g, ' '), 'recovery');
  ok('4.1d bukaCatatanTerenkripsi dengan Recovery Key (fleksibel huruf/spasi) berhasil',
    bukaRec.title === 'Kata Sandi Bank');

  let gagalPin = false;
  try { await bukaCatatanTerenkripsi(vault, '0000', 'pin'); } catch { gagalPin = true; }
  ok('4.1e PIN salah ditolak AES-GCM', gagalPin);

  let gagalKorup = false;
  const korup = { ...vault, data: 'A' + vault.data.slice(1) };
  try { await bukaCatatanTerenkripsi(korup, '4321', 'pin'); } catch { gagalKorup = true; }
  ok('4.1f ciphertext yang dimodifikasi ditolak tag otentikasi GCM', gagalKorup);

  const vaultPinBaru = await gantiPinVault(vault, rk, '7788', 'recovery', { iterasi: 2000 });
  const bukaBaru = await bukaCatatanTerenkripsi(vaultPinBaru, '7788', 'pin');
  const bukaRecLagi = await bukaCatatanTerenkripsi(vaultPinBaru, rk, 'recovery');
  ok('4.1g gantiPinVault via Recovery Key memperbarui PIN tanpa merusak slot Recovery Key',
    bukaBaru.title === 'Kata Sandi Bank' && bukaRecLagi.title === 'Kata Sandi Bank');

  /* End-to-end pasangKunciDenganRecovery + pulihkanDenganRecoveryKey */
  state.notes = [noteRahasia];
  const resPasang = await kunci.pasangKunciDenganRecovery('n-vault-1', '1234', { iterasi: 2000 });
  ok('4.1h pasangKunciDenganRecovery menyegel brankas & membuat Recovery Key',
    resPasang.ok && resPasang.encrypted && kunci.punyaVaultEnkripsi('n-vault-1') && kunci.punyaRecoveryKey('n-vault-1'));

  const resPulih = await kunci.pulihkanDenganRecoveryKey('n-vault-1', resPasang.recoveryKey, '5678', { iterasi: 2000 });
  ok('4.1i pulihkanDenganRecoveryKey memverifikasi & menetapkan PIN baru',
    resPulih.ok && (await kunci.cocokPin('n-vault-1', '5678')) && !(await kunci.cocokPin('n-vault-1', '1234')));

  /* Rate Limit */
  const t0 = 1_700_000_000_000;
  resetGagalPin('n-rl');
  const g1 = catatGagalPin('n-rl', t0);
  const g2 = catatGagalPin('n-rl', t0 + 100);
  const g3 = catatGagalPin('n-rl', t0 + 200);
  const g4 = catatGagalPin('n-rl', t0 + 300);
  ok('4.1j rate limit backoff: percobaan 1-2 belum dikunci, ke-3 = 15s, ke-4 = 30s',
    !g1.terkunci && !g2.terkunci && g3.sisaMs === 15000 && g4.sisaMs === 30000);
  ok('4.1k cekTerkunciSementara aktif saat masih dalam jeda & bebas setelah resetGagalPin',
    cekTerkunciSementara('n-rl', t0 + 5000).terkunci === true &&
    (resetGagalPin('n-rl'), cekTerkunciSementara('n-rl', t0 + 5000).terkunci === false));

  /* Auto-Lock */
  kunci.setPengaturanAutoLock({ menit: 5, saatPindah: true });
  kunci.bukaSesi('n-vault-1');
  kunci._setAktivitasTerakhirUntukUji(t0);
  ok('4.1l periksaAutoLock tidak mengunci sebelum 5 menit, dan mengunci setelah >= 5 menit',
    kunci.periksaAutoLock(t0 + 4 * 60000) === false &&
    kunci.terbukaSesi('n-vault-1') === true &&
    kunci.periksaAutoLock(t0 + 6 * 60000) === true &&
    kunci.terbukaSesi('n-vault-1') === false);

  kunci.lepasKunci('n-vault-1');
}

/* ════════ 4.2 Organisasi Lanjut: Tag Bersarang, Tag Massal, Pohon Ruang & Kanban/Properti Inline ════════ */
console.log('— 4.2 Tag bersarang, tag massal, pohon ruang & sunting inline —');
{
  const { state } = await imp('core/store.js');
  const kunci = await imp('notes/kunci.js');
  const tags = await imp('notes/tags.js');
  const ruang = await imp('notes/ruang.js');
  const papan = await imp('notes/papan.js');

  ok('4.2a cocokTagHierarki mencocokkan eksak & sub-tag tanpa false positive prefix',
    tags.cocokTagHierarki('kuliah/biologi', 'kuliah') &&
    tags.cocokTagHierarki('kuliah/biologi/sel', 'kuliah/biologi') &&
    !tags.cocokTagHierarki('kuliah2', 'kuliah'));

  const pTag = tags.pohonTag([
    { nama: 'kuliah/fisika', jumlah: 1 },
    { nama: 'kuliah', jumlah: 2 },
    { nama: 'kuliah/biologi', jumlah: 3 },
  ]);
  ok('4.2b pohonTag mengurutkan induk sebelum anak dengan kedalaman akurat',
    pTag[0].nama === 'kuliah' && pTag[0].kedalaman === 0 && pTag[1].nama === 'kuliah/biologi' && pTag[1].kedalaman === 1);

  state.notes = [
    {
      id: 't1', title: 'Bio', updatedAt: 1,
      blocks: [{ id: 'b1', type: 'paragraph', content: 'Catatan <span class="tg">#kuliah/biologi</span>' }],
      tags: ['kuliah/biologi'], tagsManual: [], props: [{ k: 'status', v: 'draf' }],
    },
    {
      id: 't2', title: 'Umum', updatedAt: 2,
      blocks: [{ id: 'b2', type: 'paragraph', content: 'Jadwal <span class="tg">#kuliah</span> <span class="tg">#ujian</span>' }],
      tags: ['kuliah', 'ujian'], tagsManual: [], props: [{ k: 'status', v: 'proses' }],
    },
    {
      id: 't3', title: 'Terkunci', updatedAt: 3,
      blocks: [{ id: 'b3', type: 'paragraph', content: 'Rahasia <span class="tg">#kuliah</span>' }],
      tags: ['kuliah'], tagsManual: [], props: [],
    },
  ];
  await kunci.pasangKunci('t3', '1111');
  kunci.resetSesi();

  const jmlUbah = tags.gantiNamaTagMassal('kuliah', 'studi');
  ok('4.2c gantiNamaTagMassal mengubah #kuliah & #kuliah/biologi dan menjaga privasi catatan terkunci',
    jmlUbah === 2 &&
    state.notes[0].tags.includes('studi/biologi') &&
    state.notes[1].tags.includes('studi') &&
    state.notes[2].tags.includes('kuliah'),
    JSON.stringify(state.notes.map(n => n.tags)));

  const jmlGabung = tags.gabungTagMassal('ujian', 'studi');
  ok('4.2d gabungTagMassal menggabungkan #ujian ke #studi tanpa duplikat',
    jmlGabung === 1 && state.notes[1].tags.length === 1 && state.notes[1].tags[0] === 'studi');

  const jmlHapus = tags.hapusTagMassal('studi', true);
  ok('4.2e hapusTagMassal menghapus tag beserta sub-tag pada catatan terbuka',
    jmlHapus === 2 && state.notes[0].tags.length === 0 && state.notes[1].tags.length === 0);
  kunci.lepasKunci('t3');

  /* Pohon ruang: buat, ubah nama, ubah induk, anti-siklus */
  localStorage.removeItem('hara.v1.ruang');
  const rA = ruang.tambahRuang('Kerja');
  const rB = ruang.tambahRuang('Proyek', rA.id);
  const rC = ruang.tambahRuang('Pribadi');
  ok('4.2f ubahNamaRuang mengganti nama ruang', ruang.ubahNamaRuang(rC.id, 'Rumah') && ruang.daftarRuang().some(x => x.nama === 'Rumah'));
  ok('4.2g ubahIndukRuang menolak siklus (induk dipindah ke anaknya sendiri)',
    ruang.ubahIndukRuang(rA.id, rB.id) === false);
  ok('4.2h ubahIndukRuang memindahkan rC ke bawah rA & pohonRuang mencatat kedalaman',
    ruang.ubahIndukRuang(rC.id, rA.id) === true &&
    ruang.pohonRuang().find(x => x.id === rC.id)?.kedalaman === 1);

  /* Sunting inline properti & tambah cepat Kanban */
  const okInline = papan.ubahPropCatatanInline('t1', 'status', 'selesai');
  const baruKb = papan.buatCatatanDiKolom('status', 'draf', 'Kartu Baru Kanban');
  ok('4.2i sunting inline tabel properti & tambah cepat kartu Kanban bekerja langsung',
    okInline &&
    state.notes.find(n => n.id === 't1').props.find(p => p.k === 'status')?.v === 'selesai' &&
    baruKb && baruKb.title === 'Kartu Baru Kanban' && baruKb.props.find(p => p.k === 'status')?.v === 'draf');
}

/* ════════ 4.3 Integrasi Native Android & Ekspor PDF Native ════════ */
console.log('— 4.3 Android Share Sheet, WebDAV CapacitorHttp & Ekspor PDF Native —');
{
  const manifest = readFileSync(resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  const mainAct = readFileSync(resolve(process.cwd(), 'android/app/src/main/java/id/hara/app/MainActivity.java'), 'utf8');
  ok('4.3a AndroidManifest.xml mendeklarasikan intent-filter ACTION_SEND text/plain',
    manifest.includes('android.intent.action.SEND') && manifest.includes('text/plain'));
  ok('4.3b MainActivity.java menangani ACTION_SEND, consumePendingShare, dan PrintManager printNotePdf',
    mainAct.includes('tanganiIntentShare') && mainAct.includes('consumePendingShare') && mainAct.includes('printNotePdf') && mainAct.includes('PrintManager'));

  const bridge = await imp('core/android-bridge.js');
  const { state } = await imp('core/store.js');
  const nShare = bridge.buatCatatanDariShare({
    title: 'Artikel Belajar',
    text: 'Ringkasan penting\nhttps://example.org/artikel',
  });
  ok('4.3c buatCatatanDariShare membuat catatan baru dengan blok paragraf + bookmark URL',
    nShare && nShare.title === 'Artikel Belajar' &&
    nShare.blocks[0].type === 'paragraph' &&
    nShare.blocks[1].type === 'bookmark' &&
    nShare.blocks[1].meta.url === 'https://example.org/artikel' &&
    state.notes[0].id === nShare.id);

  /* Ekspor PDF Native Android vs fallback web */
  let dipanggilPdf = '';
  window.HaraNative = { printNotePdf: j => { dipanggilPdf = j; return true; } };
  const resAnd = bridge.eksporPdfNative('Laporan UTS');
  ok('4.3d eksporPdfNative memanggil HaraNative.printNotePdf di Android',
    resAnd.metode === 'android-native' && dipanggilPdf === 'Laporan UTS');

  delete window.HaraNative;
  let webPrintCalled = false;
  window.print = () => { webPrintCalled = true; };
  const resWeb = bridge.eksporPdfNative('Laporan Web');
  ok('4.3e eksporPdfNative fallback ke window.print() di browser',
    resWeb.metode === 'web-print' && webPrintCalled === true);

  /* WebDAV via CapacitorHttp di Android */
  const webdav = await imp('core/sinkronisasi-webdav.js');
  const reqLog = [];
  globalThis.Capacitor = {
    Plugins: {
      CapacitorHttp: {
        request: async opts => {
          reqLog.push(opts);
          if (opts.method === 'GET') {
            return { status: 200, headers: { etag: '"cap-v1"' }, data: JSON.stringify({ format: 'hara-sync', v: 1 }) };
          }
          if (opts.headers['If-Match'] === '"stale"') {
            return { status: 412, headers: { ETag: '"cap-v2"' }, data: '' };
          }
          return { status: 201, headers: { ETag: '"cap-v2"' }, data: '' };
        },
      },
    },
  };
  ok('4.3f transportWebdavAktif mendeteksi CapacitorHttp saat tersedia',
    webdav.transportWebdavAktif() === 'capacitor-http');
  const bacaCap = await webdav.bacaWebdav('https://dav.example.test/hara.json', { username: 'u', password: 'p' });
  const tulisCap = await webdav.tulisWebdav('https://dav.example.test/hara.json', { username: 'u', password: 'p' }, { ok: 1 }, '"cap-v1"');
  const konflikCap = await webdav.tulisWebdav('https://dav.example.test/hara.json', null, { ok: 1 }, '"stale"');
  ok('4.3g bacaWebdav & tulisWebdav lewat CapacitorHttp mengembalikan ETag & mendeteksi konflik 412',
    bacaCap.ada && bacaCap.etag === '"cap-v1"' && bacaCap.envelope.format === 'hara-sync' &&
    !tulisCap.konflik && tulisCap.etag === '"cap-v2"' &&
    konflikCap.konflik === true && reqLog.length === 3);
  delete globalThis.Capacitor;
}

console.log(`\nRingkasan Gelombang 4: ${okN} lolos, ${failN} gagal`);
if (failN > 0) process.exit(1);
