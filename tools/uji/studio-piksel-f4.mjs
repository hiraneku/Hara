/**
 * Uji otomatis Studio Piksel Fase 4 (Timeline Animasi, Cel Matrix, Linked Cel, Frame Tags, Onion Skinning, & Pemutar).
 */
import assert from 'node:assert/strict';
import {
  buatProyekBaru, ambilCelAktif, komposisiFrame, buatRiwayat, buatSnapshotStruktur,
  tambahLayer,
} from '../../docs/pixel/mesin.js';
import {
  tambahFrame, duplikatFrame, hapusFrame, geserUrutanFrame,
  aturDurasiFrame, aturFpsSemuaFrame,
  tautkanCel, lepasTautanCel, statusTautanCel, celBerisiPiksel,
  tambahTag, hapusTag,
  daftarFrameOnion, buatBufferOnionTint, langkahFrameBerikutnya,
} from '../../docs/pixel/animasi.js';
import { serialisasiProyek, deserialisasiProyek } from '../../docs/pixel/simpan.js';
import { renderIsiTimeline } from '../../docs/pixel/panel-timeline.js';
import { hexKeU32, u32KeRgba } from '../../docs/pixel/warna.js';

let lulus = 0;
function uji(nama, fn) {
  fn();
  lulus++;
  console.log(`  ✓ ${nama}`);
}

console.log('=== Uji Studio Piksel Fase 4 (Animasi & Timeline) ===');

uji('P4.1a Frame CRUD, Durasi/FPS, Urutan, & Structural Undo/Redo', () => {
  const p = buatProyekBaru({ nama: 'Anim', lebar: 8, tinggi: 8 });
  const merah = hexKeU32('#ef7d57');
  ambilCelAktif(p).buf[0] = merah;

  const riw = buatRiwayat();
  const s0 = buatSnapshotStruktur(p);

  const f2 = tambahFrame(p, { durasi: 150, salin: false });
  assert.equal(p.frame.length, 2);
  assert.equal(p.frameAktif, 1);
  assert.equal(f2.durasi, 150);
  assert.equal(ambilCelAktif(p).buf[0], 0); // frame kosong!

  const f3 = duplikatFrame(p, 0);
  assert.equal(p.frame.length, 3);
  assert.equal(p.frameAktif, 1); // disisipkan tepat setelah frame 0
  assert.equal(ambilCelAktif(p).buf[0], merah); // salinan deep copy!
  ambilCelAktif(p).buf[0] = 0;
  p.frameAktif = 0;
  assert.equal(ambilCelAktif(p).buf[0], merah); // frame 0 utuh!

  // Geser urutan & atur FPS massal
  assert.equal(geserUrutanFrame(p, 0, 2), true);
  assert.equal(aturDurasiFrame(p, 2, 200), true);
  assert.equal(p.frame[2].durasi, 200);
  assert.equal(aturFpsSemuaFrame(p, 10), true);
  assert.ok(p.frame.every(f => f.durasi === 100));

  const s1 = buatSnapshotStruktur(p);
  riw.dorongStruktur(s0, s1);

  assert.equal(riw.undo(p), true);
  assert.equal(p.frame.length, 1);
  assert.equal(riw.redo(p), true);
  assert.equal(p.frame.length, 3);

  // Hapus sampai 1 tersisa, pastikan frame terakhir tidak bisa dihapus
  assert.equal(hapusFrame(p, 2), true);
  assert.equal(hapusFrame(p, 1), true);
  assert.equal(p.frame.length, 1);
  assert.equal(hapusFrame(p, 0), false);
});

