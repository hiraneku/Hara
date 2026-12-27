import assert from 'node:assert/strict';
import fs from 'node:fs';

const V = fs.readFileSync(new URL('../../docs/app.js', import.meta.url), 'utf8').match(/\?v=(\d+)/)[1];
const {
  tokenJepangTopik, tokenKataTopik, cocokAliasJepang, hitungAliasJepang,
} = await import(`../../docs/asisten/jepang-topik.js?v=${V}`);
const { tokenisasi, skorCocokTeks, skorCocokHibrida, ekspansiKueriSinonim } = await import(`../../docs/asisten/rag-lokal.js?v=${V}`);

const set = nilai => new Set(nilai);
assert.deepEqual(set(tokenJepangTopik('イラストを描く')), set(['イラスト']));
assert.deepEqual(set(tokenJepangTopik('音楽を聴く')), set(['音楽']));
assert.deepEqual(set(tokenJepangTopik('本を読む')), set(['本']));
assert.deepEqual(set(tokenJepangTopik('音楽です')), set(['音楽']));
assert.deepEqual(set(tokenJepangTopik('私の音楽')), set(['音楽']));
assert.deepEqual(set(tokenJepangTopik('音楽とアーティスト')), set(['音楽', 'アーティスト']));
assert.deepEqual(tokenJepangTopik('音楽家'), []);
assert.deepEqual(tokenJepangTopik('イラストレーション'), []);
assert.deepEqual(tokenJepangTopik('本好き'), []);

const tokenRun = [...tokenKataTopik('イラストを描く')];
assert.ok(tokenRun.includes('イラストを描く'));
assert.ok(tokenRun.includes('イラスト'));
assert.equal(cocokAliasJepang('音楽を聴く', '音楽'), true);
assert.equal(cocokAliasJepang('音楽家', '音楽'), false);
assert.equal(cocokAliasJepang('イラストを描く', 'イラスト'), true);
assert.equal(cocokAliasJepang('イラストレーション', 'イラスト'), false);
assert.equal(cocokAliasJepang('本を読む', '本'), true);
assert.equal(cocokAliasJepang('本好き', '本'), false);
assert.equal(cocokAliasJepang('music', '音楽'), false);
assert.equal(cocokAliasJepang('音楽', 'music'), null);
assert.equal(hitungAliasJepang('音楽と音楽', '音楽'), 2);

assert.ok(tokenisasi('イラストを描く').includes('イラスト'));
assert.ok(!tokenisasi('音楽家').includes('音楽'));
assert.ok(skorCocokTeks('音楽', { isi: '音楽を聴く' }) > 0);
assert.equal(skorCocokTeks('音楽', { isi: '音楽家' }), 0);
assert.ok(skorCocokTeks('イラスト', { isi: 'イラストを描く' }) > 0);
assert.equal(skorCocokTeks('イラスト', { isi: 'イラストレーション' }), 0);
assert.ok(skorCocokTeks('本', { isi: '本を読む' }) > 0);
assert.equal(skorCocokTeks('本', { isi: '本好き' }), 0);
assert.ok(skorCocokHibrida('音楽', { isi: '音楽を聴く' }) > 0);
assert.equal(skorCocokHibrida('音楽', { isi: '音楽家' }), 0);
assert.ok(ekspansiKueriSinonim('気分').includes('疲れ'));
assert.ok(!ekspansiKueriSinonim('illustration').includes('イラスト'));

console.log('OK');
