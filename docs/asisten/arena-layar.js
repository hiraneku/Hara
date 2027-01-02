/* Persona Arena — layar meja kartu. Kartu digambar vektor (CSS) dengan
   bentuk warna ●▲■◆ agar terbaca tanpa warna pun; reaksi memakai emoji
   animasi WebP lokal (asisten/aset/emoji-anim/). Logika permainan seluruhnya
   milik arena-kartu.js + arena-main.js; modul ini hanya merender & mengirim
   aksi. Semua gerak dimatikan pada prefers-reduced-motion. */
import { WARNA_ARENA, kartuTeratas, bolehMainkan } from './arena-kartu.js?v=20261216024527';
import {
  buatPertandinganArena, langkahBot, aksiPemain, chatPemain, finalkanCatatan, PENJAGA, statistikLawan,
} from './arena-main.js?v=20261216024527';
import { daftarKarakter, karakterAktif } from './karakter.js?v=20261216024527';
import { htmlAvatarKarakter } from './karakter-layar.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

const V = '20261216024527';
const RUTE_EMOJI = k => `asisten/aset/emoji-anim/${k}.webp?v=${V}`;
const MODES = [
  { id: 'duel', label: 'Duel 1v1', ket: () => tr('Lawan satu karaktermu — cepat dan personal') },
  { id: 'tim', label: 'Tim 2v2', ket: () => tr('Dua lawan dua — partner bot-mu bisa diminta warna lewat chat') },
  { id: 'ffa3', label: 'Meja 3', ket: () => tr('Tiga pemain di satu meja, semua untuk diri sendiri') },
  { id: 'ffa4', label: 'Meja 4', ket: () => tr('FFA empat pemain — meja paling ramai') },
];
const jumlahKursi = mode => (mode === 'duel' ? 2 : mode === 'tim' ? 4 : mode === 'ffa3' ? 3 : 4);
const CHIP = [
  'Halo!', 'Kamu payah!', 'Hebat mainnya!', 'Ampun, jangan aku…', 'Biru dong!', 'Kamu bluff ya?',
];

let el = null;
let state = null;
let modeDipilih = 'duel';
let tokenLoop = 0;
let reaksiSeat = {}; // seatIdx -> { emoji, sampai }
let pesanChat = []; // { dari, teks, emoji? }
let kartuDitunda = null; // kartu wild milik pemain menunggu pilih warna
let logTerakhir = '';
/* Alur bertahap: menu → pilih karakter → bagi kartu → main. */
let fase = 'menu'; // 'menu' | 'pilih' | 'bagi' | 'main'
let karakterPemainId = null;
let pemainCharDiatur = false;
let lawanTerpilih = new Set();
let bagiLangkah = 0; // 0..7 putaran pembagian
let chatTerbuka = false; // panel obrolan melebar di atas dock

function gerakKurang() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch { return false; }
}
const jedaBot = () => (gerakKurang() ? 60 : 680);
const tunda = ms => new Promise(r => setTimeout(r, ms));

function simbolWarna(warna) {
  return WARNA_ARENA.find(w => w.id === warna)?.simbol || '●';
}
function labelKartu(c) {
  if (!c) return '';
  if (c.jenis === 'angka') return `${c.nilai}`;
  if (c.jenis === 'skip') return '⊘';
  if (c.jenis === 'reverse') return '⇄';
  if (c.jenis === 'draw2') return '+2';
  if (c.jenis === 'wild') return 'WILD';
  if (c.jenis === 'wild4') return '+4';
  return '?';
}
function kelasKartu(c) {
  if (!c) return 'arena-card arena-card-empty';
  if (c.jenis === 'wild' || c.jenis === 'wild4') return 'arena-card arena-card-wild';
  return `arena-card arena-card-${c.warna}`;
}
function htmlKartu(c, { kecil = false, mati = false } = {}) {
  const cls = kelasKartu(c) + (kecil ? ' arena-card-kecil' : '') + (mati ? ' arena-card-mati' : '');
  const sim = c?.warna ? simbolWarna(c.warna) : '✦';
  return `<div class="${cls}" aria-hidden="true"><span class="arena-card-sim">${sim}</span><span class="arena-card-nilai">${esc(labelKartu(c))}</span></div>`;
}
function htmlKartuBelakang() {
  return `<div class="arena-card arena-card-belakang" aria-hidden="true"><span class="arena-card-sim">✦</span></div>`;
}

