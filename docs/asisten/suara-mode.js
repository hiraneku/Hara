/**
 * Asisten Hara Fase 7.1 — Mode Obrolan Suara Layar Penuh (Hands-Free Voice Companion)
 *
 * - Menampilkan Avatar Sprite Pack karakter ukuran besar (6 ekspresi real-time).
 * - Status langsung: Siap · Mendengarkan · Berpikir · Berbicara.
 * - Dikte suara lokal -> kirim ke Asisten -> TTS lokal karakter secara otomatis.
 * - Saklar Auto-Lanjut (hands-free) untuk langsung mendengar lagi setelah balasan selesai.
 */

import { t as tr } from '../core/i18n.js?v=20261215084641';
import { esc } from '../core/dom.js?v=20261215084641';
import { ambilSpriteEkspresi, EKSPRESI_META } from './ekspresi.js?v=20261215084641';
import { PREFIX_AVATAR_IDB, ambilUrlAvatarTerCache } from './media-chat.js?v=20261215084641';
import {
  mulaiDikteSuara, hentikanDikteSuara, bacakanTeks, hentikanBicara,
  dukunganDikteSuara,
} from './suara.js?v=20261215084641';

let overlaySuara = null;
let statusAktif = 'siap'; // 'siap' | 'mendengar' | 'berpikir' | 'berbicara'
let autoLanjut = true;
let keyHandler = null;

export function tutupModeSuaraCompanion() {
  hentikanDikteSuara();
  hentikanBicara();
  statusAktif = 'siap';
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
  if (overlaySuara) {
    overlaySuara.remove();
    overlaySuara = null;
  }
}

export function statusModeSuaraCompanion() {
  return { terbuka: !!overlaySuara, status: statusAktif, autoLanjut };
}

function ekspresiDariStatus(st) {
  if (st === 'mendengar') return 'fokus';
  if (st === 'berpikir') return 'berpikir';
  if (st === 'berbicara') return 'senang';
  return 'menyapa';
}

function labelStatus(st) {
  if (st === 'mendengar') return tr('Sedang mendengarkan…');
  if (st === 'berpikir') return tr('Sedang berpikir…');
  if (st === 'berbicara') return tr('Sedang berbicara…');
  return tr('Ketuk mikrofon untuk mulai berbicara');
}

