/* Studio Piksel Hara — Modal Fase 9 (P9.1–P9.5) + Command Palette (Ctrl+K).
   5 Tab: Anim Pro | Ekspor Pro | Analisis & Snap | Font Piksel | Asisten Hara. */

import { esc } from '../core/dom.js?v=20261215142158';
import { t as tr } from '../core/i18n.js?v=20261215142158';
import { normalisasiMetaProyek } from './pro-animasi.js?v=20261215142158';
import { SLOT_EKSPRESI_8, daftarFontKustom, cariPerintah } from './pro-pipeline.js?v=20261215142158';

function ico(id) {
  return `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
}

export function renderModalPro(proyek, opsi, st, ekstra = {}) {
  normalisasiMetaProyek(proyek);
  const tab = st.tab || 'anim';
  const audit = ekstra.audit || { totalOpaque: 0, totalUnik: 0, daftar: [] };
  const snaps = ekstra.snapshots || [];
  const macros = ekstra.macros || [];
  const macroStatus = ekstra.macroStatus || { merekam: false, jumlahLangkah: 0 };
  const karakterList = ekstra.karakterList || [];
  const musikInfo = ekstra.musikInfo || { tersedia: false, judul: '', bpmSaran: 120 };
  const fontKustom = daftarFontKustom();

  let isi = '';
  if (tab === 'anim') {
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Animasi Lanjutan 1-Ketuk'))}</div>
        <div class="px-f9-grid">
          <button type="button" class="px-btn" data-px-f9-act="secondary">${esc(tr('Secondary Motion'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="idle">${esc(tr('Idle + Kedip'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="squash">${esc(tr('Squash & Stretch'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="smear">${esc(tr('Smear Frame'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="flash">${esc(tr('Impact Flash'))}</button>
          <button type="button" class="px-btn${opsi.shakeAmp > 0 ? ' px-btn-pri' : ''}" data-px-f9-act="shake">${esc(tr('Shake Preview'))}: ${opsi.shakeAmp || 0}px</button>
        </div>
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Frame Loop'))} <b id="px-f9-nf-v">${st.jmlFrame}</b></span>
            <input type="range" id="px-f9-nf" min="2" max="10" value="${st.jmlFrame}"></label>
          <label class="px-fld"><span>${esc(tr('Amplitudo'))} <b id="px-f9-amp-v">${st.amp.toFixed(1)}</b></span>
            <input type="range" id="px-f9-amp" min="5" max="40" value="${Math.round(st.amp * 10)}"></label>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Geser Lintas Frame'))}</div>
        <div class="px-f9-dpad">
          <button type="button" class="px-btn" data-px-f9-shift="-1,0">←</button>
          <button type="button" class="px-btn" data-px-f9-shift="0,-1">↑</button>
          <button type="button" class="px-btn" data-px-f9-shift="0,1">↓</button>
          <button type="button" class="px-btn" data-px-f9-shift="1,0">→</button>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Pivot, Hitbox & 9-Slice'))}</div>
        <div class="px-row-2">
          <label class="px-fld"><span>Pivot X</span><input type="number" id="px-f9-pivx" min="0" max="${proyek.lebar}" value="${proyek.pivot.x}"></label>
          <label class="px-fld"><span>Pivot Y</span><input type="number" id="px-f9-pivy" min="0" max="${proyek.tinggi}" value="${proyek.pivot.y}"></label>
        </div>
        <div class="px-f9-4">
          <label class="px-fld"><span>9S L</span><input type="number" id="px-f9-nsl" min="0" max="${proyek.lebar}" value="${proyek.nineSlice.l}"></label>
          <label class="px-fld"><span>9S R</span><input type="number" id="px-f9-nsr" min="0" max="${proyek.lebar}" value="${proyek.nineSlice.r}"></label>
          <label class="px-fld"><span>9S T</span><input type="number" id="px-f9-nst" min="0" max="${proyek.tinggi}" value="${proyek.nineSlice.t}"></label>
          <label class="px-fld"><span>9S B</span><input type="number" id="px-f9-nsb" min="0" max="${proyek.tinggi}" value="${proyek.nineSlice.b}"></label>
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn" data-px-f9-act="add-hitbox">+ Hitbox</button>
          <button type="button" class="px-btn" data-px-f9-act="dl-collision">${ico('i-dl')} Collision JSON</button>
          <span class="px-opt-note">${proyek.hitboxes.length} box</span>
        </div>
        ${proyek.hitboxes.length ? `
          <div class="px-hb-list">
            ${proyek.hitboxes.map((hb, idx) => `
              <div class="px-hb-row">
                <select class="px-sel" data-px-f9-hb-jenis="${idx}" aria-label="${esc(tr('Jenis'))}">
                  <option value="hitbox"${hb.jenis === 'hitbox' ? ' selected' : ''}>Hit</option>
                  <option value="hurtbox"${hb.jenis === 'hurtbox' ? ' selected' : ''}>Hurt</option>
                  <option value="socket"${hb.jenis === 'socket' ? ' selected' : ''}>Sock</option>
                </select>
                <input type="text" class="px-hb-name" data-px-f9-hb-nama="${idx}" value="${esc(hb.nama)}" maxlength="20" aria-label="${esc(tr('Nama'))}">
                <input type="number" min="0" max="${proyek.lebar}" data-px-f9-hb-n="${idx}:x" value="${hb.x}" title="X">
                <input type="number" min="0" max="${proyek.tinggi}" data-px-f9-hb-n="${idx}:y" value="${hb.y}" title="Y">
                <input type="number" min="1" max="${proyek.lebar}" data-px-f9-hb-n="${idx}:w" value="${hb.w}" title="W">
                <input type="number" min="1" max="${proyek.tinggi}" data-px-f9-hb-n="${idx}:h" value="${hb.h}" title="H">
                <button type="button" class="px-ib-xs danger" data-px-f9-hb-del="${idx}" title="${esc(tr('Hapus'))}">${ico('i-x')}</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Sinkron Beat Musik Hara'))}</div>
        <p class="px-f8-note">${musikInfo.tersedia ? `${esc(tr('Lagu aktif'))}: ${esc(musikInfo.judul)}` : esc(tr('Atur BPM manual atau putar lagu di Musik Hara.'))}</p>
        <div class="px-row-2">
          <label class="px-fld"><span>BPM</span><input type="number" id="px-f9-bpm" min="40" max="300" value="${st.bpm}"></label>
          <label class="px-fld"><span>&nbsp;</span><button type="button" class="px-btn px-btn-pri" data-px-f9-act="sync-bpm">${esc(tr('Sinkron Frame'))}</button></label>
        </div>
      </div>
    `;
  } else if (tab === 'ekspor') {
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Animasi & Upscaler Pixel Art'))}</div>
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Skala APNG'))}</span>
            <select class="px-sel" id="px-f9-apng-sc">
              ${[1, 2, 4, 8].map(s => `<option value="${s}"${st.apngSkala === s ? ' selected' : ''}>${s}×</option>`).join('')}
            </select></label>
          <label class="px-fld"><span>${esc(tr('Algoritma Upscale'))}</span>
            <select class="px-sel" id="px-f9-up-algo">
              ${[['scale2x', 'Scale2x (EPX)'], ['scale3x', 'Scale3x'], ['eagle2x', 'Eagle 2×'], ['hq2x', 'HQ2x'], ['hq4x', 'HQ4x'], ['xbr2x', 'xBR 2×']].map(([v, lb]) =>
                `<option value="${v}"${st.upscaleAlgo === v ? ' selected' : ''}>${lb}</option>`).join('')}
            </select></label>
        </div>
        <div class="px-f9-grid">
          <button type="button" class="px-btn px-btn-pri" data-px-f9-exp="apng">${ico('i-dl')} APNG (RGBA)</button>
          <button type="button" class="px-btn" data-px-f9-exp="upscale">${ico('i-dl')} PNG Upscale</button>
          <button type="button" class="px-btn" data-px-f9-exp="crt">${ico('i-dl')} CRT Baked PNG</button>
          <button type="button" class="px-btn" data-px-f9-exp="maxrects">${ico('i-dl')} MaxRects Atlas</button>
          <button type="button" class="px-btn" data-px-f9-exp="ase">${ico('i-dl')} Aseprite .ase</button>
          <button type="button" class="px-btn" data-px-f9-exp="tsx">${ico('i-dl')} Tiled .tsx</button>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Template Game Engine & Web'))}</div>
        <div class="px-f9-grid">
          <button type="button" class="px-btn" data-px-f9-exp="godot">${ico('i-dl')} Godot .tres</button>
          <button type="button" class="px-btn" data-px-f9-exp="unity">${ico('i-dl')} Unity .meta</button>
          <button type="button" class="px-btn" data-px-f9-exp="phaser">${ico('i-dl')} Phaser JSON</button>
          <button type="button" class="px-btn" data-px-f9-exp="css">${ico('i-dl')} CSS Sprite</button>
          <button type="button" class="px-btn" data-px-f9-exp="svg">${ico('i-dl')} SVG Pixel</button>
          <button type="button" class="px-btn px-btn-pri" data-px-f9-act="import-ase">${esc(tr('Impor .ase'))}</button>
        </div>
      </div>
    `;
  } else if (tab === 'analisis') {
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Simulasi Buta Warna (Live Viewport)'))}</div>
        <div class="px-seg">
          ${[['off', 'Normal'], ['protanopia', 'Protan'], ['deuteranopia', 'Deutan'], ['tritanopia', 'Tritan']].map(([v, lb]) =>
            `<button type="button" class="${opsi.butaWarna === v ? 'on' : ''}" data-px-f9-cb="${v}">${esc(tr(lb))}</button>`).join('')}
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Audit Frekuensi Warna'))} (${audit.totalUnik} ${esc(tr('warna'))} · ${audit.totalOpaque} px)</div>
        <div class="px-f9-audit-list">
          ${audit.daftar.slice(0, 12).map(d => `
            <span class="px-f9-swatch"><i style="background:${d.hex}"></i>${d.hex} <b>${d.persen}%</b></span>
          `).join('')}
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn" data-px-f9-exp="heatmap">${ico('i-dl')} Heatmap PNG</button>
          <button type="button" class="px-btn" data-px-f9-act="cmd">${ico('i-search')} Command Palette (Ctrl+K)</button>
        </div>
      </div>

      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Macro Recorder & Version Snapshots'))}</div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn${macroStatus.merekam ? ' px-btn-pri' : ''}" data-px-f9-act="macro-tog">${macroStatus.merekam ? `${esc(tr('Henti Rekam'))} (${macroStatus.jumlahLangkah})` : esc(tr('Rekam Macro'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="snap-save">+ Snapshot</button>
          <button type="button" class="px-btn" data-px-f9-act="macro-exp" ${macros.length ? '' : 'disabled'}>${ico('i-dl')} Macro</button>
          <button type="button" class="px-btn" data-px-f9-act="macro-imp">${esc(tr('Impor Macro'))}</button>
        </div>
        ${macros.length ? `<div class="px-f9-list">${macros.map(m => `<div class="px-f9-item"><span>${esc(m.nama)} (${m.langkah.length})</span><div class="px-f9-iacts"><button type="button" class="px-opt-pill" data-px-f9-macro-run="${esc(m.id)}">${esc(tr('Putar'))}</button><button type="button" class="px-ib-xs danger" data-px-f9-macro-del="${esc(m.id)}" title="${esc(tr('Hapus'))}">${ico('i-x')}</button></div></div>`).join('')}</div>` : ''}
        ${snaps.length ? `<div class="px-f9-list">${snaps.map(s => `<div class="px-f9-item"><span>${esc(s.label)}</span><div class="px-f9-iacts"><button type="button" class="px-opt-pill" data-px-f9-snap-load="${esc(s.id)}">${esc(tr('Pulihkan'))}</button><button type="button" class="px-ib-xs danger" data-px-f9-snap-del="${esc(s.id)}" title="${esc(tr('Hapus'))}">${ico('i-x')}</button></div></div>`).join('')}</div>` : `<p class="px-f8-note">${esc(tr('Belum ada snapshot tersimpan di sesi ini.'))}</p>`}
      </div>
    `;
  } else if (tab === 'font') {
    const ch = (st.fontChar || 'A').slice(0, 1);
    const rows = st.fontGrid || [0, 0, 0, 0, 0, 0, 0];
    const gridHtml = [];
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 5; x++) {
        const bit = (rows[y] >> (4 - x)) & 1;
        gridHtml.push(`<button type="button" class="px-f9-px${bit ? ' on' : ''}" data-px-f9-fbit="${x},${y}" aria-label="${x},${y}"></button>`);
      }
    }
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Editor Font Bitmap 5×7'))}</div>
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Nama Font'))}</span><input type="text" id="px-f9-fnama" maxlength="20" value="${esc(st.fontNama)}"></label>
          <label class="px-fld"><span>${esc(tr('Karakter'))}</span><input type="text" id="px-f9-fchar" maxlength="1" value="${esc(ch)}"></label>
        </div>
        <div class="px-f9-fontgrid">${gridHtml.join('')}</div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn px-btn-pri" data-px-f9-act="font-save">${esc(tr('Simpan Font & Glif'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="font-clear">${esc(tr('Bersihkan'))}</button>
          <button type="button" class="px-btn" data-px-f9-exp="bmfont">${ico('i-dl')} BMFont JSON</button>
        </div>
        <p class="px-f8-note">${esc(tr('Font kustom tersimpan'))}: ${fontKustom.length ? fontKustom.map(f => esc(f.nama)).join(', ') : esc(tr('Belum ada'))}</p>
      </div>
    `;
  } else {
    isi = `
      <div class="px-f9-sec">
        <div class="px-f9-ttl">${esc(tr('Kirim 8-State Sprite ke Asisten Hara'))}</div>
        <p class="px-f8-note">${esc(tr('Karakter bawaan bertanda kunci (seperti Maou) dilindungi sistem. Pilih karakter kustom atau buat baru untuk memasang sprite piksel!'))}</p>
        ${karakterList.length ? `
          <label class="px-fld"><span>${esc(tr('Karakter Tujuan'))}</span>
            <select class="px-sel" id="px-f9-kar">
              ${karakterList.map(k => `<option value="${esc(k.id)}"${st.karId === k.id ? ' selected' : ''}>${esc(k.nama)}</option>`).join('')}
            </select></label>
        ` : `<p class="px-f8-note">${esc(tr('Belum ada karakter kustom. Klik tombol di bawah untuk membuat satu otomatis.'))}</p>`}
        <div class="px-row-2">
          <label class="px-fld"><span>${esc(tr('Slot Ekspresi'))}</span>
            <select class="px-sel" id="px-f9-slot">
              ${SLOT_EKSPRESI_8.map(sl => `<option value="${sl.id}"${st.slotEkspresi === sl.id ? ' selected' : ''}>${esc(tr(sl.label))}</option>`).join('')}
            </select></label>
          <label class="px-fld"><span>${esc(tr('Skala PNG'))}</span>
            <select class="px-sel" id="px-f9-ksc">
              ${[4, 8, 12].map(s => `<option value="${s}"${st.karSkala === s ? ' selected' : ''}>${s}×</option>`).join('')}
            </select></label>
        </div>
        <div class="px-f8-act-row">
          <button type="button" class="px-btn px-btn-pri" data-px-f9-act="send-slot">${esc(tr('Pasang Frame Aktif ke Slot'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="send-pack">${esc(tr('Pasang Otomatis 8 Frame'))}</button>
          <button type="button" class="px-btn" data-px-f9-act="new-kar">+ ${esc(tr('Karakter Baru'))}</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal px-f9-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Pro Pipeline & Ekosistem Hara'))}">
        <div class="px-modal-h">
          <h3>${ico('i-bolt')} ${esc(tr('Pro Pipeline & Ekosistem Hara'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${ico('i-x')}</button>
        </div>
        <div class="px-seg px-f9-tabs">
          <button type="button" class="${tab === 'anim' ? 'on' : ''}" data-px-f9-tab="anim">${esc(tr('Anim Pro'))}</button>
          <button type="button" class="${tab === 'ekspor' ? 'on' : ''}" data-px-f9-tab="ekspor">${esc(tr('Ekspor'))}</button>
          <button type="button" class="${tab === 'analisis' ? 'on' : ''}" data-px-f9-tab="analisis">${esc(tr('Analisis'))}</button>
          <button type="button" class="${tab === 'font' ? 'on' : ''}" data-px-f9-tab="font">${esc(tr('Font'))}</button>
          <button type="button" class="${tab === 'asisten' ? 'on' : ''}" data-px-f9-tab="asisten">${esc(tr('Asisten'))}</button>
        </div>
        <div class="px-modal-b">${isi}</div>
      </div>
    </div>
  `;
}

export function renderCommandPalettePx(query = '') {
  const hasil = cariPerintah(query);
  return `
    <div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal px-cmd-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Command Palette'))}">
        <div class="px-modal-h">
          <input type="text" id="px-cmd-inp" class="px-cmd-inp" placeholder="${esc(tr('Cari alat, efek, panel, atau perintah...'))}" value="${esc(query)}" autofocus>
          <button type="button" class="px-ib" data-px-modal-tutup>${ico('i-x')}</button>
        </div>
        <div class="px-cmd-list">
          ${hasil.length
            ? hasil.map(it => `<button type="button" class="px-cmd-item" data-px-cmd-run="${esc(it.id)}"><span>${esc(tr(it.label))}</span><small>${esc(tr(it.kat))}</small></button>`).join('')
            : `<p class="px-f8-note" style="padding:10px">${esc(tr('Perintah tidak ditemukan.'))}</p>`}
        </div>
      </div>
    </div>
  `;
}