function emojiSeatAktif(seatIdx) {
  const r = reaksiSeat[seatIdx];
  if (r && Date.now() < r.sampai) return r.emoji;
  const kursi = state?.kursi[seatIdx];
  if (kursi?.isBot && kursi.tangan.length === 1 && state.status !== 'selesai') return 'gugup';
  return null;
}
function nyalakanReaksi(seatIdx, emoji) {
  if (seatIdx == null || !emoji) return;
  reaksiSeat[seatIdx] = { emoji, sampai: Date.now() + 2600 };
}

function namaKursi(i) { return state?.kursi[i]?.nama || `Pemain ${i + 1}`; }

function teksPeristiwa(evts) {
  const baris = [];
  for (const e of evts || []) {
    if (e.jenis === 'main') baris.push(`${namaKursi(e.seatIdx)} memainkan kartu.`);
    else if (e.jenis === 'ambil-paksa') baris.push(`${namaKursi(e.seatIdx)} mengambil ${e.jumlah} kartu (${e.karena === 'wild4' ? '+4' : e.karena === 'draw2' ? '+2' : 'penalti'}).`);
    else if (e.jenis === 'reverse') baris.push(`Arah berbalik!`);
    else if (e.jenis === 'skip') baris.push(`${namaKursi(e.seatIdx)} dilewati.`);
    else if (e.jenis === 'deklarasi-uno') baris.push(`${namaKursi(e.seatIdx)}: UNO!`);
    else if (e.jenis === 'penalti-uno') baris.push(`${namaKursi(e.seatIdx)} lupa UNO — ambil 2.`);
    else if (e.jenis === 'kesempatan-tantang') baris.push(`+4 dari ${namaKursi(e.olehSeatIdx)} — bisa ditantang!`);
    else if (e.jenis === 'tantangan-berhasil') baris.push(`Bluff ketahuan! ${namaKursi(e.olehSeatIdx)} ambil 4.`);
    else if (e.jenis === 'tantangan-gagal') baris.push(`Tantangan meleset — ${namaKursi(e.seatIdx)} ambil 6.`);
    else if (e.jenis === 'ambil') baris.push(`${namaKursi(e.seatIdx)} mengambil kartu.`);
    else if (e.jenis === 'ronde-selesai') baris.push(`${namaKursi(e.seatIdx)} memenangkan ronde (+${e.poin}).`);
    else if (e.jenis === 'batas-daur') baris.push(`Dek sudah berputar jauh — ronde ditutup.`);
  }
  return baris.filter(Boolean);
}

function dorongChat(dariSeatIdx, teks, emoji) {
  if (!teks) return;
  pesanChat.push({ dari: namaKursi(dariSeatIdx), teks, emoji });
  if (pesanChat.length > 40) pesanChat.splice(0, pesanChat.length - 40);
}

function prosesHasil(hasil) {
  if (!hasil) return;
  for (const e of hasil.events || []) {
    if (e.jenis === 'reverse') nyalakanReaksi(e.seatIdx, 'kaget');
    else if (e.jenis === 'deklarasi-uno') nyalakanReaksi(e.seatIdx, 'gembira');
    else if (e.jenis === 'penalti-uno') nyalakanReaksi(e.seatIdx, 'gugup');
    else if (e.jenis === 'ambil-paksa') nyalakanReaksi(e.seatIdx, e.karena === 'wild4' ? 'marah' : 'kaget');
    else if (e.jenis === 'tantangan-berhasil') { nyalakanReaksi(e.seatIdx, 'licik'); nyalakanReaksi(e.olehSeatIdx, 'marah'); }
    else if (e.jenis === 'tantangan-gagal') { nyalakanReaksi(e.seatIdx, 'marah'); nyalakanReaksi(e.olehSeatIdx, 'licik'); }
    else if (e.jenis === 'ronde-selesai') {
      nyalakanReaksi(e.seatIdx, 'gembira');
      state?.kursi.forEach((k, i) => { if (i !== e.seatIdx) nyalakanReaksi(i, 'sedih'); });
    }
  }
  const baris = teksPeristiwa(hasil.events);
  if (baris.length) logTerakhir = baris[baris.length - 1];
  for (const c of hasil.chat || []) {
    dorongChat(c.seatIdx, c.respon, c.emoji);
    if (c.emoji) nyalakanReaksi(c.seatIdx, c.emoji);
  }
}

