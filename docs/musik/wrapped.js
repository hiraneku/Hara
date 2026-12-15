/**
 * Fase F — Musik Crossfade Mulus & Hara Wrapped Mini (Bagikan ke Jurnal).
 */
import { ambilRiwayat } from './riwayat.js?v=20261215141012';
import { state, save } from '../core/store.js?v=20261215141012';
import { esc } from '../core/dom.js?v=20261215141012';
import { t as tr } from '../core/i18n.js?v=20261215141012';
import { toast } from '../core/toast.js?v=20261215141012';

const KUNCI_CROSSFADE = 'hara_musik_crossfade_dtk';

/** Ambil durasi crossfade (0..6 detik). 0 = mati. */
export function durasiCrossfade() {
  try {
    const n = Number(localStorage.getItem(KUNCI_CROSSFADE));
    if (Number.isFinite(n)) return Math.max(0, Math.min(6, Math.round(n)));
  } catch {}
  return 2; // bawaan 2 detik agar transisi langsung terasa mulus
}

export function aturDurasiCrossfade(dtk) {
  const v = Math.max(0, Math.min(6, Math.round(Number(dtk) || 0)));
  try { localStorage.setItem(KUNCI_CROSSFADE, String(v)); } catch {}
  return v;
}

/** Terapkan kurva fade-in halus pada Web Audio GainNode saat lagu dimulai. */
export function terapkanCrossfadeMasuk(gainNode, ctx, durasiDtk = durasiCrossfade()) {
  if (!gainNode || !gainNode.gain || !ctx) return false;
  const d = Math.max(0, Math.min(6, Number(durasiDtk) || 0));
  const now = Number(ctx.currentTime) || 0;
  try {
    gainNode.gain.cancelScheduledValues(now);
    if (d <= 0) {
      gainNode.gain.setValueAtTime(1, now);
      return false;
    }
    gainNode.gain.setValueAtTime(0.02, now);
    gainNode.gain.linearRampToValueAtTime(1, now + d);
    return true;
  } catch {
    return false;
  }
}

/**
 * Hitung ringkasan Hara Wrapped Mini dari riwayat putar lokal.
 * @param {Array} katalogLagu daftar objek lagu ({ id, judul, artis, durasi })
 * @param {number} periodeHari rentang hari (default 30 hari)
 */
export function hitungWrappedMini(katalogLagu = [], periodeHari = 30) {
  const batas = Date.now() - Math.max(1, Number(periodeHari) || 30) * 86400000;
  const petaLagu = new Map((katalogLagu || []).map(l => [l.id, l]));
  const riwayat = ambilRiwayat().filter(e => (e.waktu || 0) >= batas);

  const hitung = new Map();
  const slotJam = { pagi: 0, siang: 0, sore: 0, malam: 0 };
  let totalDetik = 0;

  for (const e of riwayat) {
    const info = petaLagu.get(e.id);
    const cur = hitung.get(e.id) || {
      id: e.id,
      judul: info?.judul || info?.nama || e.id,
      artis: info?.artis || tr('Koleksi Lokal'),
      putar: 0,
      detik: 0,
    };
    const d = Number(e.durasi) || Number(info?.durasi) || 180;
    cur.putar += 1;
    cur.detik += d;
    totalDetik += d;
    hitung.set(e.id, cur);

    const jam = new Date(e.waktu || Date.now()).getHours();
    if (jam >= 5 && jam < 11) slotJam.pagi++;
    else if (jam >= 11 && jam < 16) slotJam.siang++;
    else if (jam >= 16 && jam < 19) slotJam.sore++;
    else slotJam.malam++;
  }

  const topLagu = [...hitung.values()]
    .sort((a, b) => b.putar - a.putar || b.detik - a.detik)
    .slice(0, 5);

  const waktuFavorit = Object.entries(slotJam).sort((a, b) => b[1] - a[1])[0]?.[0] || 'malam';
  const labelWaktu = {
    pagi: tr('Pagi Tenang'),
    siang: tr('Siang Produktif'),
    sore: tr('Senja Santai'),
    malam: tr('Malam Syahdu'),
  }[waktuFavorit];

  return {
    periodeHari,
    totalPutar: riwayat.length,
    totalMenit: Math.round(totalDetik / 60),
    topLagu,
    waktuFavorit,
    labelWaktu,
  };
}

/** Susun blok catatan estetik dari data Hara Wrapped Mini. */
export function bangunBlokJurnalWrapped(wrapped) {
  const blok = [
    { t: 'h2', s: `🎧 ${tr('Hara Wrapped Mini')} (${wrapped.periodeHari} ${tr('hari terakhir')})` },
    {
      t: 'p',
      s: tr('{p} kali putar · {m} menit mendengarkan · Suasana dominan: {w}.', {
        p: wrapped.totalPutar,
        m: wrapped.totalMenit,
        w: wrapped.labelWaktu,
      }),
    },
  ];
  if (wrapped.topLagu.length) {
    blok.push({ t: 'h3', s: tr('Lagu Paling Sering Diputar') });
    for (let i = 0; i < wrapped.topLagu.length; i++) {
      const l = wrapped.topLagu[i];
      blok.push({
        t: 'ul',
        s: `${i + 1}. ${l.judul} — ${l.artis} (${l.putar}×)`,
      });
    }
  }
  return blok;
}