uji('P4.1b Linked Cel berbagi piksel live, Unlink memisahkan, & Hapus frame induk re-anchor aman', () => {
  const p = buatProyekBaru({ lebar: 6, tinggi: 6 });
  const c1 = hexKeU32('#38b764');
  const c2 = hexKeU32('#41a6f6');
  ambilCelAktif(p).buf[1] = c1;

  tambahFrame(p, { salin: false }); // F2 (idx 1)
  tambahFrame(p, { salin: false }); // F3 (idx 2)

  // Tautkan F2 & F3 ke F1
  assert.equal(tautkanCel(p, 0, 1, 0), true);
  assert.equal(tautkanCel(p, 0, 2, 1), true); // rantai otomatis di-resolve ke F1!
  assert.equal(statusTautanCel(p, 0, 0).induk, true);
  assert.equal(statusTautanCel(p, 0, 1).tertaut, true);

  // Edit pada F2 langsung tercermin di F1 dan F3!
  p.frameAktif = 1;
  ambilCelAktif(p).buf[2] = c2;
  assert.equal(komposisiFrame(p, 0)[2], c2);
  assert.equal(komposisiFrame(p, 2)[2], c2);

  // Hapus F1 (induk): F2 harus otomatis jadi pemilik buffer baru dan F3 tetap tertaut ke F2!
  assert.equal(hapusFrame(p, 0), true);
  assert.equal(p.frame.length, 2);
  assert.equal(komposisiFrame(p, 0)[1], c1);
  assert.equal(komposisiFrame(p, 0)[2], c2);
  assert.equal(komposisiFrame(p, 1)[2], c2);

  // Unlink F3 (sekarang idx 1) lalu ubah: tidak boleh memengaruhi idx 0!
  assert.equal(lepasTautanCel(p, 0, 1), true);
  assert.equal(statusTautanCel(p, 0, 1).tertaut, false);
  p.frameAktif = 1;
  ambilCelAktif(p).buf[2] = 0;
  assert.equal(komposisiFrame(p, 0)[2], c2);
  assert.equal(komposisiFrame(p, 1)[2], 0);
});

uji('P4.1c Frame Tags (idle/walk/attack) & penyesuaian rentang otomatis saat tambah/hapus frame', () => {
  const p = buatProyekBaru({ lebar: 8, tinggi: 8 });
  tambahFrame(p); tambahFrame(p); tambahFrame(p); // total 4 frame (0..3)
  const tIdle = tambahTag(p, { nama: 'idle', dari: 0, ke: 1 });
  const tWalk = tambahTag(p, { nama: 'walk', dari: 2, ke: 3 });
  assert.equal(p.tags.length, 2);
  assert.equal(tIdle.dari, 0);
  assert.equal(tWalk.ke, 3);

  // Sisip frame di indeks 1 (aktif di 0): rentang idle melebar jadi 0..2, walk bergeser ke 3..4!
  p.frameAktif = 0;
  tambahFrame(p);
  assert.equal(p.tags[0].dari, 0);
  assert.equal(p.tags[0].ke, 2);
  assert.equal(p.tags[1].dari, 3);
  assert.equal(p.tags[1].ke, 4);

  // Hapus frame 0: idle menyusut 0..1, walk bergeser ke 2..3
  hapusFrame(p, 0);
  assert.equal(p.tags[0].dari, 0);
  assert.equal(p.tags[0].ke, 1);
  assert.equal(p.tags[1].dari, 2);
  assert.equal(p.tags[1].ke, 3);

  assert.equal(hapusTag(p, tIdle.id), true);
  assert.equal(p.tags.length, 1);
});

uji('P4.2 Onion Skinning berwarna (Merah sebelum, Biru sesudah, peluruhan opasitas, & Loop)', () => {
  const p = buatProyekBaru({ lebar: 4, tinggi: 4 });
  const putih = hexKeU32('#ffffff');
  ambilCelAktif(p).buf[0] = putih; // F0
  tambahFrame(p); // F1
  ambilCelAktif(p).buf[1] = putih;
  tambahFrame(p); // F2
  ambilCelAktif(p).buf[2] = putih;
  tambahFrame(p); // F3

  p.frameAktif = 2;
  const list = daftarFrameOnion(p, { jumlahSebelum: 2, jumlahSesudah: 1, opasitas: 0.4, loop: false });
  assert.equal(list.length, 3);
  assert.deepEqual(list.map(x => [x.frameIdx, x.jenis]), [
    [0, 'sebelum'],
    [1, 'sebelum'],
    [3, 'sesudah'],
  ]);
  // Frame yang lebih dekat (jarak 1) harus lebih pekat dari jarak 2
  assert.ok(list[1].opasitas > list[0].opasitas);

  // Tint merah untuk sebelum & biru untuk sesudah
  const bufSeb = buatBufferOnionTint(p, 1, list[1].tint, list[1].opasitas);
  const rgbaSeb = u32KeRgba(bufSeb[1]);
  assert.ok(rgbaSeb.r > rgbaSeb.b && rgbaSeb.a > 0 && rgbaSeb.a < 180);

  const bufSes = buatBufferOnionTint(p, 2, list[2].tint, list[2].opasitas);
  const rgbaSes = u32KeRgba(bufSes[2]);
  assert.ok(rgbaSes.b > rgbaSes.r && rgbaSes.a > 0 && rgbaSes.a < 180);

  // Loop wrap di frame 0 harus melihat frame terakhir (3) sebagai 'sebelum'
  p.frameAktif = 0;
  const listLoop = daftarFrameOnion(p, { jumlahSebelum: 1, jumlahSesudah: 1, loop: true });
  assert.equal(listLoop[0].frameIdx, 3);
  assert.equal(listLoop[0].jenis, 'sebelum');
});