function htmlLawan(i) {
  const k = state.kursi[i];
  const meta = state.kursiMeta?.[i] || {};
  const aktif = (state.status === 'main' && state.giliran === i) || (state.status === 'tantangan' && state.menunggu?.seatIdxKorban === i);
  const emoji = emojiSeatAktif(i);
  const backs = Math.min(8, k.tangan.length);
  const lencana = meta.penjaga ? `<span class="arena-lencana">${esc(tr('Penjaga Meja'))}</span>` : '';
  const skuad = state.mode === 'tim' ? `<span class="arena-tim arena-tim-${k.tim}">${k.tim === 0 ? 'A' : 'B'}</span>` : '';
  return `<div class="arena-lawan ${aktif ? 'arena-lawan-aktif' : ''}" data-seat="${i}">
    <div class="arena-lawan-atas">
      ${htmlAvatarKarakter({ nama: k.nama, avatar: meta.avatar || null, aksen: meta.aksen || '#888' }, 'as-av arena-av')}
      <div class="arena-lawan-info"><strong>${esc(k.nama)}</strong>${lencana}${skuad}
        <small>${esc(tr('{n} kartu', { n: k.tangan.length }))} · ${esc(tr('Skor {s}', { s: state.skorKursi?.[i] ?? 0 }))}</small></div>
      ${emoji ? `<img class="arena-emoji" src="${RUTE_EMOJI(emoji)}" alt="" width="44" height="44" loading="lazy">` : ''}
    </div>
    <div class="arena-backs" aria-hidden="true">${'<span class="arena-backmini"></span>'.repeat(backs)}</div>
    ${k.tangan.length === 1 && !k.deklarasiUNO && state.status !== 'selesai' ? `<span class="arena-uno-mini">UNO!</span>` : ''}
  </div>`;
}

function htmlMeja() {
  const atas = kartuTeratas(state);
  const pemainIdx = state.kursi.findIndex(k => !k.isBot);
  const giliranPemain = state.status === 'main' && state.giliran === pemainIdx;
  const menungguPemain = state.status === 'tantangan' && state.menunggu?.seatIdxKorban === pemainIdx;
  const tanganPemain = state.kursi[pemainIdx]?.tangan || [];
  const baruUid = state.baruDiambil && state.baruDiambil.seatIdx === pemainIdx ? state.baruDiambil.uid : null;
  const arahCls = state.arah === 1 ? 'arena-arah-kanan' : 'arena-arah-kiri';

  const kartuPemainHtml = tanganPemain.map(c => {
    const legal = giliranPemain && bolehMainkan(state, c) && (!baruUid || c.uid === baruUid);
    return `<button type="button" class="arena-kartu-btn ${legal ? 'arena-kartu-legal' : ''}" data-arena-kartu="${esc(c.uid)}" ${legal ? '' : 'disabled'} aria-label="${esc(labelKartu(c))} ${esc(c.warna || 'wild')}">
      ${htmlKartu(c, { mati: !legal })}
    </button>`;
  }).join('');

  const unanim = state.mode === 'tim'
    ? `<div class="arena-skor-besar">${esc(tr('Tim A {a} · Tim B {b}', { a: state.skorTim?.[0] ?? 0, b: state.skorTim?.[1] ?? 0 }))}</div>`
    : '';

  const tawarTantang = menungguPemain ? `<div class="arena-banner arena-banner-tantang" role="alert">
      <span>${esc(tr('{nama} baru saja memainkan +4. Tantang bluff-nya? (ketahuan: dia ambil 4 · meleset: kamu ambil 6)', { nama: namaKursi(state.menunggu.seatIdxPelaku) }))}</span>
      <button type="button" class="as-btn arena-btn-tantang" data-arena="tantang">${esc(tr('Tantang!'))}</button>
      <button type="button" class="as-btn-sek" data-arena="terima">${esc(tr('Terima +4'))}</button>
    </div>` : '';

  const pemilihWarna = kartuDitunda ? `<div class="arena-pilih-warna" role="group" aria-label="${esc(tr('Pilih warna'))}">
      <span>${esc(tr('Pilih warna:'))}</span>
      ${WARNA_ARENA.map(w => `<button type="button" class="arena-warna arena-warna-${w.id}" data-arena-warna="${w.id}" aria-label="${esc(w.label)}">${w.simbol}</button>`).join('')}
    </div>` : '';

  const perluUno = giliranPemain && tanganPemain.length === 1 && !state.kursi[pemainIdx].deklarasiUNO;
  const selesai = state.status === 'selesai';
  const pemenangIdx = state.pemenang;
  let bannerAkhir = '';
  if (selesai) {
    let teksAkhir;
    if (state.mode === 'tim') {
      const timMenang = state.juaraSeri?.tim ?? state.kursi[pemenangIdx]?.tim;
      const timPemain = state.kursi[pemainIdx].tim;
      teksAkhir = timMenang === timPemain ? tr('Tim kamu menang ronde ini! (+{poin})', { poin: state.poinRondeTerakhir }) : tr('Tim lawan memenangkan ronde ini. (+{poin})', { poin: state.poinRondeTerakhir });
    } else {
      teksAkhir = pemenangIdx === pemainIdx ? tr('Kamu memenangkan ronde ini! (+{poin})', { poin: state.poinRondeTerakhir }) : tr('{nama} memenangkan ronde ini. (+{poin})', { nama: namaKursi(pemenangIdx), poin: state.poinRondeTerakhir });
    }
    bannerAkhir = `<div class="arena-banner arena-banner-akhir" role="alert"><strong>${esc(teksAkhir)}</strong>
      <button type="button" class="as-btn" data-arena="main-lagi">${esc(tr('Main Lagi'))}</button></div>`;
  }

  return `<div class="arena-atas">
      <div class="arena-lawans">${state.kursi.map((k, i) => (k.isBot ? htmlLawan(i) : '')).join('')}</div>
    </div>
    ${unanim}
    <div class="arena-tengah">
      <button type="button" class="arena-deck" data-arena="ambil" ${giliranPemain && !baruUid ? '' : 'disabled'} aria-label="${esc(tr('Ambil kartu dari dek'))}">
        ${htmlKartuBelakang()}<span class="arena-deck-jml">${state.deck.length}</span>
      </button>
      <div class="arena-arah ${arahCls}" aria-hidden="true">➜</div>
      <div class="arena-buang">${htmlKartu(atas)}<span class="arena-warna-aktif">${esc(tr('Warna aktif:'))} ${simbolWarna(state.warnaAktif)} ${esc(state.warnaAktif)}</span></div>
    </div>
    ${tawarTantang}${pemilihWarna}${bannerAkhir}
    <div class="arena-log" role="status">${esc(logTerakhir || tr('Permainan dimulai. Semoga beruntung!'))}</div>
    <div class="arena-pemain-baris">
      <div class="arena-kamu">
        ${htmlAvatarKarakter(state.kursiMeta?.[pemainIdx] || { nama: 'Kamu' }, 'as-av arena-av')}
        <span class="arena-kamu-txt"><strong>${esc(namaKursi(pemainIdx))}</strong>
        <small>${esc(tr('{n} kartu', { n: tanganPemain.length }))} · ${esc(tr('Skor {s}', { s: state.skorKursi?.[pemainIdx] ?? 0 }))}</small>
        ${state.mode === 'tim' ? `<span class="arena-tim arena-tim-${state.kursi[pemainIdx].tim}">Tim ${state.kursi[pemainIdx].tim === 0 ? 'A' : 'B'}</span>` : ''}
        </span>
      </div>
      <button type="button" class="arena-btn-uno ${perluUno ? 'arena-btn-uno-menyala' : ''}" data-arena="uno" ${perluUno ? '' : 'disabled'}>UNO!</button>
      ${baruUid ? `<button type="button" class="as-btn-sek" data-arena="lewat">${esc(tr('Lewati giliran'))}</button>` : ''}
    </div>
    <div class="arena-tangan" role="group" aria-label="${esc(tr('Kartumu'))}">${kartuPemainHtml}</div>`;
}

