/* Layar AI Studio Musik (view 'musik-ai', induk 'musik-efek'):
   - Deteksi BPM & Nada Dasar (Key) + Kode Camelot + Grafik 12-nada Chromagram (simpan ke metadata lagu)
   - Pemisah Vokal & Instrumen AI (Mode Karaoke / Acapella) dengan pratinjau audio langsung & Simpan WAV
   - Akses cepat ke Pusat Model AI Lokal (`hara-ai-models`) */

import { cur, go } from '../core/router.js?v=20261213040410';
import { t as tr } from '../core/i18n.js?v=20261213040410';
import { toast } from '../core/toast.js?v=20261213040410';
import { esc } from '../core/dom.js?v=20261213040410';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261213040410';
import * as M from './mesin.js?v=20261213040410';
import * as S from './simpan.js?v=20261213040410';
import { ikon } from './ikon.js?v=20261213040410';
import { NAMA_NADA, analisisMusikBlob, pisahkanVokalAi } from './ai-musik.js?v=20261213040410';
import { bukaDialogPusatAi, buatOverlayProgresAi } from '../foto/ai-manajer.js?v=20261213040410';

const st = {
  laguId: null,
  hasilAnalisis: null,  /* { bpm, nadaDasar, camelot, kepercayaanBpm, kepercayaanNada, chroma[] } */
  modeVokal: 'karaoke', /* 'karaoke' | 'vokal' */
  kuatVokal: 90,
  hasilVokal: null,     /* { wav, url, mode, mesin } */
  sibuk: false,
};

function laguAktif() {
  const k = M.keadaan();
  const id = k.id && S.laguById(k.id) ? k.id : S.terakhirId();
  return id ? S.laguById(id) : null;
}

function bersihkanUrlVokal() {
  if (st.hasilVokal?.url) {
    try { URL.revokeObjectURL(st.hasilVokal.url); } catch { /* abaikan */ }
  }
  st.hasilVokal = null;
}

function segarkan() {
  if (cur === 'musik-ai') go('musik-ai', { segar: true });
}

