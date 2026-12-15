/* Registri Konteks Layar 3-Lapis (0 dependensi, 100% lokal & hemat token):
   - Lapis 1 (where): layar aktif, sub-tab, modal terbuka
   - Lapis 2 (state): ringkasan status non-sensitif (mis. periode, mata uang, jumlah halaman)
   - Lapis 3 (selection): objek yang sedang dipilih/disentuh (mis. teks blok, balon Zine, lagu aktif)
   Menghormati privasi AES-GCM: jika modul mengirim { terkunci: true }, detail sensitif dipangkas otomatis.
   Mendukung Lazy Snapshot Freeze agar seleksi tidak hilang saat pengguna mengetik di overlay asisten. */

const penyedia = new Map();
let snapshotBeku = null;
let modulBekuId = '';

const MAKS_TEKS_SELEKSI = 360;
const MAKS_LABEL = 90;

function potong(s, maks = MAKS_TEKS_SELEKSI) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  return t.length > maks ? t.slice(0, maks - 1).trim() + '…' : t;
}

function sanitasiAksiCepat(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const a of list.slice(0, 6)) {
    if (!a || !a.label) continue;
    const label = potong(a.label, 42);
    const prompt = typeof a.prompt === 'string' ? potong(a.prompt, 240) : '';
    const aksi = typeof a.aksi === 'string' ? a.aksi.trim().slice(0, 48) : '';
    if (!prompt && !aksi && typeof a.jalankan !== 'function') continue;
    out.push({
      id: String(a.id || aksi || label).slice(0, 48),
      label,
      prompt,
      aksi,
      kirimLangsung: a.kirimLangsung !== false,
      ...(typeof a.jalankan === 'function' ? { jalankan: a.jalankan } : {}),
    });
  }
  return out;
}

/**
 * Normalisasi objek konteks layar 3-lapis dari sebuah modul.
 * Menjamin privasi: ketika `terkunci === true`, seluruh `state` & `selection` sensitif dibuang.
 */
export function normalisasiKonteksLayar(modulId, mentah = {}) {
  const id = String(modulId || '').trim().toLowerCase() || 'home';
  if (!mentah || typeof mentah !== 'object') {
    return {
      modul: id,
      namaModul: id,
      terkunci: false,
      tab: '',
      modal: '',
      label: id,
      state: {},
      selection: null,
      chips: [],
      diambilPada: Date.now(),
    };
  }
  const terkunci = !!mentah.terkunci;
  const namaModul = potong(mentah.namaModul || id, 40) || id;
  const tab = terkunci ? '' : potong(mentah.tab || '', 32);
  const modal = terkunci ? '' : potong(mentah.modal || '', 32);

  if (terkunci) {
    return {
      modul: id,
      namaModul,
      terkunci: true,
      tab: '',
      modal: '',
      label: potong(`${namaModul} · Terkunci`, MAKS_LABEL),
      state: {},
      selection: null,
      chips: sanitasiAksiCepat(mentah.chips),
      diambilPada: Date.now(),
    };
  }

  const state = {};
  if (mentah.state && typeof mentah.state === 'object') {
    for (const [k, v] of Object.entries(mentah.state).slice(0, 10)) {
      if (v === undefined || v === null || v === '') continue;
      if (typeof v === 'number' || typeof v === 'boolean') state[k] = v;
      else state[k] = potong(v, 80);
    }
  }

  let selection = null;
  if (mentah.selection && typeof mentah.selection === 'object') {
    const teks = potong(mentah.selection.teks || '', MAKS_TEKS_SELEKSI);
    const jenis = potong(mentah.selection.jenis || '', 32);
    const judul = potong(mentah.selection.judul || '', 72);
    const targetId = String(mentah.selection.id || '').slice(0, 64);
    const ekstra = {};
    if (mentah.selection.ekstra && typeof mentah.selection.ekstra === 'object') {
      for (const [k, v] of Object.entries(mentah.selection.ekstra).slice(0, 8)) {
        if (v === undefined || v === null || v === '') continue;
        ekstra[k] = (typeof v === 'number' || typeof v === 'boolean') ? v : potong(v, 60);
      }
    }
    if (teks || judul || jenis || targetId) {
      selection = {
        jenis,
        id: targetId,
        judul,
        teks,
        ekstra,
        ...(typeof mentah.selection.terapkan === 'function' ? { terapkan: mentah.selection.terapkan } : {}),
      };
    }
  }

  const bagianLabel = [namaModul];
  if (tab) bagianLabel.push(tab);
  if (selection?.judul) bagianLabel.push(selection.judul);
  else if (modal) bagianLabel.push(modal);
  const label = potong(mentah.label || bagianLabel.join(' · '), MAKS_LABEL);

  return {
    modul: id,
    namaModul,
    terkunci: false,
    tab,
    modal,
    label,
    state,
    selection,
    chips: sanitasiAksiCepat(mentah.chips),
    diambilPada: Date.now(),
  };
}

