/* C3.26 · Mesin Time-Blocking & Daily Planner Interaktif:
   Linimasa jam (06:00–23:00) untuk menjadwalkan To-Do catatan atau sesi Deep Work.
   Langsung tersinkron 100% ke skema resmi `state.blokKalender` (mulai/selesai ms, tipe, zonaWaktu)
   + deteksi benturan `benturanJadwal()`. Menghormati privasi catatan terkunci (terlihat(n)). */

import { state, save } from '../core/store.js?v=20261213140851';
import { esc } from '../core/dom.js?v=20261213140851';
import { toast } from '../core/toast.js?v=20261213140851';
import { t as tr } from '../core/i18n.js?v=20261213140851';
import { terlihat } from './kunci.js?v=20261213140851';
import { tanggalJurnalAktif } from './harian.js?v=20261213140851';
import { normalisasiBlokJadwal, benturanJadwal } from './kalender-produktivitas-murni.js?v=20261213140851';
import { makeBlock, touch } from './note-model.js?v=20261213140851';
import { openNote } from './model.js?v=20261213140851';
import { openPop } from './menus/pop.js?v=20261213140851';

const stripHtml = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const zonaLokal = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
};

export function keTanggalIso(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function formatJamMenit(menit) {
  const m = Math.max(0, Math.min(1439, Math.round(Number(menit) || 0)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function tanggalDanMenitKeMs(tanggalIso, menit) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggalIso || ''));
  const now = new Date();
  const y = m ? +m[1] : now.getFullYear();
  const mo = m ? +m[2] - 1 : now.getMonth();
  const d = m ? +m[3] : now.getDate();
  const hh = Math.floor(menit / 60);
  const mm = menit % 60;
  return new Date(y, mo, d, hh, mm, 0, 0).getTime();
}

function menitDariMs(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

export function blokHariIni(tanggalIso, daftarBlok = state.blokKalender) {
  return (Array.isArray(daftarBlok) ? daftarBlok : [])
    .filter(b => b && Number.isFinite(Number(b.mulai)) && keTanggalIso(new Date(b.mulai)) === tanggalIso)
    .map(b => ({
      ...b,
      mulaiMenit: menitDariMs(b.mulai),
      selesaiMenit: Math.max(menitDariMs(b.mulai) + 15, menitDariMs(b.selesai) || 1440),
    }))
    .sort((a, b) => a.mulai - b.mulai);
}

export function daftarTodoTerbukaVault(notes = state.notes) {
  const out = [];
  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt || n.archived || !terlihat(n)) continue;
    for (const b of (n.blocks || [])) {
      if (!b || b.type !== 'todo' || b.meta?.checked) continue;
      const teks = stripHtml(b.content);
      if (!teks) continue;
      out.push({
        noteId: n.id,
        bid: b.id || '',
        judul: teks,
        catatan: n.title || tr('Tanpa judul'),
        prio: b.meta?.prio || '',
      });
    }
  }
  return out;
}

/**
 * Tambah blok jadwal baru ke `state.blokKalender` (skema asli Hara) dengan pengecekan benturan otomatis.
 * Mengembalikan { blok, benturan }.
 */
export function tambahBlokWaktu({ tanggal, mulaiMenit, durasiMenit = 60, judul, noteId = null, blockId = null }) {
  if (!Array.isArray(state.blokKalender)) state.blokKalender = [];
  const tgl = tanggal || keTanggalIso();
  const mulaiM = Math.max(0, Math.min(23 * 60 + 30, Number(mulaiMenit) || 9 * 60));
  const dur = Math.max(15, Math.min(480, Number(durasiMenit) || 60));
  const mulaiMs = tanggalDanMenitKeMs(tgl, mulaiM);
  const selesaiMs = mulaiMs + dur * 60_000;
  const tipe = (noteId && blockId) ? 'tugas' : 'fokus';

  const proposal = normalisasiBlokJadwal({
    id: 'tb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    tipe,
    judul: String(judul || '').trim() || tr('Sesi Fokus'),
    mulai: mulaiMs,
    selesai: selesaiMs,
    zonaWaktu: zonaLokal(),
    ...(tipe === 'tugas' ? { noteId, blockId } : {}),
  });
  if (!proposal) return { blok: null, benturan: [] };

  const benturan = benturanJadwal(proposal, {
    acara: state.acaraKalender || [],
    blok: state.blokKalender,
  });
  state.blokKalender.push(proposal);
  save();
  return { blok: proposal, benturan };
}