/** Bagikan Hara Wrapped Mini langsung ke catatan Jurnal Hari Ini (atau buat baru). */
export function bagikanWrappedKeJurnal(wrapped) {
  const tgl = new Date().toISOString().slice(0, 10);
  const judulTarget = `${tr('Jurnal')} ${tgl}`;
  const blokBaru = bangunBlokJurnalWrapped(wrapped);
  let catatan = (state.notes || []).find(n => !n.deletedAt && (n.harian === tgl || n.title === judulTarget));
  if (catatan) {
    catatan.blocks = [...(catatan.blocks || []), ...blokBaru];
    catatan.updatedAt = Date.now();
  } else {
    catatan = {
      id: `n-wrap-${Date.now().toString(36)}`,
      title: judulTarget,
      harian: tgl,
      tags: ['jurnal', 'musik'],
      blocks: blokBaru,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    state.notes = [catatan, ...(state.notes || [])];
  }
  try { save(); } catch {}
  return catatan;
}

let modalWrapped = null;
export function tutupModalWrappedMini() {
  if (modalWrapped) { modalWrapped.remove(); modalWrapped = null; }
}

export function bukaModalWrappedMini(katalogLagu = []) {
  tutupModalWrappedMini();
  const data = hitungWrappedMini(katalogLagu, 30);
  const cf = durasiCrossfade();

  const root = document.createElement('div');
  root.className = 'hv-ov';
  root.id = 'hv-wrapped-modal';
  root.innerHTML = `
    <div class="hv-box" role="dialog" aria-modal="true" aria-label="${esc(tr('Hara Wrapped Mini'))}">
      <div class="hv-hd">
        <div>
          <h3>🎧 ${esc(tr('Hara Wrapped Mini'))}</h3>
          <p class="hv-sub">${esc(tr('Rekap mendengarkan 30 hari terakhir & pengaturan Crossfade'))}</p>
        </div>
        <button type="button" class="hv-x" data-wr-tutup aria-label="${esc(tr('Tutup'))}">✕</button>
      </div>

      <div class="hv-st-ringkas">
        <span class="hv-badge ok">${esc(data.labelWaktu)}</span>
        <span class="hv-st-tot"><strong>${data.totalPutar}</strong> ${esc(tr('putar'))} · <strong>${data.totalMenit}</strong> ${esc(tr('menit'))}</span>
      </div>

      <div class="hv-sec">
        <div class="hv-lbl">${esc(tr('Lagu Paling Sering Diputar'))}</div>
        <div class="hv-st-list">
          ${data.topLagu.length
            ? data.topLagu.map((l, i) => `
              <div class="hv-st-row">
                <strong>#${i + 1}</strong>
                <span class="hv-st-nama">${esc(l.judul)} <small style="opacity:.65">· ${esc(l.artis)}</small></span>
                <span class="hv-st-val">${l.putar}×</span>
              </div>`).join('')
            : `<p class="hv-sub">${esc(tr('Putar beberapa lagu dulu agar Hara Wrapped Mini terisi.'))}</p>`}
        </div>
      </div>

      <div class="hv-sec">
        <label class="hv-lbl" for="wr-cf">${esc(tr('Crossfade transisi lagu'))}: <span id="wr-cf-val">${cf} ${esc(tr('detik'))}</span></label>
        <input id="wr-cf" type="range" min="0" max="6" step="1" value="${cf}">
      </div>

      <div class="hv-acts">
        <button type="button" class="btn btn-pri" data-wr-jurnal>${esc(tr('Bagikan ke Jurnal Hari Ini'))}</button>
        <button type="button" class="btn btn-sec" data-wr-tutup>${esc(tr('Tutup'))}</button>
      </div>
    </div>`;

  document.body.appendChild(root);
  modalWrapped = root;

  root.querySelector('#wr-cf')?.addEventListener('input', e => {
    const v = aturDurasiCrossfade(e.target.value);
    const lbl = root.querySelector('#wr-cf-val');
    if (lbl) lbl.textContent = `${v} ${tr('detik')}`;
  });

  root.addEventListener('click', e => {
    if (e.target === root || e.target.closest('[data-wr-tutup]')) return tutupModalWrappedMini();
    if (e.target.closest('[data-wr-jurnal]')) {
      bagikanWrappedKeJurnal(data);
      toast(tr('Hara Wrapped Mini dibagikan ke Jurnal Hari Ini'));
      tutupModalWrappedMini();
    }
  });
}
