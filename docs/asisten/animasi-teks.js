/* Silk Reveal Engine — Mesin Animasi Teks Halus & Koreografi Pesan AI (60 fps):
   - Zero-dependency leaf module (tanpa impor, bebas siklus, ramah Android WebView).
   - Muncul per huruf dengan ink fade-in GPU-composited (`opacity` + `transform`),
     hanya membungkus ekor karakter terbaru agar DOM tetap sangat ringan.
   - Pacing adaptif natural (jeda mikro di koma, titik, elipsis `..`/`...`, baris baru;
     mengejar kecepatan secara halus saat buffer panjang atau berada di dalam blok kode).
   - Koreografi khusus `.as-expr-line`: baris ekspresi melayang masuk lebih dulu,
     jeda napas tipis, lalu dialog utama mengalir lembut per huruf di bawahnya.
   - 100% aman dari XSS (append via `createTextNode`, blok penuh via `renderMarkdown`). */

export const PRESET_ANIMASI_TEKS = Object.freeze({
  halus: Object.freeze({
    id: 'halus',
    baseMs: 24,
    jedaKomaMs: 56,
    jedaTitikDuaMs: 74,
    jedaAkhirKalimatMs: 128,
    jedaElipsisMs: 168,
    jedaBarisBaruMs: 108,
    jedaEkspresiMs: 250,
    maksKarakterKodePerFrame: 6,
    ambangKejar: 130,
  }),
  cepat: Object.freeze({
    id: 'cepat',
    baseMs: 10,
    jedaKomaMs: 24,
    jedaTitikDuaMs: 32,
    jedaAkhirKalimatMs: 56,
    jedaElipsisMs: 72,
    jedaBarisBaruMs: 44,
    jedaEkspresiMs: 120,
    maksKarakterKodePerFrame: 12,
    ambangKejar: 110,
  }),
  instan: Object.freeze({
    id: 'instan',
    baseMs: 0,
    jedaKomaMs: 0,
    jedaTitikDuaMs: 0,
    jedaAkhirKalimatMs: 0,
    jedaElipsisMs: 0,
    jedaBarisBaruMs: 0,
    jedaEkspresiMs: 0,
    maksKarakterKodePerFrame: 9999,
    ambangKejar: 0,
  }),
});

export function normalisasiModeAnimasi(mode) {
  return mode === 'cepat' || mode === 'instan' ? mode : 'halus';
}

export function apakahKurangiAnimasiGerak() {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

/* Pecah string per code point + combining mark agar emoji & huruf Jepang/aksen tidak terpotong. */
export function pecahGrafemSederhana(teks = '') {
  const s = String(teks ?? '');
  if (!s) return [];
  const hasil = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0) || 0;
    const isCombining = (cp >= 0x0300 && cp <= 0x036F) || cp === 0xFE0F || cp === 0x200D;
    if (isCombining && hasil.length) {
      hasil[hasil.length - 1] += ch;
    } else if (hasil.length && hasil[hasil.length - 1].endsWith('\u200D')) {
      hasil[hasil.length - 1] += ch;
    } else {
      hasil.push(ch);
    }
  }
  return hasil;
}

