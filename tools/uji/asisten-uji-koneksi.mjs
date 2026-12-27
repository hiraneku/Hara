import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f5/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const { simpanSetelanLlm, ujiKoneksiEndpoint } = await import(`../../docs/asisten/mesin-llm.js?v=${V}`);

const origFetch = globalThis.fetch;
function pasangFetch(handler) {
  const bodies = [];
  globalThis.fetch = w.fetch = async (url, opsi = {}) => {
    const body = JSON.parse(String(opsi.body || '{}'));
    bodies.push(body);
    return handler(body, bodies.length);
  };
  return bodies;
}
const respJson = (status, obj) => ({
  ok: status >= 200 && status < 300,
  status,
  async json() { return obj; },
  async text() { return JSON.stringify(obj); },
});

/* 1 — Router ketat (kasus laporan perangkat): percobaan pertama dengan
    enable_thinking ditolak 400, retry tanpa parameter itu diterima.
    Body probe wajib minimal: tanpa temperature/stream eksplisit. */
simpanSetelanLlm({
  endpointAktif: true, endpointUrl: 'https://router.bynara.id/v1',
  endpointModel: 'glm-5.3-flash-free', endpointApiKey: 'uji-key',
});
let bodies = pasangFetch((body, ke) =>
  (ke === 1 && body.enable_thinking === false)
    ? respJson(400, { error: { message: 'unknown parameter enable_thinking' } })
    : respJson(200, { choices: [{ message: { content: 'OK' } }] }));
let hasil = await ujiKoneksiEndpoint();
assert.equal(hasil.ok, true, 'retry tanpa enable_thinking harus lolos: ' + hasil.pesan);
assert.equal(bodies.length, 2);
assert.equal(bodies[0].enable_thinking, false);
assert.equal(bodies[1].enable_thinking, undefined);
for (const b of bodies) {
  assert.equal(b.temperature, undefined, 'probe tidak boleh mengirim temperature (router free menolak 0)');
  assert.equal(b.stream, undefined, 'probe tidak boleh mengirim stream eksplisit');
  assert.equal(b.model, 'glm-5.3-flash-free');
  assert.equal(b.messages[0].role, 'user');
}

/* 2 — Model non-GLM di URL non-bynara: satu panggilan, tanpa enable_thinking. */
simpanSetelanLlm({
  endpointAktif: true, endpointUrl: 'https://api.openai.com/v1',
  endpointModel: 'gpt-uji', endpointApiKey: 'uji-key',
});
bodies = pasangFetch(() => respJson(200, { choices: [{ message: { content: 'OK' } }] }));
hasil = await ujiKoneksiEndpoint();
assert.equal(hasil.ok, true);
assert.equal(bodies.length, 1);
assert.equal(bodies[0].enable_thinking, undefined);
assert.equal(bodies[0].temperature, undefined);

/* 3 — Penolakan permanen tetap dilaporkan apa adanya. */
bodies = pasangFetch(() => respJson(400, { error: { message: 'The model rejected this request' } }));
hasil = await ujiKoneksiEndpoint();
assert.equal(hasil.ok, false);
assert.ok(String(hasil.pesan).includes('The model rejected'), 'pesan galat router diteruskan: ' + hasil.pesan);

globalThis.fetch = origFetch;
console.log('asisten-uji-koneksi: PASS');