export function bukaModeSuaraCompanion({
  karakter,
  onKirimPesan,
  onTutup = null,
} = {}) {
  tutupModeSuaraCompanion();
  const kar = karakter || { id: 'hara', nama: 'Hara', warnaAksen: '#89b4fa', avatar: '' };
  const bg = document.createElement('div');
  bg.id = 'as-voice-bg';
  bg.className = 'as-vc-bg st-siap';
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-modal', 'true');
  bg.setAttribute('aria-label', tr('Mode Obrolan Suara'));
  bg.setAttribute('style', `--as-vc-ak:${kar.warnaAksen || '#89b4fa'}`);
  overlaySuara = bg;

  const avatarHtml = st => {
    const eksp = ekspresiDariStatus(st);
    const sprite = ambilSpriteEkspresi(kar, eksp);
    const url = sprite && sprite.startsWith(PREFIX_AVATAR_IDB) ? ambilUrlAvatarTerCache(sprite) : sprite;
    const meta = EKSPRESI_META[eksp] || EKSPRESI_META.menyapa || { ikon: '✦' };
    if (url) {
      return `<img class="as-vc-av-img" src="${esc(url)}" alt="${esc(kar.nama)}">`;
    }
    return `<span class="as-vc-av-txt">${esc((kar.nama || 'H').slice(0, 2).toUpperCase())}</span><em class="as-vc-av-em">${meta.ikon || '✦'}</em>`;
  };

  bg.innerHTML = `
    <div class="as-vc-top">
      <div class="as-vc-id">
        <b>${esc(kar.nama || 'Hara')}</b>
        <small>${esc(tr('Obrolan Suara Lokal'))}</small>
      </div>
      <div class="as-vc-top-acts">
        <label class="as-vc-auto">
          <input type="checkbox" id="as-vc-auto" ${autoLanjut ? 'checked' : ''}>
          <span>${esc(tr('Auto-lanjut'))}</span>
        </label>
        <button type="button" class="as-vc-x" data-vc="tutup" aria-label="${esc(tr('Tutup'))}">✕</button>
      </div>
    </div>

    <div class="as-vc-stage">
      <div class="as-vc-aura" aria-hidden="true"></div>
      <div class="as-vc-avatar" id="as-vc-avatar">${avatarHtml('siap')}</div>
      <div class="as-vc-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <p class="as-vc-status" id="as-vc-status" aria-live="polite">${esc(labelStatus('siap'))}</p>
      <div class="as-vc-sub" id="as-vc-sub">
        <p class="as-vc-user" id="as-vc-user" hidden></p>
        <p class="as-vc-reply" id="as-vc-reply">${esc(tr('Hai! Bicaralah dengan santai — aku mendengarkan secara offline di perangkatmu.'))}</p>
      </div>
    </div>

    <div class="as-vc-foot">
      <button type="button" class="as-vc-btn" data-vc="diam" id="as-vc-diam">${esc(tr('Hentikan Suara'))}</button>
      <button type="button" class="as-vc-mic" data-vc="mic" id="as-vc-mic" aria-label="${esc(tr('Mulai atau hentikan bicara'))}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>
        </svg>
      </button>
      <form class="as-vc-quick" data-vc-form>
        <input type="text" id="as-vc-inp" placeholder="${esc(tr('Atau ketik cepat…'))}" aria-label="${esc(tr('Ketik pesan suara'))}">
        <button type="submit" class="as-vc-btn">${esc(tr('Kirim'))}</button>
      </form>
    </div>
  `;

  const setStatus = st => {
    statusAktif = st;
    bg.classList.remove('st-siap', 'st-mendengar', 'st-berpikir', 'st-berbicara');
    bg.classList.add(`st-${st}`);
    const av = bg.querySelector('#as-vc-avatar');
    if (av) av.innerHTML = avatarHtml(st);
    const stEl = bg.querySelector('#as-vc-status');
    if (stEl) stEl.textContent = labelStatus(st);
  };

  const prosesUcapan = async teks => {
    const bersih = String(teks || '').trim();
    if (!bersih || overlaySuara !== bg) return;
    const uEl = bg.querySelector('#as-vc-user');
    if (uEl) { uEl.hidden = false; uEl.textContent = `“${bersih}”`; }
    setStatus('berpikir');

    let balasan = '';
    try {
      balasan = String(await onKirimPesan?.(bersih, { modeVoice: true }) || '').trim();
    } catch {
      balasan = tr('Maaf, terjadi gangguan saat menyiapkan balasan.');
    }
    if (overlaySuara !== bg) return;

    const rEl = bg.querySelector('#as-vc-reply');
    if (rEl && balasan) rEl.textContent = balasan;

    if (balasan) {
      setStatus('berbicara');
      await new Promise(resolve => {
        let selesai = false;
        const done = () => { if (!selesai) { selesai = true; resolve(); } };
        Promise.resolve(bacakanTeks(balasan, { karakterId: kar.id, onSelesai: done }))
          .then(ok => { if (!ok) done(); })
          .catch(done);
      });
    }
    if (overlaySuara !== bg) return;
    setStatus('siap');
    if (autoLanjut && dukunganDikteSuara()) {
      setTimeout(() => { if (overlaySuara === bg && statusAktif === 'siap') mulaiDengar(); }, 320);
    }
  };

  const mulaiDengar = () => {
    hentikanBicara();
    if (!dukunganDikteSuara()) {
      const stEl = bg.querySelector('#as-vc-status');
      if (stEl) stEl.textContent = tr('Dikte suara tidak tersedia di peramban ini — gunakan kotak ketik cepat.');
      bg.querySelector('#as-vc-inp')?.focus();
      return;
    }
    setStatus('mendengar');
    mulaiDikteSuara({
      onHasil: (teks, final) => {
        const uEl = bg.querySelector('#as-vc-user');
        if (uEl && teks) { uEl.hidden = false; uEl.textContent = teks; }
        if (final && teks) prosesUcapan(teks);
      },
      onSelesai: () => {
        if (statusAktif === 'mendengar') setStatus('siap');
      },
      onGalat: () => setStatus('siap'),
    });
  };

  bg.addEventListener('click', e => {
    const b = e.target.closest('[data-vc]');
    if (!b) return;
    const cmd = b.dataset.vc;
    if (cmd === 'tutup') {
      tutupModeSuaraCompanion();
      onTutup?.();
      return;
    }
    if (cmd === 'diam') {
      hentikanBicara();
      hentikanDikteSuara();
      setStatus('siap');
      return;
    }
    if (cmd === 'mic') {
      if (statusAktif === 'mendengar') {
        hentikanDikteSuara();
        setStatus('siap');
      } else {
        mulaiDengar();
      }
    }
  });

  bg.addEventListener('change', e => {
    if (e.target?.id === 'as-vc-auto') autoLanjut = !!e.target.checked;
  });

  bg.addEventListener('submit', e => {
    const f = e.target.closest('[data-vc-form]');
    if (!f) return;
    e.preventDefault();
    const inp = bg.querySelector('#as-vc-inp');
    const teks = String(inp?.value || '').trim();
    if (!teks) return;
    inp.value = '';
    prosesUcapan(teks);
  });

  keyHandler = e => {
    if (e.key === 'Escape' && overlaySuara === bg) {
      tutupModeSuaraCompanion();
      onTutup?.();
    }
  };
  document.addEventListener('keydown', keyHandler);

  document.body.appendChild(bg);
  return bg;
}
