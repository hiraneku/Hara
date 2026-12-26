import assert from 'node:assert/strict';
import fs from 'node:fs';

const V = fs.readFileSync(new URL('../../docs/app.js', import.meta.url), 'utf8').match(/\?v=(\d+)/)[1];
const { KAMUS_SLANG_TOPIK, keluargaKata, kanonikKata } = await import(`../../docs/asisten/kamus-topik.js?v=${V}`);
const { keluargaFuzzyKamus, pilihTokenFuzzy } = await import(`../../docs/asisten/fuzzy-topik.js?v=${V}`);
const { cocokTopik, pilihTokenDenganMode } = await import(`../../docs/asisten/padanan-topik.js?v=${V}`);

assert.deepEqual({ ...KAMUS_SLANG_TOPIK }, {
  ilus: 'ilustrasi', muzik: 'musik', cpek: 'capek', cpk: 'capek', tdr: 'tidur',
});
assert.equal(kanonikKata('ilus'), 'ilustrasi');
assert.equal(kanonikKata('muzik'), 'musik');
assert.equal(kanonikKata('cpek'), 'mood');
assert.equal(kanonikKata('tdr'), 'tidur');
assert.ok(keluargaKata('cpek').includes('capek'));

// Typo pada kueri resolving ke keluarga kamus, bukan hanya satu ejaan catatan.
assert.equal(keluargaFuzzyKamus('ilutrsi')[0], 'ilustrasi');
assert.equal(keluargaFuzzyKamus('senimann')[0], 'seniman');
assert.equal(keluargaFuzzyKamus('illustraton')[0], 'ilustrasi');
assert.deepEqual(keluargaFuzzyKamus('artistic'), []);
assert.deepEqual(keluargaFuzzyKamus('musim'), []);
assert.deepEqual(keluargaFuzzyKamus('muzik'), []); // pendek: hanya slang eksplisit

const lintas = new Map([
  ['ilustrasi', { nilai: 4 }],
  ['illustration', { nilai: 2 }],
  ['イラスト', { nilai: 3 }],
]);
assert.deepEqual(pilihTokenDenganMode('ilutrsi', lintas), { target: 'ilustrasi', mode: 'fuzzy' });
assert.deepEqual(pilihTokenDenganMode('ilutrsi', new Map([['illustration', { nilai: 2 }], ['イラスト', { nilai: 3 }]])), { target: 'イラスト', mode: 'fuzzy' });
assert.deepEqual(pilihTokenDenganMode('illustraton', new Map([['illustration', { nilai: 4 }]])), { target: 'illustration', mode: 'fuzzy' });
assert.deepEqual(pilihTokenDenganMode('senimann', new Map([['artist', { nilai: 2 }], ['アーティスト', { nilai: 3 }]])), { target: 'アーティスト', mode: 'fuzzy' });

// Fallback catatan tetap berada dalam keluarga topik yang sama.
assert.deepEqual(pilihTokenDenganMode('ilustrasi', new Map([['ilutrsi', { nilai: 4 }]])), { target: 'ilutrsi', mode: 'fuzzy' });
assert.deepEqual(pilihTokenDenganMode('seniman', new Map([['senimann', { nilai: 4 }]])), { target: 'senimann', mode: 'fuzzy' });
assert.equal(pilihTokenFuzzy('ilustrasi', new Map([['ilutrsi', { nilai: 4 }]]), 'ilustrasi'), 'ilutrsi');

// Anti false-positive: kata pendek dan varian yang terlalu jauh tidak diperluas.
assert.equal(pilihTokenDenganMode('artistic', new Map([['artist', { nilai: 4 }]])).mode, 'none');
assert.equal(pilihTokenDenganMode('musim', new Map([['musik', { nilai: 4 }]])).mode, 'none');
assert.equal(pilihTokenDenganMode('ide', new Map([['ida', { nilai: 4 }]])).mode, 'none');
assert.equal(pilihTokenDenganMode('seniman', new Map([['nama:seniman', { nilai: 4 }]])).mode, 'none');
assert.equal(pilihTokenDenganMode('イラスト', new Map([['イラストレーション', { nilai: 4 }]])).mode, 'none');

// Singkatan pendek hanya melalui daftar eksplisit, bukan fuzzy umum.
assert.deepEqual(pilihTokenDenganMode('muzik', new Map([['musik', { nilai: 4 }]])), { target: 'musik', mode: 'padanan' });
assert.deepEqual(pilihTokenDenganMode('cpek', new Map([['capek', { nilai: 4 }]])), { target: 'capek', mode: 'padanan' });
assert.deepEqual(pilihTokenDenganMode('tdr', new Map([['tidur', { nilai: 4 }]])), { target: 'tidur', mode: 'padanan' });
assert.deepEqual(pilihTokenDenganMode('seniman', new Map([['seniman', { nilai: 1 }], ['artist', { nilai: 9 }]])), { target: 'seniman', mode: 'exact' });

const fuzzy = cocokTopik(['ilutrsi'], new Map([['illustration', { nilai: 2 }]]), true);
assert.deepEqual(fuzzy.via, ['ilutrsi → illustration']);
assert.deepEqual(fuzzy.fuzzy, ['ilutrsi → illustration']);
assert.equal(cocokTopik(['ilutrsi'], new Map([['illustration', { nilai: 2 }]]), false), null);

console.log('OK');