/** Daftarkan fungsi penyedia konteks layar untuk sebuah modul (id: 'notes', 'dompet', 'ritme', 'zine', dst.). */
export function daftarkanKonteksLayar(modulId, fn) {
  const id = String(modulId || '').trim().toLowerCase();
  if (!id || typeof fn !== 'function') return () => {};
  penyedia.set(id, fn);
  return () => {
    if (penyedia.get(id) === fn) penyedia.delete(id);
  };
}

export function daftarModulKonteks() {
  return [...penyedia.keys()];
}

/** Ambil konteks segar dari modul layar aktif (tanpa menyentuh DOM lintas modul). */
export function ambilKonteksLayarAktif(layarAktif = 'home') {
  const id = String(layarAktif || 'home').trim().toLowerCase();
  const kunci = penyedia.has(id)
    ? id
    : (id.startsWith('musik') && penyedia.has('musik') ? 'musik'
      : (id === 'editor' && penyedia.has('notes') ? 'notes'
        : (id.startsWith('ujian') && penyedia.has('ujian') ? 'ujian' : id)));
  const fn = penyedia.get(kunci);
  if (!fn) return normalisasiKonteksLayar(id, { namaModul: id });
  try {
    const raw = fn(id);
    return normalisasiKonteksLayar(raw?.modul || kunci, raw);
  } catch {
    return normalisasiKonteksLayar(id, { namaModul: id });
  }
}

/** Bekukan snapshot saat overlay asisten dibuka agar seleksi teks/panel tidak hilang saat fokus input. */
export function bekukanKonteksLayar(layarAktif = 'home') {
  snapshotBeku = ambilKonteksLayarAktif(layarAktif);
  modulBekuId = snapshotBeku.modul;
  return snapshotBeku;
}

export function ambilKonteksBeku() {
  return snapshotBeku;
}

export function lepasBekuKonteksLayar() {
  const lama = snapshotBeku;
  snapshotBeku = null;
  modulBekuId = '';
  return lama;
}

export function modulBekuSaatIni() {
  return modulBekuId;
}

/**
 * Susun teks ringkas (~60–150 token) untuk disisipkan ke system prompt / Context Budget Manager.
 * Selalu aman terhadap modul terkunci AES-GCM.
 */
export function formatKonteksLayarUntukPrompt(ctx, maksChars = 680) {
  if (!ctx || typeof ctx !== 'object') return '';
  if (ctx.terkunci) {
    return potong(`[Layar Aktif: ${ctx.namaModul || ctx.modul} (TERKUNCI AES-GCM — jangan menebak atau membocorkan isinya; arahkan pengguna membuka kunci bila perlu).]`, maksChars);
  }
  const baris = [`[Layar Aktif: ${ctx.namaModul || ctx.modul}${ctx.tab ? ` · tab ${ctx.tab}` : ''}${ctx.modal ? ` · modal ${ctx.modal}` : ''}]`];
  const stEntries = Object.entries(ctx.state || {});
  if (stEntries.length) {
    baris.push('Keadaan: ' + stEntries.map(([k, v]) => `${k}=${v}`).join(', '));
  }
  if (ctx.selection) {
    const s = ctx.selection;
    const head = [s.jenis, s.judul].filter(Boolean).join(': ');
    if (head) baris.push(`Fokus/Pilihan: ${head}`);
    const ex = Object.entries(s.ekstra || {});
    if (ex.length) baris.push('Detail fokus: ' + ex.map(([k, v]) => `${k}=${v}`).join(', '));
    if (s.teks) baris.push(`Teks terpilih/aktif: "${s.teks}"`);
  }
  const gabung = baris.join('\n');
  return gabung.length > maksChars ? gabung.slice(0, Math.max(1, maksChars - 1)).trim() + '…' : gabung;
}

/** Ambil chip cepat bawaan bila modul tidak mendaftarkan chip khusus. */
export function resetRegistriKonteksUntukUji() {
  penyedia.clear();
  snapshotBeku = null;
  modulBekuId = '';
}
