/* C3.29 · Jurnal Cerdas: Mood Tracker, Prompts Refleksi & "On This Day":
   - Pencatatan Mood (1–5) & Energi (1–5) pada catatan jurnal + grafik tren SVG 14 hari.
   - Kumpulan prompts refleksi harian (ID/EN/JA) dengan 1-ketuk sisip ke catatan aktif.
   - "On This Day": kilas balik catatan pada tanggal yang sama di tahun/bulan sebelumnya.
   Menghormati privasi catatan terkunci (terlihat(n)). */

import { state, save } from '../core/store.js?v=20261215140721';
import { esc } from '../core/dom.js?v=20261215140721';
import { toast } from '../core/toast.js?v=20261215140721';
import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261215140721';
import { terlihat } from './kunci.js?v=20261215140721';
import { tanggalDariJudul } from './jurnal-tanggal.js?v=20261215140721';
import { makeBlock, plainText, touch } from './note-model.js?v=20261215140721';
import { openNote } from './model.js?v=20261215140721';
import { openPop, closeAll } from './menus/pop.js?v=20261215140721';

const ic = id => `<svg class="ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

export const SKALA_MOOD = Object.freeze([
  { skor: 5, ikon: 'i-mood-5', label: 'Luar biasa' },
  { skor: 4, ikon: 'i-mood-4', label: 'Baik' },
  { skor: 3, ikon: 'i-mood-3', label: 'Biasa' },
  { skor: 2, ikon: 'i-mood-2', label: 'Lelah' },
  { skor: 1, ikon: 'i-mood-1', label: 'Berat' },
]);

const PROMPTS = {
  id: [
    'Satu hal kecil hari ini yang paling membuatmu bersyukur?',
    'Apa pelajaran terpenting yang kamu dapat minggu ini?',
    'Jika besok hanya ada 1 prioritas utama, apa itu?',
    'Hal apa yang menguras energimu hari ini, dan bagaimana menghindarinya?',
    'Siapa orang yang ingin kamu apresiasi hari ini?',
    'Kemajuan kecil apa yang patut kamu rayakan?',
  ],
  en: [
    'What small moment today are you most grateful for?',
    'What is the most valuable lesson you learned this week?',
    'If tomorrow had only one main priority, what would it be?',
    'What drained your energy today, and how can you protect it?',
    'Who deserves a thank-you from you today?',
  ],
  ja: [
    '今日いちばん感謝したい小さな出来事は何ですか？',
    '今週学んだ最も大切な気づきは何ですか？',
    '明日の最優先事項を1つだけ選ぶとしたら何ですか？',
    '今日エネルギーを奪ったものは何で、どう防げますか？',
  ],
};

export function catatMoodCatatan(note, skor, energi = 3) {
  if (!note) return null;
  const s = Math.max(1, Math.min(5, Math.round(Number(skor) || 3)));
  const e = Math.max(1, Math.min(5, Math.round(Number(energi) || 3)));
  const t = tanggalDariJudul(note.title) || new Date(note.createdAt || Date.now());
  const tanggal = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  note.mood = { skor: s, energi: e, tanggal };
  touch(note);
  save();
  return note.mood;
}

/** Ambil data tren mood dari seluruh catatan terbuka, urut kronologis (maks 14 titik terakhir). */
export function dataTrenMood(notes = state.notes, maks = 14) {
  const list = [];
  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt || !terlihat(n) || !n.mood || !n.mood.skor) continue;
    list.push({
      id: n.id,
      judul: n.title || tr('Tanpa judul'),
      tanggal: n.mood.tanggal || '',
      skor: Number(n.mood.skor) || 3,
      energi: Number(n.mood.energi) || 3,
    });
  }
  list.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  return list.slice(-maks);
}

/** Render grafik garis SVG ringan untuk tren mood. */
export function renderSvgTrenMood(titik) {
  if (!Array.isArray(titik) || !titik.length) {
    return `<p class="qry-empty">${esc(tr('Belum ada catatan mood. Pilih suasana hatimu di atas untuk mulai melihat tren.'))}</p>`;
  }
  const W = 320, H = 96, pad = 16;
  const dx = titik.length > 1 ? (W - pad * 2) / (titik.length - 1) : 0;
  const pts = titik.map((p, i) => {
    const x = Math.round(pad + i * dx);
    const y = Math.round(H - pad - ((p.skor - 1) / 4) * (H - pad * 2));
    return { x, y, p };
  });
  const poly = pts.map(a => `${a.x},${a.y}`).join(' ');
  const dots = pts.map(a => `<circle cx="${a.x}" cy="${a.y}" r="4" fill="var(--accent)"><title>${esc(a.p.tanggal)}: ${a.p.skor}/5</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="jc-svg" role="img" aria-label="${esc(tr('Grafik tren mood'))}">
    ${pts.length > 1 ? `<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}"/>` : ''}
    ${dots}
  </svg>`;
}

/**
 * Cari catatan "On This Day": tanggal & bulan sama di tahun sebelumnya,
 * atau tanggal sama di bulan sebelumnya bila belum ada arsip tahun lalu.
 */
export function cariOnThisDay(notes = state.notes, acuan = new Date()) {
  const tahunIni = acuan.getFullYear();
  const bulanIni = acuan.getMonth();
  const hariIni = acuan.getDate();
  const tahunan = [];
  const bulanan = [];

  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt || !terlihat(n)) continue;
    const t = tanggalDariJudul(n.title) || (n.createdAt ? new Date(n.createdAt) : null);
    if (!t || Number.isNaN(t.getTime())) continue;
    const y = t.getFullYear(), m = t.getMonth(), d = t.getDate();
    if (y < tahunIni && m === bulanIni && d === hariIni) {
      tahunan.push({ id: n.id, judul: n.title || tr('Tanpa judul'), selisihTahun: tahunIni - y, cuplikan: plainText(n).slice(0, 100) });
    } else if (y === tahunIni && m < bulanIni && d === hariIni) {
      bulanan.push({ id: n.id, judul: n.title || tr('Tanpa judul'), selisihBulan: bulanIni - m, cuplikan: plainText(n).slice(0, 100) });
    }
  }
  return tahunan.length ? tahunan : bulanan;
}

export function bukaJurnalCerdas() {
  const n = (state.notes || []).find(x => x.id === state.openId) || null;
  const lang = bahasaSekarang();
  const daftarPrompt = PROMPTS[lang] || PROMPTS.id;
  let promptIdx = new Date().getDate() % daftarPrompt.length;
  let energiAktif = n?.mood?.energi || 3;

  const render = () => {
    const moodSekarang = n?.mood?.skor || 0;
    const tren = dataTrenMood();
    const otd = cariOnThisDay();
    const promptTeks = daftarPrompt[promptIdx];

    openPop(`<div class="rn-modal-box" style="max-width:520px;max-height:84vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0">${ic('i-leaf')} ${esc(tr('Jurnal Cerdas & Mood'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>

      ${n ? `<div class="jc-sec">
        <div class="tt-sub">${esc(tr('Suasana hati catatan ini'))}</div>
        <div class="jc-moods">
          ${SKALA_MOOD.map(m => `<button type="button" class="jc-mood${moodSekarang === m.skor ? ' on' : ''}" data-jc-mood="${m.skor}">
            <span class="jc-mood-ic"><svg class="ico" aria-hidden="true"><use href="#${m.ikon}"/></svg></span><small>${esc(tr(m.label))}</small>
          </button>`).join('')}
        </div>
        <div class="rl-prog-top" style="margin-top:8px">
          <span>${ic('i-bolt')} ${esc(tr('Energi'))}: <b>${energiAktif}/5</b></span>
          <input type="range" class="pg-range" id="jc-energi" min="1" max="5" value="${energiAktif}" style="max-width:160px">
        </div>
      </div>` : ''}

      <div class="jc-sec">
        <div class="tt-sub">${esc(tr('Tren Mood'))} (${tren.length})</div>
        ${renderSvgTrenMood(tren)}
      </div>

      <div class="jc-sec">
        <div class="tt-sub">${ic('i-sparkle')} ${esc(tr('Prompt refleksi hari ini'))}</div>
        <div class="jc-prompt">
          <p>${esc(promptTeks)}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="chart-tab" id="jc-next">↻ ${esc(tr('Ganti prompt'))}</button>
            ${n ? `<button type="button" class="btn btn-pri" id="jc-sisip" style="height:30px;font-size:12px">+ ${esc(tr('Sisipkan ke catatan'))}</button>` : ''}
          </div>
        </div>
      </div>

      <div class="jc-sec">
        <div class="tt-sub">${ic('i-history')} ${esc(tr('Pada hari ini (On This Day)'))}</div>
        ${otd.length
          ? `<div class="sn-list">${otd.map(it => `<button type="button" class="qry-item" data-jc-open="${esc(it.id)}">
              <span class="qry-ico">${ic('i-book')}</span>
              <span class="qry-main">
                <span class="qry-t">${esc(it.judul)}</span>
                <span class="qry-s">${esc(it.selisihTahun ? tr('{n} tahun lalu', { n: it.selisihTahun }) : tr('{n} bulan lalu', { n: it.selisihBulan }))}${it.cuplikan ? ' · ' + esc(it.cuplikan) : ''}</span>
              </span>
            </button>`).join('')}</div>`
          : `<p class="qry-empty">${esc(tr('Belum ada kenangan catatan pada tanggal yang sama di masa lalu.'))}</p>`}
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.oninput = e => {
      if (e.target.id === 'jc-energi') {
        energiAktif = Number(e.target.value) || 3;
        if (n && n.mood?.skor) catatMoodCatatan(n, n.mood.skor, energiAktif);
        render();
      }
    };
    pop.onclick = e => {
      const mb = e.target.closest('[data-jc-mood]');
      if (mb && n) {
        catatMoodCatatan(n, Number(mb.dataset.jcMood), energiAktif);
        toast(tr('Mood tersimpan'));
        render();
        return;
      }
      if (e.target.closest('#jc-next')) {
        promptIdx = (promptIdx + 1) % daftarPrompt.length;
        render();
        return;
      }
      if (e.target.closest('#jc-sisip') && n) {
        n.blocks.push(makeBlock({ type: 'heading', content: esc(promptTeks), meta: { level: 3 } }));
        n.blocks.push(makeBlock({ type: 'paragraph', content: '' }));
        touch(n);
        save();
        closeAll();
        openNote(n.id);
        toast(tr('Prompt refleksi ditambahkan'));
        return;
      }
      const op = e.target.closest('[data-jc-open]');
      if (op) { closeAll(); openNote(op.dataset.jcOpen); }
    };
  };

  render();
}
