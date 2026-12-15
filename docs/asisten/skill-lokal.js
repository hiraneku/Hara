/* Procedural Skill Cards — Pelajaran Lokal Pengguna (#14 AI Maou Genius v4).
   Menyimpan koreksi atau preferensi gaya/prosedur dari pengguna (mis. "saat merapikan email,
   pakai 3 poin singkat") di localStorage, dan HANYA menyuntikkannya ke prompt saat kata kuncinya
   relevan sehingga Maou makin pintar seiring dipakai tanpa menghabiskan token di obrolan biasa. */

const KUNCI_SKILL = 'hara.v4.asisten.skills';
const MAKS_SKILL = 40;

let cacheSkill = null;

function tokenRingan(s = '') {
  return [...new Set(String(s || '').toLowerCase().match(/[a-z0-9\u3040-\u9fff]{3,}/g) || [])].slice(0, 12);
}

export function muatSkillLokal() {
  if (cacheSkill) return cacheSkill;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_SKILL) : null;
    const arr = raw ? JSON.parse(raw) : [];
    cacheSkill = Array.isArray(arr) ? arr.filter(x => x && x.id && x.aturan) : [];
  } catch {
    cacheSkill = [];
  }
  return cacheSkill;
}

function simpanSkillLokal(arr) {
  cacheSkill = arr.slice(0, MAKS_SKILL);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_SKILL, JSON.stringify(cacheSkill));
  } catch { /* abaikan */ }
}

export function tambahSkillLokal({ judul = '', aturan = '', pemicu = '', karakterId = 'maou-sylvaine' } = {}) {
  const r = String(aturan || '').trim().slice(0, 260);
  if (!r) return null;
  const j = String(judul || r.slice(0, 48)).trim().slice(0, 64);
  const k = tokenRingan(`${j} ${pemicu} ${r}`);
  const arr = muatSkillLokal();
  const baru = {
    id: `sk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    karakterId: String(karakterId || 'maou-sylvaine'),
    judul: j,
    aturan: r,
    kataKunci: k,
    aktif: true,
    dibuatPada: Date.now(),
    dipakai: 0,
  };
  simpanSkillLokal([baru, ...arr.filter(x => x.aturan.toLowerCase() !== r.toLowerCase())]);
  return { ...baru };
}

export function hapusSkillLokal(id) {
  const arr = muatSkillLokal();
  const sisa = arr.filter(x => x.id !== id);
  if (sisa.length === arr.length) return false;
  simpanSkillLokal(sisa);
  return true;
}

export function cariSkillRelevan(pesan = '', karakterId = '', batas = 3) {
  const toks = new Set(tokenRingan(pesan));
  if (!toks.size) return [];
  const kandidat = [];
  for (const sk of muatSkillLokal()) {
    if (!sk.aktif) continue;
    if (sk.karakterId && karakterId && sk.karakterId !== '*' && sk.karakterId !== karakterId) continue;
    let cocok = 0;
    for (const kw of sk.kataKunci || []) if (toks.has(kw)) cocok++;
    if (cocok >= 1) kandidat.push({ sk, cocok });
  }
  kandidat.sort((a, b) => b.cocok - a.cocok || (b.sk.dipakai || 0) - (a.sk.dipakai || 0));
  return kandidat.slice(0, batas).map(x => ({ ...x.sk }));
}

export function formatSkillUntukPrompt(list = []) {
  if (!Array.isArray(list) || !list.length) return '';
  return 'Pelajaran & Preferensi Kerja Pengguna (ikuti saat relevan):\n'
    + list.map(s => `- ${s.judul}: ${s.aturan}`).join('\n');
}

export function resetCacheSkillUntukUji() {
  cacheSkill = null;
}
