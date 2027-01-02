/* Layar Opsional Mesin AI Offline (asisten-mesin — Fase 4):
   - Tab 1: Manajer Model Offline (Deteksi RAM + Rekomendasi + Unduh/Resume + Impor .gguf + Muat/Lepas).
   - Tab 2: Kontrol Parameter Inferensi (Hybrid Router, Thinking Mode, Temperature, Top-P, Repetition Penalty, Context Window 2K/4K/8K, Auto-Unload).
   - Tab 3: Slot Opsional Ollama Lokal / OpenAI-Compatible + Uji Koneksi. */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { PRESET_KONTEKS } from './konteks.js?v=20261216024527';
import {
  PRESET_MODEL_LLM, PRESET_PROVIDER_API, ambilSetelanLlm, simpanSetelanLlm,
  deteksiPerangkatLlm, daftarModelTerpasang, langgananProgressUnduhan,
  unduhPresetModel, jedaUnduhModel, imporBerkasGguf, hapusModelLokal,
  muatModelLokal, lepasModelLokal, ujiKoneksiEndpoint, ambilDaftarModelEndpoint,
  normalisasiUrlEndpoint, statusMesinLlm,
  daftarProfilKoneksi, simpanProfilKoneksi, muatProfilKoneksi, hapusProfilKoneksi,
} from './mesin-llm.js?v=20261216024527';

const TAB_MESIN = Object.freeze([
  { id: 'model',     label: 'Model Offline' },
  { id: 'parameter', label: 'Parameter' },
  { id: 'koneksi',   label: 'API Key / Endpoint' },
]);

let tabAktif = 'model';
let infoPerangkat = null;
let modelTerpasang = [];
let statusUnduhan = {}; /* { [fileName]: { status, percent, downloadedBytes, totalBytes } } */
let hasilUjiKoneksi = null;
let sedangUji = false;
let sedangAmbilModel = false;
let daftarModelRemote = [];
let filterModelRemote = '';
let pesanModelRemote = '';
let sedangMuat = '';
let terikatDom = false;
let lepasListenerProgress = null;

/** Simpan isi input form endpoint yang sedang diketik user agar tidak pernah ter-reset saat re-render. */
function sinkronDrafFormEndpoint(override = {}) {
  const form = document.getElementById('as-llm-endpoint-form');
  if (!form) {
    if (Object.keys(override).length) simpanSetelanLlm(override);
    return ambilSetelanLlm();
  }
  const patch = {
    endpointAktif: !!form.querySelector('[name="endpointAktif"]')?.checked,
    endpointUrl: form.querySelector('[name="endpointUrl"]')?.value ?? '',
    endpointModel: form.querySelector('[name="endpointModel"]')?.value ?? '',
    endpointApiKey: form.querySelector('[name="endpointApiKey"]')?.value ?? '',
    endpointHeaders: form.querySelector('[name="endpointHeaders"]')?.value ?? '',
    ...override,
  };
  return simpanSetelanLlm(patch);
}

