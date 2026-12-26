import assert from 'node:assert/strict';
import fs from 'node:fs';

const V = fs.readFileSync(new URL('../../docs/app.js', import.meta.url), 'utf8').match(/\?v=(\d+)/)[1];
const {
  KELOMPOK_TOPIK, KELOMPOK_SINONIM, normalisasiKata, keluargaKata,
  kanonikKata, statistikKamus,
} = await import(`../../docs/asisten/kamus-topik.js?v=${V}`);
const { cocokTopik, pilihToken } = await import(`../../docs/asisten/padanan-topik.js?v=${V}`);

assert.equal(normalisasiKata('  ILLUSTRATION  '), 'illustration');
assert.equal(normalisasiKata('Cafe\u0301'), 'café');
assert.deepEqual(statistikKamus(), { topik: 29, sinonim: 8 });
assert.ok(Object.isFrozen(KELOMPOK_TOPIK));
assert.ok(Object.isFrozen(KELOMPOK_SINONIM));

// Setiap alias harus unik dalam lingkupnya dan berupa token tunggal.
for (const [nama, kelompok] of [['topik', KELOMPOK_TOPIK], ['sinonim', KELOMPOK_SINONIM]]) {
  const terlihat = new Map();
  for (const [i, grup] of kelompok.entries()) {
    assert.ok(grup.length > 1, `${nama} grup ${i + 1} kosong`);
    assert.equal(grup[0], normalisasiKata(grup[0]));
    for (const alias of grup) {
      assert.ok(alias && !/\s/u.test(alias), `${nama}: ${alias}`);
      assert.ok(!terlihat.has(alias), `${nama}: alias ganda ${alias}`);
      terlihat.set(alias, grup[0]);
    }
  }
}

assert.deepEqual(keluargaKata('ILLUSTRATION'), KELOMPOK_TOPIK[0]);
assert.equal(kanonikKata('イラスト'), 'ilustrasi');
assert.equal(kanonikKata('design'), 'desain');
assert.equal(kanonikKata('design', 'sinonim'), 'proyek');
assert.deepEqual(keluargaKata('illustration', 'sinonim'), []);
assert.deepEqual(keluargaKata('illustration', 'lingkup-tidak-ada'), []);
assert.deepEqual(keluargaKata('illustration-extra'), []);
assert.deepEqual(keluargaKata('イラストを描く'), []);

const lokasi = new Map([
  ['artist', { nilai: 1 }],
  ['アーティスト', { nilai: 3 }],
]);
assert.equal(pilihToken('SENIMAN', lokasi), 'アーティスト');
assert.equal(pilihToken('artist', lokasi), 'artist');
assert.equal(pilihToken('seniman', new Map()), 'seniman');
assert.equal(pilihToken('artistic', new Map([['artist', { nilai: 9 }]])), 'artistic');
const cocok = cocokTopik(['seniman', 'favorit'], new Map([
  ['アーティスト', { nilai: 2 }],
  ['お気に入り', { nilai: 4 }],
]), true);
assert.deepEqual(cocok.via, ['seniman → アーティスト', 'favorit → お気に入り']);
assert.equal(cocok.skor, 6);
assert.equal(cocokTopik(['seniman'], new Map([['artist', { nilai: 1 }]]), false), null);
assert.equal(cocokTopik(['SENIMAN'], new Map([['seniman', { nilai: 2 }]]), false).skor, 2);

console.log('OK');
