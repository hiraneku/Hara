import { jedaKilas, aturKilas } from './jeda-kilas.js?v=20261216024527';
import { ajakanKosong } from './kosong.js?v=20261216024527';
import { apakahRitmeTerenkripsi, muatRitme, toggleHabitTanggal } from '../ritme/simpan.js?v=20261216024527';
import { RUANG_CORETAN, namaCoretan } from './ruang-coretan.js?v=20261216024527';
/**
 * 3 Widget Opsional Beranda (Paket 4):
 *   1. Coretan Cepat (Mini Scratchpad) — auto-save + 1-ketuk ubah jadi Catatan Penuh
 *   2. Kebiasaan Harian (Habit Dots) — 3–6 lingkaran kebiasaan + pelacak streak nyata
 *   3. Kilas Balik Catatan (Rediscover) — kutipan arsip catatan lama (hormati privasi/kunci)
 */

import { t as tr } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { cur, go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { terlihat } from '../notes/kunci.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { tangkapCepat } from '../notes/inbox-cerdas.js?v=20261216024527';

const KUNCI_CORETAN = 'hara.beranda.coretan.v1';
const KUNCI_HABIT = 'hara.beranda.habit.v1';

const HABIT_BAWAAN = [
  { id: 'h-air',   nama: 'Minum Air',   riwayat: [] },
  { id: 'h-baca',  nama: 'Baca 15m',    riwayat: [] },
  { id: 'h-gerak', nama: 'Gerak Tubuh', riwayat: [] },
  { id: 'h-karya', nama: 'Karya Harian', riwayat: [] },
];

const ICO = {
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  flame: '<path d="M12 3c2 3.2 5 5.6 5 9.5a5 5 0 0 1-10 0c0-2 .9-3.8 2-5 .3 1.4 1.3 2.2 2.2 2.2C10.5 7.6 11 5.2 12 3z"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  dice: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  edit: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
};
const svg = k => `<svg class="bh-wx-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ''}</svg>`;

export function isoLokalHari(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const t = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${t}`;
}

function geserHariIso(iso, delta) {
  const [y, m, t] = String(iso).split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, (t || 1) + delta);
  return isoLokalHari(d);
}

/**
 * Hitung streak kebiasaan beruntun hingga hari ini (atau kemarin bila hari ini belum dicentang).
 */
export function hitungStreakHabit(riwayat = [], hariIni = isoLokalHari()) {
  const set = new Set(Array.isArray(riwayat) ? riwayat : []);
  let cursor = set.has(hariIni) ? hariIni : geserHariIso(hariIni, -1);
  let streak = 0;
  while (set.has(cursor) && streak < 365) {
    streak++;
    cursor = geserHariIso(cursor, -1);
  }
  return streak;
}

/* ── 1. Coretan Cepat (Mini Scratchpad) ── */
function kunciCoretan(id) {
  if (!RUANG_CORETAN.includes(id)) throw new RangeError('ID coretan');
  return id === 'coretan' ? KUNCI_CORETAN : `${KUNCI_CORETAN}.${id}`;
}
export function ambilCoretan(id = 'coretan') {
  const key = kunciCoretan(id);
  try { return String(localStorage.getItem(key) || ''); } catch { return ''; }
}
export function simpanCoretan(teks, id = 'coretan') {
  const key = kunciCoretan(id);
  const bersih = String(teks || '').slice(0, 1200);
  try { localStorage.setItem(key, bersih); } catch { return null; }
  return bersih;
}

export function coretanWidgetHtml(tema, id = 'coretan') {
  const sufiks = id === 'coretan' ? '' : `-${id}`;
  if (tema?.widget?.tampil?.[id] !== true) return '';
  const isi = ambilCoretan(id);
  return `<section class="bh-kartu bh-wx bh-wx-coretan" id="bh-wx-${id}" data-ruang="${id}" aria-label="${esc(tr(namaCoretan(id)))}">
    <div class="bh-wx-head">
      <div class="bh-wx-title">${svg('pen')}<span>${esc(tr(namaCoretan(id)))}</span></div>
      <div class="bh-wx-acts">
        <span class="bh-wx-cnt" id="bh-wx-ccnt${sufiks}">${isi.length}</span>
        <button type="button" class="bh-wx-btn" ${isi.trim() ? '' : 'hidden'} data-bwx="coretan-hapus" title="${esc(tr('Bersihkan'))}">${esc(tr('Bersihkan'))}</button>
        <button type="button" class="bh-wx-btn pri" data-bwx="coretan-simpan">${svg('note')}<span>${esc(tr('Jadi Catatan'))}</span></button>
      </div>
    </div>
    <textarea class="bh-wx-ta" id="bh-wx-ta${sufiks}" aria-label="${esc(tr(namaCoretan(id)))}" rows="3" maxlength="1200" placeholder="${esc(tr('Tulis ide mendadak, angka sementara, atau daftar kilat…'))}">${esc(isi)}</textarea>
  </section>`;
}

/* ── 2. Kebiasaan Harian (Habit Dots) ── */
let modeEditHabit = false;

export function ambilDaftarHabit() {
  if (apakahRitmeTerenkripsi()) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_HABIT) || 'null');
    if (Array.isArray(raw) && raw.length) {
      return raw
        .filter(x => x && typeof x.id === 'string' && typeof x.nama === 'string')
        .map(x => ({
          id: x.id,
          nama: x.nama.trim().slice(0, 22),
          riwayat: Array.isArray(x.riwayat) ? [...new Set(x.riwayat)].slice(-60) : [],
        }))
        .slice(0, 6);
    }
  } catch {}
  return HABIT_BAWAAN.map(x => ({ ...x, riwayat: [] }));
}

function tulisDaftarHabit(daftar) {
  try { localStorage.setItem(KUNCI_HABIT, JSON.stringify(daftar.slice(0, 6))); } catch {}
}

export function toggleHabitHariIni(id, hariIni = isoLokalHari()) {
  const daftar = ambilDaftarHabit();
  const item = daftar.find(x => x.id === id);
  if (!item) return null;
  if (localStorage.getItem('hara.v1.ritme') && muatRitme()?.habits.some(h => h.id === id)) {
    const h = toggleHabitTanggal(id,hariIni);
    document.dispatchEvent(new window.Event('bh-habit-ubah'));
    return {item:h, selesai:h.riwayat.includes(hariIni), streak:hitungStreakHabit(h.riwayat,hariIni)};
  }
  const idx = item.riwayat.indexOf(hariIni);
  if (idx >= 0) item.riwayat.splice(idx, 1);
  else item.riwayat.push(hariIni);
  tulisDaftarHabit(daftar);
  return { item, selesai: idx < 0, streak: hitungStreakHabit(item.riwayat, hariIni) };
}

export function tambahHabitBaru(nama) {
  if (apakahRitmeTerenkripsi()) return null;
  const bersih = String(nama || '').trim().slice(0, 22);
  if (!bersih) return null;
  const daftar = ambilDaftarHabit();
  if (daftar.length >= 6) return null;
  const baru = { id: 'h-' + Date.now().toString(36), nama: bersih, riwayat: [] };
  daftar.push(baru);
  tulisDaftarHabit(daftar);
  return baru;
}

export function hapusHabitById(id) {
  const daftar = ambilDaftarHabit();
  const sisa = daftar.filter(x => x.id !== id);
  if (sisa.length === daftar.length || sisa.length === 0) return false;
  tulisDaftarHabit(sisa);
  return true;
}

export function habitWidgetHtml(tema) {
  if (tema?.widget?.tampil?.habit !== true) return '';
  if (apakahRitmeTerenkripsi()) return `<button id="bh-wx-habit" class="bh-kartu bh-wx" data-bn="buka-ritme">${esc(tr('Buka Ritme Harian'))}</button>`;
  const hari = isoLokalHari();
  const daftar = ambilDaftarHabit();
  if (!daftar.length && !modeEditHabit) return `<section id="bh-wx-habit" class="bh-kartu bh-wx">${ajakanKosong('habit')}</section>`;
  const selesaiCnt = daftar.filter(h => h.riwayat.includes(hari)).length;
  const pct = daftar.length ? Math.round((selesaiCnt / daftar.length) * 100) : 0;

  return `<section class="bh-kartu bh-wx bh-wx-habit" id="bh-wx-habit" aria-label="${esc(tr('Kebiasaan Harian'))}">
    <div class="bh-wx-head">
      <div class="bh-wx-title">${svg('flame')}<span>${esc(tr('Kebiasaan Harian'))}</span><small class="bh-wx-sub">${selesaiCnt}/${daftar.length}</small></div>
      <button type="button" class="bh-wx-btn${modeEditHabit ? ' on' : ''}" data-bwx="habit-edit">${svg('edit')}<span>${esc(modeEditHabit ? tr('Selesai') : tr('Kelola'))}</span></button>
    </div>
    <div class="bh-wx-pbar" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <div class="bh-wx-dots">
      ${daftar.map(h => {
        const on = h.riwayat.includes(hari);
        const streak = hitungStreakHabit(h.riwayat, hari);
        return `<div class="bh-wx-hitem${on ? ' on' : ''}">
          <button type="button" class="bh-wx-hbtn" data-bwx-habit="${esc(h.id)}" aria-pressed="${on}">
            <span class="bh-wx-dot">${on ? svg('check') : ''}</span>
            <span class="bh-wx-hnama">${esc(h.nama)}</span>
            ${streak > 0 ? `<span class="bh-wx-stk">${streak}d</span>` : ''}
          </button>
          ${modeEditHabit && daftar.length > 1 ? `<button type="button" class="bh-wx-hdel" data-bwx-hdel="${esc(h.id)}" aria-label="${esc(tr('Hapus'))}">${svg('x')}</button>` : ''}
        </div>`;
      }).join('')}
    </div>
    ${modeEditHabit && daftar.length < 6 ? `
      <form class="bh-wx-hform" data-bwx-hform>
        <input type="text" class="bh-wx-hin" maxlength="22" placeholder="${esc(tr('Tambah kebiasaan baru…'))}" data-bwx-hin>
        <button type="submit" class="bh-wx-btn pri">${svg('plus')}<span>${esc(tr('Tambah'))}</span></button>
      </form>
    ` : ''}
  </section>`;
}

/* ── 3. Kilas Balik Catatan (Memory / Rediscover) ── */
let offsetKilas = 0;

function bersihkanHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function teksCatatanRingkas(note) {
  const blocks = Array.isArray(note?.blocks) ? note.blocks : [];
  const bagian = [];
  for (const b of blocks) {
    const t = bersihkanHtml(b?.content || '');
    if (t) bagian.push(t);
    if (bagian.join(' ').length >= 160) break;
  }
  if (!bagian.length && note?.content) {
    const t = bersihkanHtml(note.content);
    if (t) bagian.push(t);
  }
  return bagian.join(' · ').slice(0, 165);
}

function labelJarakHari(ts, nowMs) {
  const hari = Math.max(0, Math.floor((nowMs - (ts || nowMs)) / 86400000));
  if (hari === 0) return tr('Dari hari ini');
  if (hari === 1) return tr('Dari kemarin');
  if (hari < 7) return `${tr('Dari')} ${hari} ${tr('hari lalu')}`;
  if (hari < 30) {
    const m = Math.max(1, Math.floor(hari / 7));
    return `${tr('Dari')} ${m} ${tr('minggu lalu')}`;
  }
  const b = Math.max(1, Math.floor(hari / 30));
  return `${tr('Dari')} ${b} ${tr('bulan lalu')}`;
}

/**
 * Fungsi murni: memilih 1 catatan kilas balik yang aman (melewati catatan terkunci, sampah, & welcome).
 */
export function ambilKilasBalikCatatan(notes = [], { offset = 0, nowMs = Date.now(), cekTerlihat = terlihat } = {}) {
  const kandidat = (Array.isArray(notes) ? notes : []).filter(n => {
    if (!n || n.trashedAt || n.deletedAt || n.trashed || n.archived || n.locked || n.welcome || n.isWelcome || n.id === 'w') return false;
    if (typeof cekTerlihat === 'function' && !cekTerlihat(n)) return false;
    return teksCatatanRingkas(n).length >= 8;
  });
  if (!kandidat.length) return null;

  // Prioritaskan catatan yang usianya >= 2 hari bila ada, kalau tidak gunakan semua kandidat
  const lama = kandidat.filter(n => (nowMs - (n.updatedAt || n.createdAt || n.updated || n.created || nowMs)) >= 2 * 86400000);
  const kolam = lama.length ? lama : kandidat;
  // Indeks deterministik berdasarkan hari + offset ketukan "Acak lagi"
  const hariSeed = Math.floor(nowMs / 86400000);
  const idx = ((hariSeed + offset) % kolam.length + kolam.length) % kolam.length;
  const pilih = kolam[idx];
  return {
    id: pilih.id,
    judul: String(pilih.title || '').trim() || tr('Tanpa judul'),
    cuplikan: teksCatatanRingkas(pilih),
    labelWaktu: labelJarakHari(pilih.updatedAt || pilih.createdAt || pilih.updated || pilih.created || nowMs, nowMs),
    jumlahKandidat: kolam.length,
  };
}

export function kilasBalikWidgetHtml(tema) {
  if (tema?.widget?.tampil?.kilas !== true) return '';
  const jeda = jedaKilas();
  const pulih = jeda.size?`<button type="button" data-bwx="kilas-pulih">${tr('Pulihkan semua')}</button>`:'';
  const item = ambilKilasBalikCatatan((state.notes||[]).filter(n=>!jeda.has(n?.id)), { offset: offsetKilas });
  if (!item) {
    return `<section class="bh-kartu bh-wx bh-wx-kilas" id="bh-wx-kilas" aria-label="${esc(tr('Kilas Balik Catatan'))}">
      <div class="bh-wx-head">
        <div class="bh-wx-title">${svg('spark')}<span>${esc(tr('Kilas Balik Catatan'))}</span></div>
      </div>
      ${pulih?`<p>${tr('Tidak ada kilas balik lain.')}</p><div class="bh-kilas-aksi">${pulih}</div>`:ajakanKosong('catatan')}
    </section>`;
  }
  return `<section class="bh-kartu bh-wx bh-wx-kilas" id="bh-wx-kilas" aria-label="${esc(tr('Kilas Balik Catatan'))}">
    <div class="bh-wx-head">
      <div class="bh-wx-title">${svg('spark')}<span>${esc(tr('Kilas Balik Catatan'))}</span><small class="bh-wx-sub">${esc(item.labelWaktu)}</small></div>
      ${item.jumlahKandidat > 1 ? `<button type="button" class="bh-wx-btn" data-bwx="kilas-acak" title="${esc(tr('Acak catatan lain'))}">${svg('dice')}<span>${esc(tr('Acak'))}</span></button>` : ''}
    </div>
    <button type="button" class="bh-wx-kcard" data-bwx-buka="${esc(item.id)}">
      <b>${esc(item.judul)}</b>
      <p>“${esc(item.cuplikan)}”</p>
    </button>
    <div class="bh-kilas-aksi" data-kilas-id="${esc(item.id)}">
      <button type="button" data-bwx="kilas-tunda">${tr('Tunda 24 jam')}</button>
      <button type="button" data-bwx="kilas-sembunyi">${tr('Sembunyikan')}</button>${pulih}
    </div>
  </section>`;
}

export function segarkanWidgetEkstraDOM(tema) {
  for (const id of RUANG_CORETAN) {
    const wadah = document.getElementById(`bh-${id}-wadah`);
    const on = tema?.widget?.tampil?.[id] === true;
    if (wadah && on !== !!wadah.querySelector('.bh-wx-coretan')) wadah.innerHTML = coretanWidgetHtml(tema,id);
  }
  const wHab = document.getElementById('bh-habit-wadah');
  if (wHab) {
    const on = tema?.widget?.tampil?.habit === true;
    if (on !== !!wHab.querySelector('#bh-wx-habit')) wHab.innerHTML = habitWidgetHtml(tema);
  }
  const wKil = document.getElementById('bh-kilas-wadah');
  if (wKil) {
    const on = tema?.widget?.tampil?.kilas === true;
    wKil.innerHTML = on ? kilasBalikWidgetHtml(tema) : '';
  }
}

/* ── Event Delegasi Global (dipasang sekali dari beranda.js) ── */
let terpasang = false;


export function pasangWidgetEkstraBeranda({ ambilTema } = {}) {
  if (terpasang) return;
  terpasang = true;
  const sinkronHabit = () => {
    const wadah = document.getElementById('bh-habit-wadah');
    if (wadah && (apakahRitmeTerenkripsi() || !wadah.querySelector('input:focus'))) wadah.innerHTML = habitWidgetHtml(ambilTema?.());
  };
  document.addEventListener('bh-ritme-habit', sinkronHabit);
  document.addEventListener('bh-ritme-kunci', sinkronHabit);

  document.addEventListener('input', e => {
    if (cur !== 'home' || !e.target.matches?.('.bh-wx-coretan .bh-wx-ta')) return;
    const ruang = e.target.closest('[data-ruang]');
    const val = e.target.value;
    ruang.querySelector('.bh-wx-cnt').textContent = String(val.length);
    ruang.querySelector('[data-bwx="coretan-hapus"]').hidden = !val.trim();
    // Maksimum 1200 karakter; jangan tinggalkan penulisan tertunda saat
    // berpindah ruang, membersihkan atau mengonversi menjadi catatan.
    const gagal = simpanCoretan(val, ruang.dataset.ruang) === null;
    let pesan = ruang.querySelector('[role="alert"]');
    if (gagal && !pesan) {
      pesan = document.createElement('small');
      pesan.setAttribute('role','alert');
      pesan.textContent = tr('Coretan belum tersimpan. Salin teks sebelum keluar.');
      ruang.append(pesan);
    } else if (!gagal) pesan?.remove();
  });

  document.addEventListener('submit', e => {
    if (cur !== 'home' || !e.target.matches?.('[data-bwx-hform]')) return;
    e.preventDefault();
    const inp = e.target.querySelector('[data-bwx-hin]');
    const val = inp?.value || '';
    if (!val.trim()) return;
    const baru = tambahHabitBaru(val);
    if (baru) {
      const wHab = document.getElementById('bh-habit-wadah');
      if (wHab) wHab.innerHTML = habitWidgetHtml(ambilTema?.() || { widget: { tampil: { habit: true } } });
      toast(`${tr('Kebiasaan ditambahkan')}: ${baru.nama}`);
    }
  });

  document.addEventListener('click', e => {
    if (cur !== 'home') return;

    const hBtn = e.target.closest?.('[data-bwx-habit]');
    if (hBtn) {
      toggleHabitHariIni(hBtn.dataset.bwxHabit);
      const wHab = document.getElementById('bh-habit-wadah');
      if (wHab) wHab.innerHTML = habitWidgetHtml(ambilTema?.() || { widget: { tampil: { habit: true } } });
      return;
    }

    const hDel = e.target.closest?.('[data-bwx-hdel]');
    if (hDel) {
      if (hapusHabitById(hDel.dataset.bwxHdel)) {
        const wHab = document.getElementById('bh-habit-wadah');
        if (wHab) wHab.innerHTML = habitWidgetHtml(ambilTema?.() || { widget: { tampil: { habit: true } } });
      }
      return;
    }

    const kBuka = e.target.closest?.('[data-bwx-buka]');
    if (kBuka) {
      openNote(kBuka.dataset.bwxBuka);
      go('note');
      return;
    }

    const act = e.target.closest?.('[data-bwx]');
    if (!act) return;
    const cmd = act.dataset.bwx;
    const ruang = act.closest('[data-ruang]');
    if (cmd === 'coretan-hapus') {
      if (simpanCoretan('', ruang.dataset.ruang) === null) { toast(tr('Coretan gagal dibersihkan')); return; }
      ruang.querySelector('[role=alert]')?.remove();
      const ta = ruang.querySelector('textarea');
      ta.value = '';
      ruang.querySelector('.bh-wx-cnt').textContent = '0';
      act.hidden = true;
      ta.focus();
      toast(tr('Coretan dibersihkan'));
    } else if (cmd === 'coretan-simpan') {
      const isi = ruang.querySelector('textarea').value.trim();
      if (!isi) { toast(tr('Coretan masih kosong')); return; }
      const barisPertama = isi.split('\n')[0].trim().slice(0, 48);
      const note = tangkapCepat({ teks: isi, judul: barisPertama, jenis: 'catatan' });
      if (note) {
        const bersih = simpanCoretan('', ruang.dataset.ruang) !== null;
        toast(tr(bersih ? 'Coretan disimpan menjadi Catatan' : 'Catatan dibuat, tetapi coretan gagal dibersihkan'));
        openNote(note.id);
        go('note');
      }
    } else if (cmd === 'habit-edit') {
      modeEditHabit = !modeEditHabit;
      const wHab = document.getElementById('bh-habit-wadah');
      if (wHab) wHab.innerHTML = habitWidgetHtml(ambilTema?.() || { widget: { tampil: { habit: true } } });
    } else if (cmd.startsWith('kilas-')) {
      if (cmd==='kilas-acak') offsetKilas++;
      else if (!aturKilas(cmd,act.closest('[data-kilas-id]')?.dataset.kilasId)) {
        toast(tr('Pengaturan gagal disimpan'));
        return;
      }
      const wKil = document.getElementById('bh-kilas-wadah');
      if (wKil) wKil.innerHTML = kilasBalikWidgetHtml(ambilTema?.() || { widget: { tampil: { kilas: true } } });
    }
  });
}