function formatUkuran(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (n >= 1024 * 1024) return `${Math.round(n / (1024 * 1024))} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

export function renderMesinLlm() {
  const stMesin = statusMesinLlm();
  return `
    <div class="as-lab-root" id="as-mesin-root">
      <header class="as-hdr as-lab-hdr">
        <button type="button" class="as-ikon-btn" id="as-mesin-kembali" aria-label="${esc(tr('Kembali'))}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <div class="as-lab-judul-wrap">
          <h1 class="as-judul">${esc(tr('Mesin AI & API'))}</h1>
          <div class="as-sub as-lab-sub">
            <span class="as-dot-live" aria-hidden="true"></span>
            <span>${esc(stMesin.label)}</span>
          </div>
        </div>
      </header>

      <nav class="as-studio-tabs as-lab-tabs" id="as-mesin-tabs" role="tablist">
        ${TAB_MESIN.map(tb => `
          <button type="button" class="as-studio-tab ${tabAktif === tb.id ? 'aktif' : ''}" data-mesin-tab="${tb.id}" role="tab" aria-selected="${tabAktif === tb.id}">
            ${esc(tr(tb.label))}
          </button>
        `).join('')}
      </nav>

      <div class="as-lab-isi" id="as-mesin-isi">
        ${htmlIsiTab()}
      </div>
    </div>
  `;
}

function htmlIsiTab() {
  if (tabAktif === 'parameter') return htmlTabParameter();
  if (tabAktif === 'koneksi') return htmlTabKoneksi();
  return htmlTabModel();
}

function htmlTabModel() {
  const dev = infoPerangkat || {
    platform: 'web',
    nativeTersedia: false,
    totalRamGb: 8,
    cpuCores: 4,
    freeStorageBytes: 0,
    rekomendasiId: 'qwen35-2b',
    modelTermuat: '',
    termuat: false,
  };
  const st = ambilSetelanLlm();
  const petaTerpasang = new Map(modelTerpasang.map(m => [m.fileName, m]));
  const presetFileSet = new Set(PRESET_MODEL_LLM.map(p => p.fileName));
  const modelKustom = modelTerpasang.filter(m => !presetFileSet.has(m.fileName) && !m.partial);
  const rekPreset = PRESET_MODEL_LLM.find(p => p.id === dev.rekomendasiId) || PRESET_MODEL_LLM[1];

  return `
    <section class="as-st-kartu">
      <div class="as-st-baris-atas">
        <span class="as-st-label">${esc(tr('Deteksi Perangkat'))}</span>
        <span class="as-lab-badge ${dev.nativeTersedia ? 'suka' : ''}">${esc(dev.nativeTersedia ? tr('llama.cpp ARM64 Aktif') : (dev.platform === 'android' ? tr('APK Tanpa Biner Native') : tr('Mode Browser / Web')))}</span>
      </div>
      <div class="as-llm-spec">
        <div><span>${esc(tr('RAM Terdeteksi'))}</span><strong>~${esc(dev.totalRamGb)} GB</strong></div>
        <div><span>${esc(tr('Inti CPU'))}</span><strong>${esc(dev.cpuCores)} core</strong></div>
        <div><span>${esc(tr('Rekomendasi Aman'))}</span><strong>${esc(rekPreset.nama)}</strong></div>
      </div>
      ${!dev.nativeTersedia ? `
        <p class="as-st-bantuan">${esc(tr('Inferensi GGUF langsung berjalan di APK Android (ARM64 NEON). Di browser/PC, kamu tetap bisa menghubungkan Ollama lokal atau server OpenAI-Compatible di tab Ollama / API.'))}</p>
      ` : (Number(dev.nativeEngineVersion) >= 3 ? `
        <p class="as-st-bantuan">${esc(tr('Mesin Native v3 (ARM64 dotprod+fp16 · min-p · Exact KV-Cache · Batch Stream) aktif. Model 100% lokal dan otomatis dilepas saat idle.'))}</p>
      ` : Number(dev.nativeEngineVersion) >= 2 ? `
        <p class="as-st-bantuan">${esc(tr('Mesin Native v2 (ARM64 dotprod+fp16 + KV-Cache) aktif. Pasang APK v3 terbaru untuk Exact KV-Cache & sampler min-p.'))}</p>
      ` : `
        <p class="as-st-bantuan">${esc(tr('APK memakai mesin native lama (v1). Pasang APK rilis terbaru agar akselerasi ARM64 dotprod+fp16 & KV-Cache bekerja penuh.'))}</p>
      `)}
    </section>

    <section class="as-st-kartu">
      <div class="as-st-baris-atas">
        <span class="as-st-label">${esc(tr('Preset Model Offline (GGUF)'))}</span>
        <button type="button" class="as-btn-sekunder as-btn-mini" id="as-llm-impor">+ ${esc(tr('Impor .gguf Lokal'))}</button>
      </div>
      <div class="as-lab-daftar">
        ${PRESET_MODEL_LLM.map(p => {
          const terpasang = petaTerpasang.get(p.fileName);
          const prog = statusUnduhan[p.fileName];
          const sedangUnduh = prog && prog.status === 'downloading';
          const terjeda = (prog && prog.status === 'paused') || (terpasang && terpasang.partial);
          const lengkap = terpasang && !terpasang.partial && terpasang.validGguf;
          const sedangAktif = lengkap && (terpasang.loaded || dev.modelTermuat === p.fileName);
          const cocokRek = p.id === dev.rekomendasiId;
          const terlaluBerat = dev.totalRamGb > 0 && dev.totalRamGb < p.minRamGb;

          return `
            <article class="as-lab-item ${sedangAktif ? 'as-pb-item aktif' : ''}">
              <div class="as-lab-item-atas">
                <div class="as-lab-item-judul">
                  <strong>${esc(p.nama)}</strong>
                  <span class="as-lab-badge ${cocokRek ? 'koreksi' : ''}">${esc(tr(p.tingkat))}</span>
                  <span class="as-lab-badge">${esc(p.kuantisasi)} · ${esc(p.ukuranLabel)}</span>
                </div>
                ${sedangAktif ? `<span class="as-lab-badge suka">${esc(tr('Aktif di RAM'))}</span>` : ''}
              </div>
              <div class="as-lab-baris">${esc(tr(p.catatan))}</div>
              <div class="as-meter-rinci">
                <span>${esc(tr('Min RAM'))}: ${p.minRamGb} GB</span>
                <span>${esc(tr('Kecepatan'))}: ${esc(p.estimasiTokPerDetik)}</span>
                ${p.dukungThinking ? `<span>✦ ${esc(tr('Thinking Mode'))}</span>` : ''}
                ${terlaluBerat ? `<span class="as-llm-warn">⚠ ${esc(tr('Mungkin berat untuk RAM perangkat ini'))}</span>` : ''}
              </div>
              ${sedangUnduh || terjeda ? `
                <div class="as-meter-bar"><div class="as-meter-isi" style="width:${prog?.percent || 0}%"></div></div>
                <div class="as-meter-ringkas">
                  <span>${esc(sedangUnduh ? tr('Mengunduh...') : tr('Terjeda (bisa dilanjutkan)'))} ${prog?.percent || 0}%</span>
                  <span>${formatUkuran(prog?.downloadedBytes || terpasang?.sizeBytes || 0)}${prog?.totalBytes > 0 ? ` / ${formatUkuran(prog.totalBytes)}` : ''}</span>
                </div>
              ` : ''}
              <div class="as-lab-kuis-aksi">
                ${sedangUnduh ? `
                  <button type="button" class="as-btn-sekunder as-btn-mini" data-llm-jeda="${esc(p.fileName)}">${esc(tr('Jeda Unduhan'))}</button>
                ` : lengkap ? `
                  ${sedangAktif ? `
                    <button type="button" class="as-btn-sekunder as-btn-mini" data-llm-lepas="${esc(p.fileName)}">${esc(tr('Lepas dari RAM'))}</button>
                  ` : `
                    <button type="button" class="as-btn-utama as-btn-mini" data-llm-muat="${esc(p.fileName)}" ${sedangMuat ? 'disabled' : ''}>${esc(sedangMuat === p.fileName ? tr('Memuat...') : tr('Muat & Aktifkan'))}</button>
                  `}
                  <button type="button" class="as-btn-sekunder as-btn-mini" data-llm-hapus="${esc(p.fileName)}">${esc(tr('Hapus'))}</button>
                ` : `
                  <button type="button" class="as-btn-utama as-btn-mini" data-llm-unduh="${esc(p.id)}">${esc(terjeda ? tr('Lanjutkan Unduhan') : tr('Unduh Model'))}</button>
                  ${terjeda ? `<button type="button" class="as-btn-sekunder as-btn-mini" data-llm-hapus="${esc(p.fileName)}">${esc(tr('Batalkan'))}</button>` : ''}
                `}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>

    ${modelKustom.length ? `
      <section class="as-st-kartu">
        <div class="as-st-label">${esc(tr('Model .gguf Hasil Impor'))} (${modelKustom.length})</div>
        <div class="as-lab-daftar">
          ${modelKustom.map(m => {
            const aktif = m.loaded || st.modelAktifFile === m.fileName;
            return `
              <article class="as-lab-item ${aktif ? 'as-pb-item aktif' : ''}">
                <div class="as-lab-item-atas">
                  <strong>${esc(m.fileName)}</strong>
                  <span class="as-lab-badge">${formatUkuran(m.sizeBytes)}</span>
                </div>
                <div class="as-lab-kuis-aksi">
                  ${m.loaded
                    ? `<button type="button" class="as-btn-sekunder as-btn-mini" data-llm-lepas="${esc(m.fileName)}">${esc(tr('Lepas dari RAM'))}</button>`
                    : `<button type="button" class="as-btn-utama as-btn-mini" data-llm-muat="${esc(m.fileName)}">${esc(tr('Muat & Aktifkan'))}</button>`}
                  <button type="button" class="as-btn-sekunder as-btn-mini" data-llm-hapus="${esc(m.fileName)}">${esc(tr('Hapus'))}</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>
    ` : ''}
  `;
}

function htmlTabParameter() {
  const st = ambilSetelanLlm();
  return `
    <section class="as-st-kartu">
      <div class="as-st-label">${esc(tr('Mode Hybrid Router'))}</div>
      <p class="as-st-bantuan">${esc(tr('Atur bagaimana Hara memilih antara Otak Instan 0 MB (<10 ms) dan mesin LLM (Offline / API).'))}</p>
      <div class="as-llm-seg" role="radiogroup">
        ${[
          { id: 'otomatis', label: 'Hybrid Otomatis' },
          { id: 'instan',   label: 'Otak Instan 0 MB' },
          { id: 'llm',      label: 'Utamakan LLM' },
        ].map(opt => `
          <button type="button" class="as-lab-preset-btn ${st.modeRouter === opt.id ? 'aktif' : ''}" data-llm-mode="${opt.id}">${esc(tr(opt.label))}</button>
        `).join('')}
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(tr('Mode Agen AI'))}</div>
      <p class="as-st-bantuan">${esc(tr('Mode Agen Penuh mengizinkan AI membaca data Hara lalu melanjutkan beberapa langkah otomatis (Think → Act → Observe).'))}</p>
      <div class="as-llm-seg" role="radiogroup">
        ${[
          { id: 'agen',  label: 'Mode Agen Penuh' },
          { id: 'cepat', label: 'Chat Cepat' },
        ].map(opt => `
          <button type="button" class="as-lab-preset-btn ${st.modeAgen === opt.id ? 'aktif' : ''}" data-llm-agen="${opt.id}">${esc(tr(opt.label))}</button>
        `).join('')}
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(tr('Sumber Otak LLM'))}</div>
      <p class="as-st-bantuan">${esc(tr('Pilih langsung apakah percakapan memakai Model Offline GGUF atau API Key (Grok, Cerebras, NaraRouter, dll.).'))}</p>
      <div class="as-llm-seg" role="radiogroup">
        ${[
          { id: 'otomatis', label: 'Otomatis' },
          { id: 'native',   label: 'Offline GGUF' },
          { id: 'endpoint', label: 'API Key / Endpoint' },
        ].map(opt => `
          <button type="button" class="as-lab-preset-btn ${st.sumberLlm === opt.id ? 'aktif' : ''}" data-llm-sumber="${opt.id}">${esc(tr(opt.label))}</button>
        `).join('')}
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(tr('Thinking Mode (Qwen3.5)'))}</div>
      <p class="as-st-bantuan">${esc(tr('Aktifkan alur berpikir langkah-demi-langkah untuk soal rumit, atau matikan agar balasan lebih cepat & langsung.'))}</p>
      <div class="as-llm-seg" role="radiogroup">
        ${[
          { id: 'mati',     label: 'Mati' },
          { id: 'otomatis', label: 'Otomatis' },
          { id: 'aktif',    label: 'Aktif' },
        ].map(opt => `
          <button type="button" class="as-lab-preset-btn ${st.thinkingMode === opt.id ? 'aktif' : ''}" data-llm-think="${opt.id}">${esc(tr(opt.label))}</button>
        `).join('')}
      </div>
    </section>

    <section class="as-st-kartu">
      <div class="as-st-baris-atas">
        <span class="as-st-label">${esc(tr('Jendela Konteks (Context Window)'))}</span>
        <div class="as-lab-preset-wrap">
          ${PRESET_KONTEKS.map(n => `
            <button type="button" class="as-lab-preset-btn ${st.nCtx === n ? 'aktif' : ''}" data-llm-ctx="${n}">${n / 1024}K</button>
          `).join('')}
        </div>
      </div>
      <p class="as-st-bantuan">${esc(tr('Tersinkron otomatis dengan Context Budget Manager (4K paling seimbang untuk RAM 8 GB).'))}</p>

      <div class="as-st-baris-atas" style="margin-top:10px">
        <span class="as-st-label">${esc(tr('Thread CPU Inferensi'))}</span>
        <div class="as-lab-preset-wrap">
          ${[
            { v: 0, l: tr('Otomatis') },
            { v: 2, l: '2' },
            { v: 4, l: '4' },
            { v: 6, l: '6' },
          ].map(o => `
            <button type="button" class="as-lab-preset-btn ${st.nThreads === o.v ? 'aktif' : ''}" data-llm-threads="${o.v}">${esc(o.l)}</button>
          `).join('')}
        </div>
      </div>
      <p class="as-st-bantuan">${esc(tr('Otomatis memakai 4 core kencang (paling cepat untuk HP Android big.LITTLE).'))}</p>

      <div class="as-llm-sliders">
        <label class="as-llm-sl-row">
          <div class="as-st-baris-atas"><span>Temperature</span><strong id="as-val-temp">${st.temperature}</strong></div>
          <input type="range" min="0" max="1.5" step="0.05" value="${st.temperature}" data-llm-range="temperature" />
        </label>
        <label class="as-llm-sl-row">
          <div class="as-st-baris-atas"><span>Top-P</span><strong id="as-val-topp">${st.topP}</strong></div>
          <input type="range" min="0.1" max="1.0" step="0.05" value="${st.topP}" data-llm-range="topP" />
        </label>
        <label class="as-llm-sl-row">
          <div class="as-st-baris-atas"><span>Repetition Penalty</span><strong id="as-val-rep">${st.repeatPenalty}</strong></div>
          <input type="range" min="1.0" max="1.5" step="0.02" value="${st.repeatPenalty}" data-llm-range="repeatPenalty" />
        </label>
        <label class="as-llm-sl-row">
          <div class="as-st-baris-atas"><span>${esc(tr('Panjang Maksimal (token)'))}</span><strong id="as-val-maxtok">${st.maxTokens}</strong></div>
          <input type="range" min="128" max="2048" step="64" value="${st.maxTokens}" data-llm-range="maxTokens" />
        </label>
        <label class="as-llm-sl-row">
          <div class="as-st-baris-atas"><span>${esc(tr('Auto-Unload Saat Idle (menit)'))}</span><strong id="as-val-idle">${st.autoUnloadMenit === 0 ? tr('Nonaktif') : `${st.autoUnloadMenit} mnt`}</strong></div>
          <input type="range" min="0" max="30" step="1" value="${st.autoUnloadMenit}" data-llm-range="autoUnloadMenit" />
        </label>
      </div>
    </section>
  `;
}

function htmlTabKoneksi() {
  const st = ambilSetelanLlm();
  const presetAktif = PRESET_PROVIDER_API.find(p => p.id === st.endpointProvider) || PRESET_PROVIDER_API[PRESET_PROVIDER_API.length - 1];
  const sumberChip = daftarModelRemote.length ? daftarModelRemote : (presetAktif.contohModel || []);
  const qModel = filterModelRemote.trim().toLowerCase();
  const saranModel = qModel ? sumberChip.filter(m => m.toLowerCase().includes(qModel)) : sumberChip;
  const profilTersimpan = daftarProfilKoneksi();
  const normAktif = normalisasiUrlEndpoint(st.endpointUrl);
  return `
    <section class="as-st-kartu">
      <div class="as-st-label">${esc(tr('Sumber Otak LLM Aktif'))}</div>
      <p class="as-st-bantuan">${esc(tr('Saat memilih API Key, seluruh persona karakter, memori, lorebook, & Author\'s Note otomatis dikirim penuh ke provider pilihanmu.'))}</p>
      <div class="as-llm-seg" role="radiogroup">
        ${[
          { id: 'otomatis', label: 'Otomatis' },
          { id: 'native',   label: 'Offline GGUF' },
          { id: 'endpoint', label: 'API Key / Endpoint' },
        ].map(opt => `
          <button type="button" class="as-lab-preset-btn ${st.sumberLlm === opt.id ? 'aktif' : ''}" data-llm-sumber="${opt.id}">${esc(tr(opt.label))}</button>
        `).join('')}
      </div>
    </section>

    ${profilTersimpan.length ? `
      <section class="as-st-kartu">
        <div class="as-st-label">${esc(tr('Profil Koneksi Tersimpan'))} (${profilTersimpan.length})</div>
        <p class="as-st-bantuan">${esc(tr('Ketuk untuk berpindah kembali ke koneksi API cloud sebelumnya dalam 1 klik.'))}</p>
        <div class="as-lab-daftar as-api-profil-list">
          ${profilTersimpan.map(p => {
            const aktif = st.endpointAktif && normAktif === p.url && st.endpointModel === p.model;
            return `
              <article class="as-lab-item ${aktif ? 'as-pb-item aktif' : ''}">
                <div class="as-lab-item-atas">
                  <strong>${esc(p.nama)}</strong>
                  ${aktif ? `<span class="as-lab-badge">${esc(tr('Aktif'))}</span>` : ''}
                </div>
                <div class="as-st-bantuan" style="margin:2px 0 8px;word-break:break-all">${esc(p.url)}</div>
                <div class="as-lab-kuis-aksi">
                  <button type="button" class="as-btn-utama as-btn-mini" data-llm-muat-profil="${esc(p.id)}">${esc(tr('Pakai Profil'))}</button>
                  <button type="button" class="as-btn-sekunder as-btn-mini" data-llm-hapus-profil="${esc(p.id)}">${esc(tr('Hapus'))}</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>
    ` : ''}

    <section class="as-st-kartu">
      <div class="as-st-label">${esc(tr('API Key Universal (OpenAI-Compatible)'))}</div>
      <p class="as-st-bantuan">${esc(tr('Mendukung xAI Grok, Cerebras, NaraRouter, OpenRouter, xKiro, Groq, OpenAI, Gemini, DeepSeek, Ollama, atau router API kustom apa pun.'))}</p>

      <div class="as-api-presets" role="group" aria-label="${esc(tr('Pilih preset provider API'))}">
        ${PRESET_PROVIDER_API.map(p => `
          <button type="button" class="as-lab-preset-btn ${st.endpointProvider === p.id ? 'aktif' : ''}" data-llm-provider="${esc(p.id)}">${esc(p.nama)}</button>
        `).join('')}
      </div>

      <form class="as-lab-form" id="as-llm-endpoint-form" style="margin-top:12px">
        <label class="as-pb-toggle">
          <input type="checkbox" name="endpointAktif" ${st.endpointAktif ? 'checked' : ''} />
          <strong>${esc(tr('Aktifkan API Key / Endpoint'))}</strong>
        </label>
        <label class="as-field">
          <span>${esc(tr('URL Endpoint (Base URL /v1 atau full /chat/completions)'))}</span>
          <input type="text" inputmode="url" class="as-st-input" name="endpointUrl" value="${esc(st.endpointUrl)}" placeholder="https://api.x.ai/v1/chat/completions" />
        </label>
        <label class="as-field">
          <span>${esc(tr('Nama Model'))}</span>
          <div class="as-api-model-row">
            <input type="text" class="as-st-input" name="endpointModel" value="${esc(st.endpointModel)}" placeholder="${esc(presetAktif.model || 'grok-3-mini')}" />
            <button type="button" class="as-btn-sekunder as-btn-mini" id="as-llm-ambil-model" ${sedangAmbilModel ? 'disabled' : ''}>
              ${esc(sedangAmbilModel ? tr('Memuat...') : tr('Ambil Model'))}
            </button>
          </div>
        </label>
        ${sumberChip.length > 12 ? `
          <input type="search" class="as-st-input as-api-model-filter" id="as-llm-filter-model" value="${esc(filterModelRemote)}" placeholder="${esc(tr('Cari dari {n} model…', { n: sumberChip.length }))}" />
        ` : ''}
        ${saranModel.length ? `
          <div class="as-api-model-chips">
            ${saranModel.map(m => `
              <button type="button" class="as-api-chip ${st.endpointModel === m ? 'aktif' : ''}" data-llm-pilih-model="${esc(m)}">${esc(m)}</button>
            `).join('')}
          </div>
        ` : (qModel ? `<p class="as-st-bantuan">${esc(tr('Tidak ada model yang cocok.'))}</p>` : '')}
        ${pesanModelRemote ? `<p class="as-st-bantuan">${esc(pesanModelRemote)}</p>` : ''}
        <label class="as-field">
          <span>${esc(tr('API Key'))}</span>
          <input type="password" class="as-st-input" name="endpointApiKey" value="${esc(st.endpointApiKey)}" placeholder="${esc(presetAktif.placeholderKey || tr('Tempel API Key di sini'))}" autocomplete="off" />
        </label>
        <details class="as-api-adv"${st.endpointHeaders ? ' open' : ''}>
          <summary>${esc(tr('Opsi Lanjutan: Header Tambahan (JSON)'))}</summary>
          <label class="as-field" style="margin-top:8px">
            <span>${esc(tr('Header Kustom (opsional, untuk proxy/router tertentu)'))}</span>
            <textarea class="as-st-input" name="endpointHeaders" rows="2" placeholder='{"X-Title":"Hara"}'>${esc(st.endpointHeaders)}</textarea>
          </label>
        </details>
        <div class="as-lab-kuis-aksi">
          <button type="submit" class="as-btn-utama">${esc(tr('Simpan Koneksi'))}</button>
          <button type="button" class="as-btn-sekunder" id="as-llm-uji" ${sedangUji ? 'disabled' : ''}>${esc(sedangUji ? tr('Menguji...') : tr('Uji Koneksi'))}</button>
        </div>
      </form>
      ${hasilUjiKoneksi ? `
        <div class="as-lab-kuis-jawab ${hasilUjiKoneksi.ok ? '' : 'as-llm-err'}">
          ${esc(hasilUjiKoneksi.ok
            ? `${tr('Koneksi berhasil!')} (${hasilUjiKoneksi.balasan})`
            : `${tr('Koneksi gagal:')} ${hasilUjiKoneksi.pesan}`)}
        </div>
      ` : ''}
    </section>
  `;
}

function segarkanMesin() {
  const isi = document.getElementById('as-mesin-isi');
  if (isi) isi.innerHTML = htmlIsiTab();
  document.querySelectorAll('#as-mesin-tabs [data-mesin-tab]').forEach(btn => {
    const aktif = btn.dataset.mesinTab === tabAktif;
    btn.classList.toggle('aktif', aktif);
    btn.setAttribute('aria-selected', String(aktif));
  });
  const sub = document.querySelector('#as-mesin-root .as-lab-sub span:last-child');
  if (sub) sub.textContent = statusMesinLlm().label;
}

async function muatStatusAwal() {
  infoPerangkat = await deteksiPerangkatLlm();
  modelTerpasang = await daftarModelTerpasang();
  if (document.getElementById('as-mesin-root')) segarkanMesin();
}

export function pasangEventMesinLlm() {
  muatStatusAwal();
  if (!lepasListenerProgress) {
    lepasListenerProgress = langgananProgressUnduhan(ev => {
      if (ev && ev.fileName) {
        statusUnduhan[ev.fileName] = ev;
        if (ev.status === 'done') {
          daftarModelTerpasang().then(arr => {
            modelTerpasang = arr;
            if (document.getElementById('as-mesin-root')) segarkanMesin();
          });
        } else if (document.getElementById('as-mesin-root')) {
          segarkanMesin();
        }
      }
    });
  }

  if (terikatDom) return;
  terikatDom = true;

  document.addEventListener('click', async e => {
    const root = document.getElementById('as-mesin-root');
    if (!root || !root.contains(e.target)) return;

    if (e.target.closest('#as-mesin-kembali')) {
      go('asisten');
      return;
    }

    const tabBtn = e.target.closest('[data-mesin-tab]');
    if (tabBtn) {
      tabAktif = tabBtn.dataset.mesinTab;
      segarkanMesin();
      return;
    }

    const unduhBtn = e.target.closest('[data-llm-unduh]');
    if (unduhBtn) {
      const id = unduhBtn.dataset.llmUnduh;
      const preset = PRESET_MODEL_LLM.find(p => p.id === id);
      if (preset) statusUnduhan[preset.fileName] = { status: 'downloading', percent: 0, downloadedBytes: 0, totalBytes: preset.ukuranBytes };
      segarkanMesin();
      const res = await unduhPresetModel(id);
      if (!res.ok && !res.paused) {
        if (preset) delete statusUnduhan[preset.fileName];
        toast(res.pesan || tr('Unduhan gagal'));
      } else if (res.ok) {
        toast(tr('Model selesai diunduh dan diverifikasi'));
      }
      await muatStatusAwal();
      return;
    }

    if (e.target.closest('[data-llm-jeda]')) {
      await jedaUnduhModel();
      toast(tr('Unduhan dijeda — dapat dilanjutkan kapan saja'));
      await muatStatusAwal();
      return;
    }

    if (e.target.closest('#as-llm-impor')) {
      const res = await imporBerkasGguf();
      if (res.ok) toast(tr('Model .gguf berhasil diimpor'));
      else toast(res.pesan || tr('Impor dibatalkan'));
      await muatStatusAwal();
      return;
    }

    const muatBtn = e.target.closest('[data-llm-muat]');
    if (muatBtn) {
      const fn = muatBtn.dataset.llmMuat;
      sedangMuat = fn;
      segarkanMesin();
      const res = await muatModelLokal(fn);
      sedangMuat = '';
      toast(res.ok ? tr('Model dimuat ke RAM dan siap dipakai') : (res.pesan || tr('Gagal memuat model')));
      await muatStatusAwal();
      return;
    }

    if (e.target.closest('[data-llm-lepas]')) {
      await lepasModelLokal();
      toast(tr('Model dilepas dari RAM'));
      await muatStatusAwal();
      return;
    }

    const hapusBtn = e.target.closest('[data-llm-hapus]');
    if (hapusBtn) {
      const fn = hapusBtn.dataset.llmHapus;
      await hapusModelLokal(fn);
      delete statusUnduhan[fn];
      toast(tr('Berkas model dihapus'));
      await muatStatusAwal();
      return;
    }

    const modeBtn = e.target.closest('[data-llm-mode]');
    if (modeBtn) {
      simpanSetelanLlm({ modeRouter: modeBtn.dataset.llmMode });
      segarkanMesin();
      return;
    }

    const agenBtn = e.target.closest('[data-llm-agen]');
    if (agenBtn) {
      simpanSetelanLlm({ modeAgen: agenBtn.dataset.llmAgen });
      segarkanMesin();
      return;
    }

    const muatProf = e.target.closest('[data-llm-muat-profil]');
    if (muatProf) {
      const p = muatProfilKoneksi(muatProf.dataset.llmMuatProfil);
      if (p) {
        daftarModelRemote = [];
        filterModelRemote = '';
        pesanModelRemote = '';
        hasilUjiKoneksi = null;
        toast(`${tr('Profil API dimuat')}: ${p.nama}`);
        segarkanMesin();
      }
      return;
    }

    const hapusProf = e.target.closest('[data-llm-hapus-profil]');
    if (hapusProf) {
      hapusProfilKoneksi(hapusProf.dataset.llmHapusProfil);
      toast(tr('Profil API dihapus'));
      segarkanMesin();
      return;
    }

    const sumberBtn = e.target.closest('[data-llm-sumber]');
    if (sumberBtn) {
      const s = sumberBtn.dataset.llmSumber;
      sinkronDrafFormEndpoint({
        sumberLlm: s,
        ...(s === 'endpoint' ? { endpointAktif: true } : {}),
      });
      segarkanMesin();
      return;
    }

    const provBtn = e.target.closest('[data-llm-provider]');
    if (provBtn) {
      const id = provBtn.dataset.llmProvider;
      const preset = PRESET_PROVIDER_API.find(p => p.id === id);
      if (preset) {
        daftarModelRemote = [];
        filterModelRemote = '';
        pesanModelRemote = '';
        hasilUjiKoneksi = null;
        const patch = { endpointProvider: preset.id };
        if (preset.url) patch.endpointUrl = preset.url;
        if (preset.model) patch.endpointModel = preset.model;
        simpanSetelanLlm(patch);
        segarkanMesin();
      }
      return;
    }

    const chipModel = e.target.closest('[data-llm-pilih-model]');
    if (chipModel) {
      const nama = chipModel.dataset.llmPilihModel || '';
      /* Selamatkan URL & API Key yang sedang diketik user agar tidak pernah ke-reset! */
      sinkronDrafFormEndpoint({ endpointModel: nama });
      segarkanMesin();
      return;
    }

    if (e.target.closest('#as-llm-ambil-model')) {
      /* Simpan draf form sebelum re-render agar URL & API Key baru tetap utuh */
      const draf = sinkronDrafFormEndpoint();
      sedangAmbilModel = true;
      filterModelRemote = '';
      pesanModelRemote = '';
      segarkanMesin();
      const res = await ambilDaftarModelEndpoint(draf);
      sedangAmbilModel = false;
      if (res.ok && res.models.length) {
        daftarModelRemote = res.models;
        pesanModelRemote = tr('Ditemukan {n} model — ketuk chip di atas untuk memilih.', { n: res.models.length });
      } else {
        daftarModelRemote = [];
        pesanModelRemote = res.pesan || tr('Gagal mengambil daftar model.');
      }
      segarkanMesin();
      return;
    }

    const thinkBtn = e.target.closest('[data-llm-think]');
    if (thinkBtn) {
      simpanSetelanLlm({ thinkingMode: thinkBtn.dataset.llmThink });
      segarkanMesin();
      return;
    }

    const ctxBtn = e.target.closest('[data-llm-ctx]');
    if (ctxBtn) {
      simpanSetelanLlm({ nCtx: Number(ctxBtn.dataset.llmCtx) });
      toast(tr('Jendela konteks & Context Budget diperbarui'));
      segarkanMesin();
      return;
    }

    const thrBtn = e.target.closest('[data-llm-threads]');
    if (thrBtn) {
      simpanSetelanLlm({ nThreads: Number(thrBtn.dataset.llmThreads) });
      toast(tr('Thread CPU diperbarui (berlaku saat muat model)'));
      segarkanMesin();
      return;
    }

    if (e.target.closest('#as-llm-uji')) {
      const draf = sinkronDrafFormEndpoint();
      sedangUji = true;
      hasilUjiKoneksi = null;
      segarkanMesin();
      hasilUjiKoneksi = await ujiKoneksiEndpoint(draf);
      sedangUji = false;
      segarkanMesin();
    }
  });

  document.addEventListener('input', e => {
    const root = document.getElementById('as-mesin-root');
    if (!root || !root.contains(e.target)) return;
    if (e.target.id === 'as-llm-filter-model') {
      filterModelRemote = e.target.value || '';
      /* Perbarui hanya daftar chip agar fokus ketikan tidak terputus */
      const st = ambilSetelanLlm();
      const chipsWrap = root.querySelector('.as-api-model-chips');
      const q = filterModelRemote.trim().toLowerCase();
      const cocok = q ? daftarModelRemote.filter(m => m.toLowerCase().includes(q)) : daftarModelRemote;
      if (chipsWrap) {
        chipsWrap.innerHTML = cocok.length
          ? cocok.map(m => `<button type="button" class="as-api-chip ${st.endpointModel === m ? 'aktif' : ''}" data-llm-pilih-model="${esc(m)}">${esc(m)}</button>`).join('')
          : `<span class="as-st-bantuan">${esc(tr('Tidak ada model yang cocok.'))}</span>`;
      }
      return;
    }
    const rng = e.target.closest('[data-llm-range]');
    if (!rng) return;
    const key = rng.dataset.llmRange;
    const val = Number(rng.value);
    const baru = simpanSetelanLlm({ [key]: val });
    const mapId = {
      temperature: 'as-val-temp',
      topP: 'as-val-topp',
      repeatPenalty: 'as-val-rep',
      maxTokens: 'as-val-maxtok',
      autoUnloadMenit: 'as-val-idle',
    };
    const lbl = document.getElementById(mapId[key]);
    if (lbl) {
      lbl.textContent = key === 'autoUnloadMenit'
        ? (baru.autoUnloadMenit === 0 ? tr('Nonaktif') : `${baru.autoUnloadMenit} mnt`)
        : String(baru[key]);
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target.closest('#as-llm-endpoint-form');
    if (!form) return;
    e.preventDefault();
    const aktif = !!form.querySelector('[name="endpointAktif"]')?.checked;
    const rawUrl = form.querySelector('[name="endpointUrl"]')?.value || '';
    const normUrl = normalisasiUrlEndpoint(rawUrl);
    const model = form.querySelector('[name="endpointModel"]')?.value || '';
    const apiKey = form.querySelector('[name="endpointApiKey"]')?.value || '';
    const headers = form.querySelector('[name="endpointHeaders"]')?.value || '';
    const cur = ambilSetelanLlm();
    const hasil = simpanSetelanLlm({
      endpointAktif: aktif,
      endpointUrl: normUrl || rawUrl,
      endpointModel: model,
      endpointApiKey: apiKey,
      endpointHeaders: headers,
      /* Jika pengguna baru saja menyalakan API Key, pastikan sumber LLM ikut berpindah ke endpoint
         agar langsung terpakai tanpa bentrok dengan model GGUF offline */
      sumberLlm: aktif ? 'endpoint' : (cur.sumberLlm === 'endpoint' ? 'otomatis' : cur.sumberLlm),
    });
    /* Simpan otomatis ke daftar Profil Koneksi Tersimpan agar bisa di-load ulang 1-ketuk kapan saja */
    if (hasil.endpointUrl && hasil.endpointModel) {
      simpanProfilKoneksi({
        provider: hasil.endpointProvider,
        url: hasil.endpointUrl,
        model: hasil.endpointModel,
        apiKey: hasil.endpointApiKey,
        headers: hasil.endpointHeaders,
      });
    }
    toast(tr('Konfigurasi & profil koneksi API disimpan'));
    segarkanMesin();
  });
}