/* Deteksi apakah posisi teks saat ini berada di dalam blok kode berpagar ```...```. */
export function dalamBlokKode(teks = '') {
  const m = String(teks || '').match(/```/g);
  return Boolean(m && m.length % 2 === 1);
}

/* Hitung jeda adaptif (ms) untuk 1 karakter yang baru tampil — selaras ritme napas Maou (S1). */
export function hitungJedaKarakter(ch = '', prevCh = '', mode = 'halus', sisaBuffer = 0, sedangKode = false, prefixTeks = '') {
  const p = PRESET_ANIMASI_TEKS[normalisasiModeAnimasi(mode)];
  if (p.id === 'instan') return 0;

  let ms = p.baseMs;
  if (sedangKode) {
    ms = Math.max(4, Math.round(p.baseMs * 0.35));
  } else if (ch === '.' && /\.\.\.\.$/.test(prefixTeks)) {
    ms += Math.round(p.jedaElipsisMs * 1.35);
  } else if (ch === '…' || (ch === '.' && prevCh === '.')) {
    ms += /\b(?:ahmm|uhm|hmm|ahh)\.\.$/i.test(prefixTeks) ? Math.round(p.jedaElipsisMs * 0.85) : p.jedaElipsisMs;
  } else if (ch === '.' || ch === '!' || ch === '?' || ch === '。' || ch === '！' || ch === '？') {
    ms += p.jedaAkhirKalimatMs;
  } else if (ch === ',' || ch === '、') {
    ms += p.jedaKomaMs;
  } else if (ch === ';' || ch === ':' || ch === '—' || ch === '–') {
    ms += p.jedaTitikDuaMs;
  } else if (ch === '\n') {
    ms += p.jedaBarisBaruMs;
  } else if (ch === ' ') {
    ms = Math.round(ms * 0.72);
  }

  /* Percepat secara halus saat sisa teks menumpuk agar jawaban panjang tetap nyaman */
  if (sisaBuffer > p.ambangKejar) {
    const faktor = Math.max(0.28, p.ambangKejar / Math.max(p.ambangKejar, sisaBuffer));
    ms = Math.max(4, Math.round(ms * faktor));
  }
  return ms;
}

/* Deteksi baris ekspresi pembuka `*...*\n` atau format Discord `-# _*"..."*_\n` saat teks mengalir. */
export function pisahEkspresiAwalStream(teks = '', { selesaiStream = false } = {}) {
  const s = String(teks ?? '');
  if (!s) return { status: 'none', ekspresi: '', dialog: '', panjangAwal: 0 };
  const trimKiri = s.replace(/^\s+/, '');
  const offKiri = s.length - trimKiri.length;

  /* 1. Format Discord mentah `-# _*"..."*_` */
  if (trimKiri.startsWith('-#')) {
    const nl = trimKiri.indexOf('\n');
    if (nl < 0) {
      if (!selesaiStream && trimKiri.length < 160) {
        return { status: 'menunggu', ekspresi: '', dialog: '', panjangAwal: 0 };
      }
      return { status: 'none', ekspresi: '', dialog: s, panjangAwal: 0 };
    }
    const baris = trimKiri.slice(0, nl).trim();
    const m = baris.match(/^-#\s*_\*"?([^"\n]+?)"?\*_\s*$/);
    if (m) {
      const dialog = trimKiri.slice(nl + 1).replace(/^\s+/, '');
      return {
        status: 'lengkap',
        ekspresi: m[1].trim(),
        dialog,
        panjangAwal: offKiri + nl + 1,
      };
    }
    return { status: 'none', ekspresi: '', dialog: s, panjangAwal: 0 };
  }

  /* 2. Format bersih `*teks ekspresi*\nDialog` */
  if (trimKiri.startsWith('*') && !trimKiri.startsWith('**') && !trimKiri.startsWith('* ')) {
    const nl = trimKiri.indexOf('\n');
    if (nl < 0) {
      /* Tunggu penutup baris ekspresi sampai newline tiba (maks 140 karakter supaya teks biasa tak macet) */
      if (!selesaiStream && trimKiri.length < 140) {
        return { status: 'menunggu', ekspresi: '', dialog: '', panjangAwal: 0 };
      }
      return { status: 'none', ekspresi: '', dialog: s, panjangAwal: 0 };
    }
    const baris = trimKiri.slice(0, nl).trim();
    const m = baris.match(/^\*([^*\n]{4,140})\*$/);
    if (m) {
      const dialog = trimKiri.slice(nl + 1).replace(/^\s+/, '');
      return {
        status: 'lengkap',
        ekspresi: m[1].trim(),
        dialog,
        panjangAwal: offKiri + nl + 1,
      };
    }
    return { status: 'none', ekspresi: '', dialog: s, panjangAwal: 0 };
  }

  return { status: 'none', ekspresi: '', dialog: s, panjangAwal: 0 };
}

/* Cek apakah 1 karakter aman ditambahkan sebagai teks polos ke paragraf aktif tanpa memicu sintaks Markdown. */
export function adalahKarakterPolosAman(ch = '') {
  if (!ch || ch.includes('\n') || ch.includes('\r')) return false;
  return !/[*`~#>\[\]<\\"{}“”]/.test(ch);
}

/* Gabungkan span `.as-silk-ch` lama ke Text node agar jumlah node DOM tetap kecil di HP. */
function rapikanSpanEkor(paragraf, batasMaks = 18) {
  if (!paragraf || typeof paragraf.querySelectorAll !== 'function') return;
  const spans = paragraf.querySelectorAll(':scope > .as-silk-ch');
  if (spans.length <= batasMaks) return;
  const lepas = spans.length - batasMaks;
  for (let i = 0; i < lepas; i++) {
    const sp = spans[i];
    const txt = sp.textContent || '';
    const tn = paragraf.ownerDocument.createTextNode(txt);
    sp.replaceWith(tn);
  }
}

function pasangCaretDiAkhir(elemen) {
  if (!elemen) return;
  const doc = elemen.ownerDocument;
  if (!doc) return;
  let caret = elemen.querySelector('.as-silk-caret');
  if (caret) caret.remove();
  caret = doc.createElement('span');
  caret.className = 'as-silk-caret';
  caret.setAttribute('aria-hidden', 'true');
  const terakhir = elemen.lastElementChild;
  if (terakhir && (terakhir.classList?.contains('as-md-p') || terakhir.classList?.contains('as-md-h') || terakhir.classList?.contains('as-md-quote'))) {
    terakhir.appendChild(caret);
  } else if (terakhir && terakhir.classList?.contains('as-md-list') && terakhir.lastElementChild) {
    terakhir.lastElementChild.appendChild(caret);
  } else {
    elemen.appendChild(caret);
  }
}

function htmlPlaceholderMenunggu(labelFase = '') {
  const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return labelFase
    ? `<span class="as-stream-fase"><span class="as-typing-dots"><i></i><i></i><i></i></span> <span>${esc(labelFase)}</span></span>`
    : `<span class="as-typing-dots"><i></i><i></i><i></i></span>`;
}

/* Buat pengontrol animasi Silk Reveal untuk 1 elemen `.as-bubble-body`. */
export function buatPengontrolReveal({
  elemen,
  renderMarkdown,
  mode = 'halus',
  labelFaseAwal = '',
  onSelesai = null,
  onTickScroll = null,
} = {}) {
  const modeAktif = apakahKurangiAnimasiGerak() ? 'instan' : normalisasiModeAnimasi(mode);
  const preset = PRESET_ANIMASI_TEKS[modeAktif];
  const pakaiRaf = typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function';

  let target = '';
  let grafem = [];
  let indeks = 0;
  let selesaiStream = false;
  let dibatalkan = false;
  let rafId = 0;
  let waktuBerikut = 0;
  let fase = 'menunggu'; /* menunggu | ekspresi-jeda | dialog | selesai */
  let ekspresiSudahAnim = false;
  let dialogSudahMulai = false;
  let teksRendered = '';
  let modeHtmlPolosSiap = false;
  let labelFase = labelFaseAwal;

  function setStatusRow(state) {
    const row = elemen?.closest?.('.as-row');
    if (!row) return;
    if (state === 'revealing') {
      row.classList.add('as-msg-revealing');
      row.classList.remove('as-msg-settled');
    } else if (state === 'settled') {
      row.classList.remove('as-msg-revealing');
      row.classList.add('as-msg-settled');
    }
  }

  function hentikanRaf() {
    if (rafId && pakaiRaf) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function terapkanFinal() {
    if (!elemen) return;
    hentikanRaf();
    indeks = grafem.length;
    teksRendered = target;
    fase = 'selesai';
    modeHtmlPolosSiap = false;
    elemen.innerHTML = target ? renderMarkdown(target) : htmlPlaceholderMenunggu(labelFase);
    if (ekspresiSudahAnim) {
      const exprEl = elemen.querySelector('.as-expr-line');
      if (exprEl) exprEl.classList.add('as-expr-settled');
    }
    setStatusRow('settled');
    if (typeof onTickScroll === 'function') onTickScroll();
    if (typeof onSelesai === 'function') onSelesai(target);
  }

  function renderPenuhPrefix(teksPrefix, { animasiEkspresi = false } = {}) {
    if (!elemen) return;
    const html = renderMarkdown(teksPrefix);
    elemen.innerHTML = html;
    const exprEl = elemen.querySelector('.as-expr-line');
    if (exprEl) {
      if (animasiEkspresi && !ekspresiSudahAnim) {
        exprEl.classList.add('as-expr-enter');
        ekspresiSudahAnim = true;
      } else if (ekspresiSudahAnim) {
        exprEl.classList.add('as-expr-settled');
      }
    }
    pasangCaretDiAkhir(elemen);
    teksRendered = teksPrefix;
    modeHtmlPolosSiap = true;
  }

  function appendBatchKarakterSilk(chars) {
    if (!elemen || !Array.isArray(chars) || !chars.length) return false;
    if (!modeHtmlPolosSiap || chars.some(c => !adalahKarakterPolosAman(c))) return false;
    const doc = elemen.ownerDocument;
    if (!doc) return false;
    const pList = elemen.querySelectorAll(':scope > p.as-md-p');
    const pAkhir = pList.length ? pList[pList.length - 1] : null;
    /* Hanya append ke paragraf terakhir jika tidak ada elemen blok lain sesudahnya (mis. list/codeblock/quote) */
    if (!pAkhir || elemen.lastElementChild !== pAkhir) return false;
    /* Bila paragraf berakhir dengan elemen inline non-silk (mis. <strong>, <em>, <code>, .as-dialog), render ulang agar aman */
    const lastEl = pAkhir.lastElementChild;
    let caret = pAkhir.querySelector(':scope > .as-silk-caret');
    if (lastEl && lastEl !== caret && !lastEl.classList?.contains('as-silk-ch')) {
      const prevNode = caret ? caret.previousSibling : pAkhir.lastChild;
      if (prevNode && prevNode.nodeType === 1 && !prevNode.classList?.contains('as-silk-ch')) {
        return false;
      }
    }

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const sp = doc.createElement('span');
      sp.className = 'as-silk-ch';
      if (i > 0) sp.style.animationDelay = `${Math.min(48, i * 14)}ms`;
      sp.appendChild(doc.createTextNode(ch));
      if (caret) {
        pAkhir.insertBefore(sp, caret);
      } else {
        pAkhir.appendChild(sp);
        pasangCaretDiAkhir(elemen);
        caret = pAkhir.querySelector(':scope > .as-silk-caret');
      }
      teksRendered += ch;
    }
    rapikanSpanEkor(pAkhir, 18);
    return true;
  }

  function jadwalkanTick() {
    if (dibatalkan || rafId || !pakaiRaf) return;
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    rafId = 0;
    if (dibatalkan || !elemen) return;

    if (!target) {
      elemen.innerHTML = htmlPlaceholderMenunggu(labelFase);
      return;
    }

    /* 1. Tunggu baris ekspresi pembuka selesai jika sedang streaming */
    const infoExpr = pisahEkspresiAwalStream(target, { selesaiStream });
    if (infoExpr.status === 'menunggu') {
      if (!teksRendered) {
        elemen.innerHTML = htmlPlaceholderMenunggu(labelFase);
      }
      return;
    }

    /* 2. Koreografi baris ekspresi muncul duluan -> jeda napas tipis -> baru dialog mengalir */
    if (infoExpr.status === 'lengkap' && !ekspresiSudahAnim) {
      const exprAwal = `*${infoExpr.ekspresi}*\n\u200B`;
      elemen.innerHTML = renderMarkdown(exprAwal);
      const exprEl = elemen.querySelector('.as-expr-line');
      if (exprEl) exprEl.classList.add('as-expr-enter');
      /* Bersihkan zero-width space dummy dari paragraf awal */
      elemen.querySelectorAll('.as-md-p').forEach(p => {
        if (p.textContent === '\u200B') p.remove();
      });
      pasangCaretDiAkhir(elemen);
      ekspresiSudahAnim = true;
      indeks = pecahGrafemSederhana(target.slice(0, infoExpr.panjangAwal)).length;
      teksRendered = target.slice(0, infoExpr.panjangAwal);
      modeHtmlPolosSiap = false;
      fase = 'ekspresi-jeda';
      waktuBerikut = now + preset.jedaEkspresiMs;
      setStatusRow('revealing');
      if (typeof onTickScroll === 'function') onTickScroll();
      jadwalkanTick();
      return;
    }

    if (now < waktuBerikut) {
      jadwalkanTick();
      return;
    }

    if (indeks < grafem.length) {
      fase = 'dialog';
      setStatusRow('revealing');
      const sisa = grafem.length - indeks;
      const prefixSekarang = grafem.slice(0, indeks).join('');
      const diKode = dalamBlokKode(prefixSekarang);
      let langkah = 1;
      if (diKode) {
        langkah = Math.min(sisa, preset.maksKarakterKodePerFrame);
      } else if (sisa > preset.ambangKejar * 2) {
        langkah = Math.min(sisa, Math.ceil(sisa / 28));
      } else if (sisa > preset.ambangKejar) {
        langkah = Math.min(sisa, 2);
      }

      let perluRenderPenuh = false;
      let chAkhir = '';
      let chSebelumnya = indeks > 0 ? grafem[indeks - 1] : '';
      const charsBaru = [];

      for (let i = 0; i < langkah; i++) {
        const ch = grafem[indeks];
        chSebelumnya = indeks > 0 ? grafem[indeks - 1] : '';
        chAkhir = ch;
        charsBaru.push(ch);
        indeks++;
      }

      const teksBaru = grafem.slice(0, indeks).join('');
      const mulaiDialogBaru = infoExpr.status === 'lengkap' && !dialogSudahMulai;
      if (mulaiDialogBaru) dialogSudahMulai = true;

      if (diKode || mulaiDialogBaru || !appendBatchKarakterSilk(charsBaru)) {
        perluRenderPenuh = true;
      }
      if (perluRenderPenuh) {
        renderPenuhPrefix(teksBaru, { animasiEkspresi: false });
        /* Pastikan huruf pembuka setelah jeda ekspresi / render ulang tetap terasa hidup */
        if (mulaiDialogBaru && charsBaru.length && adalahKarakterPolosAman(charsBaru[0])) {
          const pList = elemen.querySelectorAll(':scope > p.as-md-p');
          const pAkhir = pList.length ? pList[pList.length - 1] : null;
          const tn = pAkhir?.firstChild;
          if (tn && tn.nodeType === 3 && tn.nodeValue?.length) {
            const doc = elemen.ownerDocument;
            const head = tn.nodeValue.slice(0, charsBaru[0].length);
            const rest = tn.nodeValue.slice(charsBaru[0].length);
            const sp = doc.createElement('span');
            sp.className = 'as-silk-ch';
            sp.appendChild(doc.createTextNode(head));
            if (rest) tn.nodeValue = rest;
            else tn.remove();
            pAkhir.insertBefore(sp, pAkhir.firstChild);
          }
        }
      }
      if (typeof onTickScroll === 'function') onTickScroll();

      const jeda = hitungJedaKarakter(chAkhir, chSebelumnya, modeAktif, grafem.length - indeks, diKode, teksBaru.slice(-14));
      waktuBerikut = now + jeda;
      if (indeks < grafem.length) {
        jadwalkanTick();
        return;
      }
    }

    /* 3. Semua grafem sudah tampil */
    if (selesaiStream) {
      terapkanFinal();
    } else {
      pasangCaretDiAkhir(elemen);
    }
  }

  return {
    dorongTarget(teksBaru = '', { selesai = false, faseBaru = undefined } = {}) {
      if (dibatalkan) return;
      if (faseBaru !== undefined) labelFase = faseBaru;
      const next = String(teksBaru ?? '');
      if (next !== target) {
        target = next;
        grafem = pecahGrafemSederhana(target);
        if (indeks > grafem.length) {
          indeks = 0;
          teksRendered = '';
          modeHtmlPolosSiap = false;
          ekspresiSudahAnim = false;
          dialogSudahMulai = false;
        }
      }
      if (selesai) selesaiStream = true;

      if (modeAktif === 'instan' || !pakaiRaf) {
        if (selesaiStream) terapkanFinal();
        else if (target) {
          renderPenuhPrefix(target, { animasiEkspresi: false });
          if (typeof onTickScroll === 'function') onTickScroll();
        } else if (elemen) {
          elemen.innerHTML = htmlPlaceholderMenunggu(labelFase);
        }
        return;
      }

      if (!target) {
        if (elemen) elemen.innerHTML = htmlPlaceholderMenunggu(labelFase);
        return;
      }
      setStatusRow('revealing');
      jadwalkanTick();
    },

    /* Lanjutkan reveal mulus dari teks yang sudah terlihat saat berpindah dari stream bubble ke bubble pesan final. */
    lanjutkanDari(elBaru, teksPenuh = '', sudahTampilPanjang = 0) {
      if (dibatalkan) return;
      elemen = elBaru;
      target = String(teksPenuh ?? '');
      grafem = pecahGrafemSederhana(target);
      selesaiStream = true;
      indeks = Math.max(0, Math.min(grafem.length, Number(sudahTampilPanjang) || 0));
      if (indeks >= grafem.length || modeAktif === 'instan' || !pakaiRaf) {
        terapkanFinal();
        return;
      }
      const prefix = grafem.slice(0, indeks).join('');
      const infoExpr = pisahEkspresiAwalStream(target, { selesaiStream: true });
      if (infoExpr.status === 'lengkap' && indeks >= pecahGrafemSederhana(target.slice(0, infoExpr.panjangAwal)).length) {
        ekspresiSudahAnim = true;
        dialogSudahMulai = true;
      }
      if (prefix) {
        renderPenuhPrefix(prefix, { animasiEkspresi: false });
      }
      setStatusRow('revealing');
      waktuBerikut = 0;
      jadwalkanTick();
    },

    selesaikanSekarang() {
      if (dibatalkan) return;
      selesaiStream = true;
      terapkanFinal();
    },

    batalkan() {
      dibatalkan = true;
      hentikanRaf();
    },

    status() {
      return {
        aktif: !dibatalkan && fase !== 'selesai',
        mode: modeAktif,
        panjangTampil: indeks,
        panjangTarget: grafem.length,
        selesaiStream,
        fase,
      };
    },
  };
}