export function aiMusikView() {
  const lagu = laguAktif();
  if (lagu && st.laguId !== lagu.id) {
    st.laguId = lagu.id;
    st.hasilAnalisis = (lagu.bpm || lagu.nadaDasar)
      ? {
        bpm: lagu.bpm || 0,
        nadaDasar: lagu.nadaDasar || '—',
        camelot: lagu.camelot || '—',
        kepercayaanBpm: 0,
        kepercayaanNada: 0,
        chroma: [],
      }
      : null;
    bersihkanUrlVokal();
  }

  if (!lagu) {
    return `<div class="mus mus-set" data-mus-root data-mus-ai-root>
      <header class="mus-set-kepala">
        <span class="mus-set-ikon">${ikon('effect')}</span>
        <div>
          <h2 class="mus-set-h">${tr('AI Studio Musik')}</h2>
          <p class="mus-catatan">${tr('Pilih atau putar satu lagu terlebih dahulu untuk menganalisis BPM, Nada Dasar, & Pemisah Vokal.')}</p>
        </div>
      </header>
    </div>`;
  }

  const an = st.hasilAnalisis;
  const chromaHtml = (an && Array.isArray(an.chroma) && an.chroma.length === 12)
    ? `<div class="mus-ai-chroma" style="display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;height:56px;margin-top:10px;padding:6px 4px 0">
      ${an.chroma.map((v, i) => {
        const h = Math.max(8, Math.round(v * 100));
        return `<div style="display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end;gap:3px">
          <div style="width:100%;height:${h}%;background:var(--accent,#6366f1);border-radius:3px;opacity:${0.35 + v * 0.65}"></div>
          <span style="font-size:10px;opacity:.75">${NAMA_NADA[i]}</span>
        </div>`;
      }).join('')}
    </div>`
    : '';

  return `<div class="mus mus-set" data-mus-root data-mus-ai-root>
    <header class="mus-set-kepala">
      <span class="mus-set-ikon">${ikon('effect')}</span>
      <div>
        <h2 class="mus-set-h">${tr('AI Studio Musik')}</h2>
        <p class="mus-catatan">${esc(lagu.nama || tr('Tanpa judul'))}${lagu.artis ? ` · ${esc(lagu.artis)}` : ''}</p>
      </div>
    </header>

    <section class="mus-pg-grup">
      <h3 class="mus-pg-judul">${tr('Deteksi BPM & Nada Dasar')}</h3>
      <div class="mus-pg-kartu" style="padding:14px">
        ${an ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:10px">
          <div style="padding:10px 6px;border-radius:10px;background:var(--surface-2,rgba(127,127,127,.1))">
            <div style="font-size:11px;opacity:.7">${tr('Tempo')}</div>
            <strong style="font-size:20px" data-mus-ai-bpm>${an.bpm || '—'}</strong>
            <div style="font-size:11px;opacity:.65">BPM</div>
          </div>
          <div style="padding:10px 6px;border-radius:10px;background:var(--surface-2,rgba(127,127,127,.1))">
            <div style="font-size:11px;opacity:.7">${tr('Nada Dasar')}</div>
            <strong style="font-size:17px" data-mus-ai-key>${esc(an.nadaDasar || '—')}</strong>
            <div style="font-size:11px;opacity:.65">${tr('Harmonik')}</div>
          </div>
          <div style="padding:10px 6px;border-radius:10px;background:var(--surface-2,rgba(127,127,127,.1))">
            <div style="font-size:11px;opacity:.7">Camelot</div>
            <strong style="font-size:20px" data-mus-ai-cam>${esc(an.camelot || '—')}</strong>
            <div style="font-size:11px;opacity:.65">DJ Key</div>
          </div>
        </div>${chromaHtml}` : `<p class="mus-catatan" style="margin:0 0 10px">${tr('Analisis tempo (BPM) dan nada dasar lagu secara lokal 100% offline.')}</p>`}
        <button type="button" class="mus-btn-utama" data-mus-ai="analisis"${st.sibuk ? ' disabled' : ''} style="width:100%;margin-top:8px">
          ${tr(an ? 'Analisis Ulang BPM & Nada Dasar' : 'Analisis BPM & Nada Dasar')}
        </button>
      </div>
    </section>

    <section class="mus-pg-grup">
      <h3 class="mus-pg-judul">${tr('Pemisah Vokal & Instrumen (AI)')}</h3>
      <div class="mus-pg-kartu" style="padding:14px">
        <div class="mus-pg-seg" style="margin-bottom:10px">
          <button type="button" class="mus-pg-opsi${st.modeVokal === 'karaoke' ? ' on' : ''}" data-mus-ai-mode="karaoke">${tr('Karaoke (Instrumen)')}</button>
          <button type="button" class="mus-pg-opsi${st.modeVokal === 'vokal' ? ' on' : ''}" data-mus-ai-mode="vokal">${tr('Acapella (Vokal Saja)')}</button>
        </div>
        <div class="mus-fx-kontrol" style="margin-bottom:10px">
          <div class="mus-fx-kepala"><span>${tr('Kekuatan Pemisahan')}</span><output data-mus-ai-kuat-out>${st.kuatVokal}%</output></div>
          <input type="range" class="mus-range" min="30" max="100" step="5" value="${st.kuatVokal}" data-mus-ai-kuat>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="mus-btn-utama" data-mus-ai="pisah"${st.sibuk ? ' disabled' : ''} style="flex:1">
            ${tr('Proses Pemisahan AI')}
          </button>
          <button type="button" class="mus-pg-opsi" data-mus-ai="pusat">${tr('Pusat Model AI')}</button>
        </div>
        ${st.hasilVokal ? `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border,rgba(127,127,127,.2))">
          <div style="font-size:12px;opacity:.8;margin-bottom:6px">${tr('Pratinjau Hasil')}: <b>${tr(st.hasilVokal.mode === 'vokal' ? 'Acapella (Vokal Saja)' : 'Karaoke (Instrumen)')}</b></div>
          <audio controls src="${st.hasilVokal.url}" style="width:100%;height:36px"></audio>
          <button type="button" class="mus-pg-opsi on" data-mus-ai="unduh" style="width:100%;margin-top:8px">${tr('Simpan WAV ke Perangkat')}</button>
        </div>` : ''}
      </div>
    </section>
  </div>`;
}

let terpasang = false;
export function pasangAiMusik() {
  if (terpasang) return;
  terpasang = true;

  document.addEventListener('input', e => {
    if (cur !== 'musik-ai') return;
    const sl = e.target.closest('[data-mus-ai-kuat]');
    if (!sl) return;
    st.kuatVokal = Number(sl.value) || 90;
    const out = document.querySelector('[data-mus-ai-kuat-out]');
    if (out) out.textContent = `${st.kuatVokal}%`;
  });

  document.addEventListener('click', async e => {
    if (cur !== 'musik-ai') return;
    const modeBtn = e.target.closest('[data-mus-ai-mode]');
    if (modeBtn) {
      st.modeVokal = modeBtn.dataset.musAiMode === 'vokal' ? 'vokal' : 'karaoke';
      segarkan();
      return;
    }

    const aksiBtn = e.target.closest('[data-mus-ai]');
    if (!aksiBtn) return;
    const act = aksiBtn.dataset.musAi;

    if (act === 'pusat') {
      bukaDialogPusatAi({ onToast: m => toast(m) });
      return;
    }

    if (act === 'unduh' && st.hasilVokal?.wav) {
      const lagu = laguAktif();
      const dasar = (lagu?.nama || 'lagu').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40) || 'lagu';
      const nama = `${dasar}_${st.hasilVokal.mode}.wav`;
      await simpanBerkasPerangkat(st.hasilVokal.wav, nama, { tipe: 'audio/wav' });
      toast(`${tr('Disimpan')}: ${nama}`);
      return;
    }

    if (st.sibuk) return;
    const lagu = laguAktif();
    if (!lagu) { toast(tr('Belum ada lagu yang dipilih')); return; }

    if (act === 'analisis') {
      st.sibuk = true;
      segarkan();
      const prog = buatOverlayProgresAi(tr('Menganalisis BPM & Nada Dasar...'));
      try {
        const blob = await S.ambilBerkas(lagu.id);
        if (!blob) throw new Error('Berkas audio tidak tersedia');
        const res = await analisisMusikBlob(blob);
        st.hasilAnalisis = res;
        S.perbaruiLagu(lagu.id, { bpm: res.bpm, nadaDasar: res.nadaDasar, camelot: res.camelot });
        M.beritahu('metadata');
        toast(`${res.bpm} BPM · ${res.nadaDasar}`);
      } catch {
        toast(tr('Gagal menganalisis berkas audio'));
      } finally {
        st.sibuk = false;
        prog.tutup();
        segarkan();
      }
      return;
    }

    if (act === 'pisah') {
      st.sibuk = true;
      segarkan();
      const prog = buatOverlayProgresAi(tr('Memisahkan vokal & instrumen AI...'));
      try {
        const blob = await S.ambilBerkas(lagu.id);
        if (!blob) throw new Error('Berkas audio tidak tersedia');
        const res = await pisahkanVokalAi(blob, {
          mode: st.modeVokal,
          kuat: st.kuatVokal,
          onProgress: p => prog.perbarui(p),
        });
        bersihkanUrlVokal();
        st.hasilVokal = {
          wav: res.wav,
          url: URL.createObjectURL(res.wav),
          mode: res.mode,
          mesin: res.mesin,
        };
        toast(tr('Pemisahan audio selesai!'));
      } catch {
        toast(tr('Gagal memisahkan vokal/instrumen'));
      } finally {
        st.sibuk = false;
        prog.tutup();
        segarkan();
      }
    }
  });
}