export function hapusBlokWaktu(id) {
  if (!Array.isArray(state.blokKalender)) return false;
  const awal = state.blokKalender.length;
  state.blokKalender = state.blokKalender.filter(b => b.id !== id);
  if (state.blokKalender.length === awal) return false;
  save();
  return true;
}

export function toggleSelesaiBlokWaktu(id) {
  const b = (state.blokKalender || []).find(x => x.id === id);
  if (!b) return false;
  b.selesaiTanda = !b.selesaiTanda;
  save();
  return true;
}

export function bukaDailyPlanner(tanggalAwal = null) {
  const tJurnal = tanggalJurnalAktif();
  let tgl = tanggalAwal || keTanggalIso(tJurnal || new Date());

  const render = () => {
    const blok = blokHariIni(tgl);
    const totalMenit = blok.reduce((a, b) => a + Math.max(0, Math.round((b.selesai - b.mulai) / 60_000)), 0);
    const todos = daftarTodoTerbukaVault().slice(0, 20);

    const jamSlot = [];
    for (let h = 6; h <= 23; h++) {
      const mAwal = h * 60;
      const mAkhir = (h + 1) * 60;
      const diJam = blok.filter(b => b.mulaiMenit >= mAwal && b.mulaiMenit < mAkhir);
      jamSlot.push(`<div class="dp-slot">
        <span class="dp-hr">${String(h).padStart(2, '0')}:00</span>
        <div class="dp-cards">
          ${diJam.length
            ? diJam.map(b => `<div class="dp-card${b.selesaiTanda ? ' done' : ''}">
                <button type="button" class="dp-chk" data-dp-chk="${esc(b.id)}" aria-label="${esc(tr('Selesai'))}"><svg class="ico-sm" aria-hidden="true"><use href="#${b.selesaiTanda ? 'i-check-box' : 'i-check-box-empty'}"/></svg></button>
                <div class="dp-cinfo">
                  <b>${esc(b.judul)}</b>
                  <small>${formatJamMenit(b.mulaiMenit)}–${formatJamMenit(b.selesaiMenit)}</small>
                </div>
                <button type="button" class="hb-del" data-dp-del="${esc(b.id)}" aria-label="${esc(tr('Hapus'))}">×</button>
              </div>`).join('')
            : `<button type="button" class="dp-empty" data-dp-quick="${mAwal}">+ ${esc(tr('Jadwalkan'))}</button>`}
        </div>
      </div>`);
    }

    openPop(`<div class="rn-modal-box" style="max-width:680px;max-height:85vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-cal"/></svg> ${esc(tr('Daily Planner & Time-Blocking'))}</h3>
        <div style="display:flex;align-items:center;gap:6px">
          <input type="date" class="in" id="dp-date" value="${esc(tgl)}" style="height:32px;font-size:12.5px">
          <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
        </div>
      </div>

      <div class="dp-summary">
        <span>${esc(tr('{n} blok terjadwal', { n: blok.length }))} · <b>${Math.floor(totalMenit / 60)}j ${totalMenit % 60}m</b></span>
        <button type="button" class="chart-tab" id="dp-sisip">↳ ${esc(tr('Sisip ke catatan aktif'))}</button>
      </div>

      <div class="dp-form">
        <input type="text" class="in" id="dp-judul" placeholder="${esc(tr('Kegiatan / tugas fokus…'))}" style="flex:2;min-width:140px">
        <input type="time" class="in" id="dp-jam" value="09:00" style="width:108px">
        <select class="in" id="dp-dur" style="width:94px" aria-label="${esc(tr('Durasi'))}">
          <option value="30">30m</option>
          <option value="60" selected>60m</option>
          <option value="90">90m</option>
          <option value="120">120m</option>
        </select>
        <button type="button" class="btn btn-pri" id="dp-add" style="height:36px">${esc(tr('Tambah'))}</button>
      </div>

      <div class="dp-split">
        <div class="dp-timeline">${jamSlot.join('')}</div>
        <div class="dp-todos">
          <div class="tt-sub">${esc(tr('To-Do siap dijadwalkan'))} (${todos.length})</div>
          ${todos.length
            ? todos.map((td, idx) => `<div class="dp-td">
                <div class="dp-td-t">${td.prio ? `<span class="pr-b pr-${esc(td.prio)}">${esc(td.prio)}</span> ` : ''}${esc(td.judul)}<small>${esc(td.catatan)}</small></div>
                <button type="button" class="chart-tab" data-dp-pick="${idx}">+</button>
              </div>`).join('')
            : `<p class="qry-empty">${esc(tr('Tidak ada To-Do terbuka.'))}</p>`}
        </div>
      </div>
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onchange = e => {
      if (e.target.id === 'dp-date' && e.target.value) { tgl = e.target.value; render(); }
    };
    pop.onclick = e => {
      const qk = e.target.closest('[data-dp-quick]');
      if (qk) {
        const jamInp = document.getElementById('dp-jam');
        const jInp = document.getElementById('dp-judul');
        if (jamInp) jamInp.value = formatJamMenit(Number(qk.dataset.dpQuick));
        if (jInp) jInp.focus();
        return;
      }
      if (e.target.closest('#dp-add')) {
        const judul = document.getElementById('dp-judul')?.value?.trim() || '';
        const jamStr = document.getElementById('dp-jam')?.value || '09:00';
        const dur = Number(document.getElementById('dp-dur')?.value) || 60;
        if (!judul) { toast(tr('Tulis nama kegiatan dulu')); return; }
        const [hh, mm] = jamStr.split(':').map(Number);
        const { benturan } = tambahBlokWaktu({ tanggal: tgl, mulaiMenit: (hh || 9) * 60 + (mm || 0), durasiMenit: dur, judul });
        if (benturan.length) toast(tr('Jadwal ditambahkan (ada {n} benturan jam)', { n: benturan.length }));
        else toast(tr('Blok waktu ditambahkan & disinkron ke Kalender'));
        render();
        return;
      }
      const pk = e.target.closest('[data-dp-pick]');
      if (pk) {
        const td = todos[Number(pk.dataset.dpPick)];
        if (!td) return;
        const jamStr = document.getElementById('dp-jam')?.value || '09:00';
        const dur = Number(document.getElementById('dp-dur')?.value) || 60;
        const [hh, mm] = jamStr.split(':').map(Number);
        tambahBlokWaktu({
          tanggal: tgl, mulaiMenit: (hh || 9) * 60 + (mm || 0), durasiMenit: dur,
          judul: td.judul, noteId: td.noteId, blockId: td.bid,
        });
        toast(tr('Tugas dijadwalkan ke {t}', { t: jamStr }));
        render();
        return;
      }
      const chk = e.target.closest('[data-dp-chk]');
      if (chk && toggleSelesaiBlokWaktu(chk.dataset.dpChk)) { render(); return; }
      const del = e.target.closest('[data-dp-del]');
      if (del && hapusBlokWaktu(del.dataset.dpDel)) { render(); return; }
      if (e.target.closest('#dp-sisip')) {
        const note = (state.notes || []).find(x => x.id === state.openId);
        if (!note) { toast(tr('Buka catatan dulu')); return; }
        if (!blok.length) { toast(tr('Belum ada blok waktu di tanggal ini')); return; }
        note.blocks.push(makeBlock({ type: 'heading', content: `${tr('Jadwal')} ${tgl}`, meta: { level: 3 } }));
        for (const b of blok) {
          note.blocks.push(makeBlock({
            type: 'todo',
            content: `${formatJamMenit(b.mulaiMenit)}–${formatJamMenit(b.selesaiMenit)} · ${esc(b.judul)}`,
            meta: { checked: !!b.selesaiTanda },
          }));
        }
        touch(note);
        save();
        openNote(note.id);
        toast(tr('Jadwal disisipkan ke catatan'));
      }
    };
  };

  render();
}