function htmlChat() {
  const pemainIdx = state.kursi.findIndex(k => !k.isBot);
  const balon = pesanChat.map(p => `<div class="arena-balon ${p.dari === namaKursi(pemainIdx) ? 'arena-balon-kamu' : ''}">
      ${p.emoji ? `<img class="arena-emoji-kecil" src="${RUTE_EMOJI(p.emoji)}" alt="" width="26" height="26" loading="lazy">` : ''}
      <div><strong>${esc(p.dari)}</strong><p>${esc(p.teks)}</p></div>
    </div>`).join('');
  const terakhir = pesanChat[pesanChat.length - 1];
  const pratinjau = !chatTerbuka && terakhir ? `<button type="button" class="arena-chat-pratinjau" data-arena="toggle-chat">
      ${terakhir.emoji ? `<img class="arena-emoji-kecil" src="${RUTE_EMOJI(terakhir.emoji)}" alt="" width="24" height="24" loading="lazy">` : ''}
      <span><strong>${esc(terakhir.dari)}:</strong> ${esc(terakhir.teks)}</span>
    </button>` : '';
  const panel = chatTerbuka ? `<div class="arena-chat-list" id="arena-chat-list">${balon || `<p class="arena-chat-kosong">${esc(tr('Ucapkan sesuatu — lawanmu bisa mendengar… dan mengingatnya.'))}</p>`}</div>` : '';
  return `<div class="arena-chat-dock">
    ${pratinjau}${panel}
    <div class="arena-chips">${CHIP.map(c => `<button type="button" class="arena-chip" data-arena-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <form class="arena-chat-form" id="arena-chat-form">
      <button type="button" class="arena-chat-toggle" data-arena="toggle-chat" aria-expanded="${chatTerbuka}" aria-label="${esc(tr('Obrolan'))}">💬</button>
      <input id="arena-chat-input" type="text" autocomplete="off" maxlength="140" placeholder="${esc(tr('Kirim pesan ke meja…'))}" aria-label="${esc(tr('Kirim pesan ke meja'))}">
      <button type="submit" class="as-btn">${esc(tr('Kirim'))}</button>
    </form>
  </div>`;
}


const LABEL_DIMENSI = { hangat: 'Hangat', santai: 'Santai', humoris: 'Humoris', mendalam: 'Mendalam', empatik: 'Empatik', proaktif: 'Proaktif' };
function tagKepribadian(k) {
  const entri = Object.entries(k?.dimensi || {})
    .filter(([, v]) => Number(v) >= 58)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 3)
    .map(([key]) => LABEL_DIMENSI[key] || key);
  if (entri.length) return entri;
  return k?.peran ? [String(k.peran).slice(0, 24)] : [];
}

function htmlMenu() {
  const roster = rosterBersih();
  const tumpuk = roster.slice(0, 4).map(k => htmlAvatarKarakter(k, 'as-av arena-av-kecil')).join('');
  const modeCards = MODES.map(m => `<button type="button" class="arena-mode-kartu" data-arena-mode-pilih="${m.id}">
      <span class="arena-mode-ikon" aria-hidden="true"><i class="arena-dot arena-dot-merah"></i><i class="arena-dot arena-dot-biru"></i><i class="arena-dot arena-dot-hijau"></i><i class="arena-dot arena-dot-kuning"></i></span>
      <span class="arena-mode-txt"><strong>${esc(m.label)}</strong><small>${esc(m.ket())}</small></span>
      <span class="arena-mode-tumpuk">${tumpuk}</span>
    </button>`).join('');
  const kartuKarakter = roster.map(k => {
    const st = statistikLawan(k.id);
    const tags = tagKepribadian(k).map(tg => `<span class="arena-tag">${esc(tg)}</span>`).join('');
    return `<div class="arena-karakter-kartu">
      ${htmlAvatarKarakter(k, 'as-av arena-av-besar')}
      <strong>${esc(k.nama || k.id)}</strong>
      ${tags ? `<span class="arena-tags">${tags}</span>` : ''}
      ${st.main > 0 ? `<small>${esc(tr('{n} main bersamamu', { n: st.main }))}</small>` : `<small>${esc(tr('Belum pernah duduk semeja'))}</small>`}
    </div>`;
  }).join('');
  return `<div class="arena-lobby">
    <div class="arena-hero">
      <h4>${esc(tr('Ambil kursimu, duduklah.'))}</h4>
      <p>${esc(tr('Main kartu melawan karakter yang mengingatmu — cara bermain mereka lahir dari kepribadian yang kamu berikan, bukan tingkat kesulitan.'))}</p>
    </div>
    <div class="arena-lobby-lab">${esc(tr('Pilih permainanmu'))}</div>
    <div class="arena-mode-list">${modeCards}</div>
    ${roster.length ? `<div class="arena-lobby-lab">${esc(tr('Karaktermu siap duduk'))}</div>
    <div class="arena-karakter-strip">${kartuKarakter}</div>` : ''}
    <p class="arena-menu-cat">${esc(tr('Lawan selalu karakter Studio-mu sendiri — bila roster kurang, Penjaga Meja menemani dengan label jelas.'))}</p>
  </div>`;
}

function rosterBersih() {
  try { return daftarKarakter().filter(k => k?.id); } catch { return []; }
}

function masukPilih() {
  fase = 'pilih';
  const roster = rosterBersih();
  if (!pemainCharDiatur) {
    pemainCharDiatur = true;
    try { karakterPemainId = karakterAktif()?.id || null; } catch { karakterPemainId = null; }
  }
  const perlu = jumlahKursi(modeDipilih) - 1;
  lawanTerpilih = new Set(
    roster.filter(k => k.id !== karakterPemainId).slice(0, perlu).map(k => k.id),
  );
  render();
}

function htmlPilih() {
  const roster = rosterBersih();
  const perlu = jumlahKursi(modeDipilih) - 1;
  const modeLabel = MODES.find(m => m.id === modeDipilih)?.label || modeDipilih;
  const chipsPemain = [`<button type="button" class="arena-chip-pilih ${!karakterPemainId ? 'on' : ''}" data-arena-sebagai="" aria-pressed="${!karakterPemainId}">${esc(tr('Kamu (polos)'))}</button>`,
    ...roster.map(k => `<button type="button" class="arena-chip-pilih ${karakterPemainId === k.id ? 'on' : ''}" data-arena-sebagai="${esc(k.id)}" aria-pressed="${karakterPemainId === k.id}">${esc(k.nama || k.id)}</button>`)].join('');
  const urutanPilih = [...lawanTerpilih];
  const labelKursi = idx => {
    if (modeDipilih !== 'tim') return tr('Lawan');
    return idx === 1 ? tr('Partner') : tr('Lawan');
  };
  const kartuGrid = roster.map(k => {
    const idxPilih = urutanPilih.indexOf(k.id);
    const on = idxPilih >= 0;
    const sebagaiPemain = karakterPemainId === k.id;
    const tags = tagKepribadian(k).map(tg => `<span class="arena-tag">${esc(tg)}</span>`).join('');
    return `<button type="button" class="arena-kartu-karakter ${on ? 'on' : ''} ${sebagaiPemain ? 'arena-kartu-karakter-mati' : ''}" data-arena-toggle-lawan="${esc(k.id)}" ${sebagaiPemain ? 'disabled' : ''} aria-pressed="${on}">
      ${htmlAvatarKarakter(k, 'as-av arena-av-besar')}
      <strong>${esc(k.nama || k.id)}</strong>
      <small class="arena-kartu-karakter-tagline">${esc(k.tagline || k.peran || '')}</small>
      ${tags ? `<span class="arena-tags">${tags}</span>` : ''}
      ${sebagaiPemain ? `<span class="arena-lencana-kursi">${esc(tr('dimainkan kamu'))}</span>` : on ? `<span class="arena-lencana-kursi">${esc(labelKursi(idxPilih))} ✓</span>` : ''}
    </button>`;
  }).join('');
  const kurang = Math.max(0, perlu - roster.filter(k => k.id !== karakterPemainId).length);
  return `<div class="arena-pilih">
    <div class="arena-pilih-atas">
      <div class="arena-pilih-lab">${esc(tr('Mode: {m}', { m: modeLabel }))} · ${esc(tr('Kamu bermain sebagai'))}</div>
      <div class="arena-chip-row arena-chip-row-geser">${chipsPemain}</div>
    </div>
    <div class="arena-pilih-gulir">
      <div class="arena-pilih-grid">${kartuGrid || `<p class="arena-chat-kosong">${esc(tr('Belum ada karakter di Studio. Penjaga Meja akan menemanimu.'))}</p>`}</div>
    </div>
    <div class="arena-pilih-bawah">
      <div class="arena-pilih-count"><strong>${esc(tr('Pilih lawanmu ({x}/{n})', { x: lawanTerpilih.size, n: perlu }))}</strong>
      <small>${esc(tr('dari karaktermu sendiri; sisanya diisi otomatis lalu Penjaga Meja bila kurang'))}${kurang ? ` · ${esc(tr('{n} Penjaga Meja akan duduk', { n: kurang }))}` : ''}</small></div>
      <button type="button" class="as-btn-sek" data-arena="ke-menu">${esc(tr('Kembali'))}</button>
      <button type="button" class="as-btn arena-btn-mulai" data-arena="mulai-dari-pilihan">${esc(tr('Mulai Bermain'))}</button>
    </div>
  </div>`;
}

function htmlBagi() {
  const metas = state.kursiMeta || [];
  const lawans = state.kursi.map((k, i) => {
    if (!k.isBot) return '';
    const meta = metas[i] || {};
    return `<div class="arena-lawan"><div class="arena-lawan-atas">
      ${htmlAvatarKarakter({ nama: k.nama, avatar: meta.avatar || null, aksen: meta.aksen || '#888' }, 'as-av arena-av')}
      <div class="arena-lawan-info"><strong>${esc(k.nama)}</strong></div></div>
      <div class="arena-backs">${'<span class="arena-backmini"></span>'.repeat(Math.min(8, bagiLangkah))}</div></div>`;
  }).join('');
  const backsPemain = Array.from({ length: Math.min(7, bagiLangkah) }, () => `<span class="arena-backbesar"></span>`).join('');
  return `<div class="arena-bagi">
    <div class="arena-lawans">${lawans}</div>
    <div class="arena-tengah">
      <div class="arena-deck" aria-hidden="true">${htmlKartuBelakang()}</div>
      <div class="arena-buang">${htmlKartu(null)}<span class="arena-warna-aktif">${esc(tr('Membagikan kartu… {x}/7', { x: bagiLangkah }))}</span></div>
    </div>
    <div class="arena-bagi-pemain" aria-hidden="true">${backsPemain}</div>
    <div class="arena-pilih-acts">
      <button type="button" class="as-btn-sek" data-arena="lewati-bagi">${esc(tr('Lewati animasi'))}</button>
    </div>
  </div>`;
}

function labelFase() {
  if (fase === 'menu') return tr('Menu permainan');
  if (fase === 'pilih') return tr('Pemilihan karakter');
  if (fase === 'bagi') return tr('Pembagian kartu');
  return tr('Sedang bermain');
}

function render() {
  if (!el) return;
  if ((fase === 'main' || fase === 'bagi') && !state) return;
  let isi;
  if (fase === 'menu') isi = `<div class="arena-lobby-gulir">${htmlMenu()}</div>`;
  else if (fase === 'pilih') isi = htmlPilih();
  else if (fase === 'bagi') isi = `<div class="arena-main arena-main-penuh">${htmlBagi()}</div>`;
  else isi = `<div class="arena-play"><div class="arena-main">${htmlMeja()}</div>${htmlChat()}</div>`;
  const tombolMenu = (fase === 'main' || fase === 'pilih')
    ? `<button type="button" class="arena-btn-menu" data-arena="ke-menu">${esc(tr('Menu'))}</button>` : '';
  el.innerHTML = `<section class="as-sheet arena-sheet" role="dialog" aria-label="${esc(tr('Persona Arena'))}">
    <header class="as-drawer-hd arena-hd">
      <h3>${esc(tr('Persona Arena'))}</h3>
      <span class="arena-fase-lab">${esc(labelFase())}</span>
      ${tombolMenu}
      <button type="button" class="as-ico-btn" data-arena="tutup" aria-label="${esc(tr('Tutup'))}">✕</button>
    </header>
    ${isi}
  </section>`;
  const list = el.querySelector('#arena-chat-list');
  if (list) list.scrollTop = list.scrollHeight;
  ikatAcara();
}

function ikatAcara() {
  el.querySelectorAll('[data-arena-mode-pilih]').forEach(b => b.addEventListener('click', () => {
    modeDipilih = b.dataset.arenaModePilih;
    masukPilih();
  }));
  el.querySelectorAll('[data-arena-sebagai]').forEach(b => b.addEventListener('click', () => {
    karakterPemainId = b.dataset.arenaSebagai || null;
    if (karakterPemainId) lawanTerpilih.delete(karakterPemainId);
    render();
  }));
  el.querySelectorAll('[data-arena-toggle-lawan]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.arenaToggleLawan;
    const perlu = jumlahKursi(modeDipilih) - 1;
    if (lawanTerpilih.has(id)) lawanTerpilih.delete(id);
    else if (lawanTerpilih.size < perlu) lawanTerpilih.add(id);
    render();
  }));
  el.querySelectorAll('[data-arena-kartu]').forEach(b => b.addEventListener('click', () => mainkanKartuPemain(b.dataset.arenaKartu)));
  el.querySelectorAll('[data-arena-warna]').forEach(b => b.addEventListener('click', () => pilihWarna(b.dataset.arenaWarna)));
  el.querySelectorAll('[data-arena-chip]').forEach(b => b.addEventListener('click', () => kirimChat(b.dataset.arenaChip)));
  el.querySelectorAll('[data-arena]').forEach(b => b.addEventListener('click', () => aksiTombol(b.dataset.arena)));
  const form = el.querySelector('#arena-chat-form');
  if (form) form.addEventListener('submit', ev => {
    ev.preventDefault();
    const inp = el.querySelector('#arena-chat-input');
    const teks = inp?.value || '';
    if (!teks.trim()) return;
    kirimChat(teks);
  });
}

async function aksiTombol(aksi) {
  if (aksi === 'tutup') { tutupArena(); return; }
  if (aksi === 'ke-menu') { keMenu(); return; }
  if (aksi === 'mulai-dari-pilihan') { mulaiDariPilihan(); return; }
  if (aksi === 'lewati-bagi') { tokenLoop += 1; selesaiBagi(tokenLoop); return; }
  if (aksi === 'toggle-chat') { chatTerbuka = !chatTerbuka; render(); return; }
  if (aksi === 'main-lagi') { mulaiDariPilihan(); return; }
  if (!state || fase !== 'main') return;
  let hasil = null;
  if (aksi === 'uno') hasil = aksiPemain(state, { jenis: 'deklarasi' });
  else if (aksi === 'ambil') hasil = aksiPemain(state, { jenis: 'ambil' });
  else if (aksi === 'lewat') hasil = aksiPemain(state, { jenis: 'lewat' });
  else if (aksi === 'tantang') hasil = aksiPemain(state, { jenis: 'tantang' });
  else if (aksi === 'terima') hasil = aksiPemain(state, { jenis: 'terima' });
  if (hasil?.alasan) { logTerakhir = tr('Tidak bisa: {a}', { a: hasil.alasan }); }
  prosesHasil(hasil);
  render();
  await jalankanBot();
}

function mainkanKartuPemain(uid) {
  if (!state) return;
  const pemainIdx = state.kursi.findIndex(k => !k.isBot);
  const c = state.kursi[pemainIdx].tangan.find(x => x.uid === uid);
  if (!c) return;
  kartuTerpilihTerakhir = uid;
  if (c.jenis === 'wild' || c.jenis === 'wild4') { kartuDitunda = c; render(); return; }
  selesaiKartuPemain();
}

function pilihWarna(warna) {
  if (!kartuDitunda) return;
  selesaiKartuPemain(warna);
}

async function selesaiKartuPemain(warnaDipilih = null) {
  const uid = kartuDitunda?.uid || kartuTerpilihTerakhir;
  kartuDitunda = null;
  const hasil = aksiPemain(state, { jenis: 'main', uid, warnaDipilih });
  if (hasil?.alasan) logTerakhir = tr('Kartu itu tidak cocok. Pilih yang cocok warna/angka/simbol.');
  prosesHasil(hasil);
  render();
  await jalankanBot();
}

let kartuTerpilihTerakhir = null;

async function jalankanBot() {
  if (!state || state.status === 'selesai') { if (state?.status === 'selesai') finalkanCatatan(state); return; }
  const token = ++tokenLoop;
  // Beri jeda agar pemain melihat kartu sendiri dulu.
  await tunda(jedaBot());
  let guard = 0;
  while (state && token === tokenLoop && guard < 60) {
    guard += 1;
    const langkah = langkahBot(state);
    if (!langkah) break;
    prosesHasil(langkah);
    if (state.status === 'selesai') finalkanCatatan(state);
    render();
    if (state.status === 'selesai') break;
    await tunda(jedaBot());
  }
}

function kirimChat(teks) {
  if (!state || !String(teks || '').trim()) return;
  const pemainIdx = state.kursi.findIndex(k => !k.isBot);
  dorongChat(pemainIdx, String(teks).trim().slice(0, 140), null);
  const { balasan } = chatPemain(state, String(teks), state.rng);
  for (const b of balasan || []) {
    dorongChat(b.seatIdx, b.respon, b.emoji);
    if (b.emoji) nyalakanReaksi(b.seatIdx, b.emoji);
  }
  render();
}

function keMenu() {
  tokenLoop += 1;
  fase = 'menu';
  state = null;
  kartuDitunda = null;
  render();
}

/* Buat pertandingan dari pilihan layar, lalu masuk animasi pembagian. */
function mulaiDariPilihan() {
  tokenLoop += 1;
  kartuDitunda = null;
  kartuTerpilihTerakhir = null;
  reaksiSeat = {};
  pesanChat = [];
  logTerakhir = '';
  state = buatPertandinganArena(modeDipilih, {
    targetSkor: 300,
    karakterPemainId,
    lawanIds: [...lawanTerpilih],
  });
  fase = 'bagi';
  bagiLangkah = 0;
  render();
  jalankanBagi(tokenLoop);
}

async function jalankanBagi(token) {
  if (gerakKurang()) { selesaiBagi(token); return; }
  for (let langkah = 1; langkah <= 7; langkah++) {
    if (token !== tokenLoop || fase !== 'bagi') return;
    bagiLangkah = langkah;
    render();
    await tunda(170);
  }
  selesaiBagi(token);
}

function selesaiBagi(token) {
  if (token !== tokenLoop || fase !== 'bagi' || !state) return;
  fase = 'main';
  const lawanPertama = state.kursi.findIndex(k => k.isBot);
  if (lawanPertama >= 0) {
    dorongChat(lawanPertama, tr('Selamat datang di mejaku. Kartu sudah kubagikan — giliranmu mulai.'), 'senang');
    nyalakanReaksi(lawanPertama, 'senang');
  }
  render();
  jalankanBot();
}

export function bukaArena() {
  tokenLoop += 1;
  fase = 'menu';
  state = null;
  if (el) { el.hidden = false; render(); return; }
  el = document.createElement('div');
  el.className = 'as-overlay arena-overlay';
  el.id = 'arena-overlay';
  el.setAttribute('role', 'presentation');
  document.body.appendChild(el);
  el.addEventListener('click', ev => { if (ev.target === el) tutupArena(); });
  render();
}

export function tutupArena() {
  tokenLoop += 1;
  if (el) { el.hidden = true; el.innerHTML = ''; }
  state = null;
}

export function arenaTerbuka() { return !!el && !el.hidden; }
export function _stateArenaUntukUji() { return state; }
export function _faseArenaUntukUji() { return fase; }