uji('P4.3 Pemutar Real-Time: urutan akurat untuk Loop, Ping-Pong, & Reverse', () => {
  // Loop pada [0..2]: 0 -> 1 -> 2 -> 0
  let st = { frame: 0, arah: 1 };
  const seqLoop = [];
  for (let i = 0; i < 4; i++) {
    st = langkahFrameBerikutnya(st.frame, st.arah, 0, 2, 'loop');
    seqLoop.push(st.frame);
  }
  assert.deepEqual(seqLoop, [1, 2, 0, 1]);

  // Ping-Pong pada [1..3]: 1 -> 2 -> 3 -> 2 -> 1 -> 2
  st = { frame: 1, arah: 1 };
  const seqPP = [];
  for (let i = 0; i < 5; i++) {
    st = langkahFrameBerikutnya(st.frame, st.arah, 1, 3, 'pingpong');
    seqPP.push(st.frame);
  }
  assert.deepEqual(seqPP, [2, 3, 2, 1, 2]);

  // Reverse pada [0..2]: 2 -> 1 -> 0 -> 2
  st = { frame: 2, arah: -1 };
  const seqRev = [];
  for (let i = 0; i < 3; i++) {
    st = langkahFrameBerikutnya(st.frame, st.arah, 0, 2, 'reverse');
    seqRev.push(st.frame);
  }
  assert.deepEqual(seqRev, [1, 0, 2]);
});

uji('P4.4 Persistensi Serialisasi (Tags + Linked Cel + Backward Compat) & Render Panel Timeline 100% SVG', () => {
  const p = buatProyekBaru({ nama: 'Hero', lebar: 8, tinggi: 8 });
  tambahLayer(p, 'Senjata');
  ambilCelAktif(p).buf[0] = hexKeU32('#ffcd75');
  tambahFrame(p);
  tautkanCel(p, 1, 1, 0);
  tambahTag(p, { nama: 'attack', dari: 0, ke: 1 });

  const ser = serialisasiProyek(p);
  const pulih = deserialisasiProyek(ser);
  assert.equal(pulih.tags.length, 1);
  assert.equal(pulih.tags[0].nama, 'attack');
  assert.equal(statusTautanCel(pulih, 1, 1).tertaut, true);
  assert.equal(celBerisiPiksel(pulih, pulih.layer[1].id, pulih.frame[1].id), true);

  // Kompatibilitas mundur proyek tanpa tags & celLinks
  delete ser.tags;
  delete ser.celLinks;
  const lama = deserialisasiProyek(ser);
  assert.deepEqual(lama.tags, []);
  assert.deepEqual(lama.celLinks, {});

  // Render Panel Timeline 100% SVG (0 emoji)
  const html = renderIsiTimeline(pulih, { modePutar: 'pingpong', onionAktif: true, tagAktifId: '' }, false);
  assert.ok(html.includes('px-tl-matrix'));
  assert.ok(html.includes('attack'));
  assert.ok(html.includes('#i-play'));
  assert.ok(html.includes('#i-fwd'));
  assert.ok(html.includes('#i-link'));
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(html), 'Panel Timeline wajib 100% SVG, 0 emoji');
});

console.log(`\nSemua ${lulus}/6 uji Studio Piksel Fase 4 LULUS!`);
