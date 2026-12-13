/* Panel nyata di bawah editor — pengganti demo statis catatan sambutan.

   Empat bagian, semuanya dihitung dari data sungguhan (bukan contoh):
     1. Tautan keluar   — wikilink [[…]] yang ada di isi catatan ini
     2. Backlink        — catatan lain yang menaut ke judul catatan ini
     3. Unlinked mention— teks polos di catatan lain yang menyebut judul
                          ini tapi belum berupa tautan (bisa di-Tautkan)
     4. Local graph     — catatan ini + tetangga tautannya, tepi digambar
                          dari wikilink asli antar catatan

   Semua pembacaan isi memakai parse DOM (bukan regex) supaya mentah
   aman: teks di dalam <span class="wl">/…tg…> tidak pernah dianggap
   mention, dan pembungkusan mention memakai simpul teks asli. */

import { state, save } from '../core/store.js?v=20261213062623';
import { cur } from '../core/router.js?v=20261213062623';
import { touch, plainText } from './note-model.js?v=20261213062623';
import { terlihat } from './kunci.js?v=20261213062623';
import { t as tr } from '../core/i18n.js?v=20261213062623';
import { rujukanCatatan, catatanYatim } from './transklusi.js?v=20261213062623';
import { pisahTautan } from './wikilink.js?v=20261213062623';
import { rekomendasiCatatanTerkait } from './ai-semantik.js?v=20261213062623';
import { hitungRollupCatatan } from './relasi-rollup.js?v=20261213062623';

const esc = s => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* D19: backlink/mention/graph tidak boleh membaca isi catatan lain
   yang terkunci & belum dibuka di sesi ini. */
const lainnya = n => state.notes.filter(x => x.id !== n.id && !x.deletedAt && terlihat(x));
const teksJudul = n => String(n && n.title || '').trim();

/** C3.4: daftar alias dari properti catatan (`alias` / `aliases` / `nama lain`, dipisah koma/titik koma). */
export function aliasCatatan(n) {
  if (!n || !Array.isArray(n.props)) return [];
  const out = [];
  const lihat = new Set();
  const judulLow = teksJudul(n).toLowerCase();
  for (const p of n.props) {
    if (!p || !p.k || !p.v) continue;
    const k = String(p.k).trim().toLowerCase();
    if (k !== 'alias' && k !== 'aliases' && k !== 'nama lain') continue;
    for (const part of String(p.v).split(/[,;|]/)) {
      const s = part.trim();
      const low = s.toLowerCase();
      if (s.length >= 2 && low !== judulLow && !lihat.has(low)) {
        lihat.add(low);
        out.push(s);
      }
    }
  }
  return out;
}

/** Semua istilah pencocokan untuk catatan (judul + semua alias). */
export function istilahCatatan(n) {
  const j = teksJudul(n);
  const al = aliasCatatan(n);
  return j ? [j, ...al] : al;
}

/* Parse isi blok jadi DOM ringan. */
function wadah(b) {
  const w = document.createElement('div');
  w.innerHTML = (b && b.content) || '';
  return w;
}

/* Daftar wikilink dalam satu blok: [{judul, alias}], tanpa duplikat. */
function wlDariBlok(b) {
  if (!b || b.type === 'code' || b.type === 'divider') return [];
  const w = wadah(b);
  const hasil = [];
  const lihat = s => { if (!hasil.some(x => x.judul === s.judul)) hasil.push(s); };
  w.querySelectorAll('span.wl').forEach(sn => {
    if (sn.parentElement && sn.parentElement.closest('span.wl')) return;   /* bersarang */
    const prev = sn.previousSibling;
    if (prev && prev.nodeType === 3 && /!$/.test(prev.data)) return;       /* K10: rujukan blok */
    const m = /^\[\[(.+?)\]\]$/.exec((sn.textContent || '').trim());
    if (!m) return;
    const alias = (m[1].split('|')[1] || '').trim();
    const pTaut = pisahTautan(m[1]);
    if (pTaut.halaman) return;                 /* B3b: tautan halaman PDF bukan catatan */
    const j = pTaut.judul || '';   /* B3: #Bagian tidak ikut sebagai judul */
    if (j) lihat({ judul: j, alias });
  });
  return hasil;
}

const cariJudul = judul => {
  const j = (judul || '').toLowerCase();
  if (!j) return null;
  return state.notes.find(n => !n.deletedAt && String(n.title || '').trim().toLowerCase() === j) || null;
};

/* ── 1. Tautan keluar ── */
export function panelTautan(n) {
  const kumpul = [];
  const lihat = j => { if (!kumpul.some(x => x.judul === j.judul)) kumpul.push(j); };
  (n.blocks || []).forEach(b => wlDariBlok(b).forEach(lihat));
  const isi = kumpul.length === 0
    ? '<p class="dm-kosong">' + tr('Belum ada wikilink di catatan ini. Ketik [[ lalu pilih judul, atau tulis [[Judul]] sendiri.') + '</p>'
    : kumpul.map(d => {
        const ada = cariJudul(d.judul);
        return `<div class="bl" role="button" tabindex="0" ${ada
          ? `data-dm-buka="${ada.id}"`
          : `data-dm-buat="${esc(d.judul)}"`}>
          <div class="bl-t">${esc(d.alias || d.judul)}${ada ? '' : '<span class="cnt">' + tr('belum ada') + '</span>'}</div>
          <div class="bl-c">${ada ? tr('Buka catatan') : tr('Buat catatannya — satu ketukan')}</div>
        </div>`;
      }).join('');
  return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-link"/></svg >${tr('Tautan keluar')}<span class="n">${kumpul.length}</span></div>${isi}</section>`;
}

/* ── 2. Backlink ── */
export function panelBalik(n) {
  const judul = teksJudul(n);
  if (!judul) return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-link2"/></svg >${tr('Backlink')}<span class="n">0</span></div>
    <p class="dm-kosong">${tr('Beri judul pada catatan ini — backlink dicocokkan lewat judul.')}</p></section>`;

  const istilahSet = new Set(istilahCatatan(n).map(s => s.toLowerCase()));
  const baris = [];               /* satu baris per catatan sumber */
  const peta = new Map();
  lainnya(n).forEach(x => {
    let jumlah = 0, cuplikan = '';
    (x.blocks || []).forEach(b => {
      if (jumlah && cuplikan) return;
      wlDariBlok(b).forEach(w => {
        if (!istilahSet.has(w.judul.toLowerCase())) return;
        jumlah++;
        if (!cuplikan) cuplikan = potongTeks(teksBlok(b), 90);
      });
    });
    if (jumlah) { peta.set(x.id, x); baris.push({ id: x.id, jumlah, cuplikan }); }
  });
  const isi = baris.length === 0
    ? '<p class="dm-kosong">' + tr('Belum ada catatan lain yang menaut ke sini. Tulis [[…]] di catatan lain dengan judul ini, dan tautannya muncul di sini.') + '</p>'
    : baris.map(r => `<div class="bl" role="button" tabindex="0" data-dm-buka="${r.id}">
        <div class="bl-t">${esc(peta.get(r.id).title || tr('(tanpa judul)'))}<span class="cnt">${r.jumlah > 1 ? r.jumlah + ' ' + tr('tautan') : ''}</span></div>
        ${r.cuplikan ? `<div class="bl-c">${esc(r.cuplikan)}</div>` : ''}
      </div>`).join('');
  return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-link2"/></svg >${tr('Backlink')}<span class="n">${baris.length}</span></div>${isi}</section>`;
}

/* ── 3. Unlinked mention ──
   Mencari judul catatan ini sebagai teks polos di catatan lain —
   hanya di simpul teks di LUAR span .wl / .tg. */
const BUKAN_KATA = /[^\p{L}\p{N}_]/u;

export function cariSebutan(html, judul, banyak = 3) {
  const w = document.createElement('div');
  w.innerHTML = String(html || '');
  const target = judul.toLowerCase();
  const hasil = [];
  const jalan = document.createTreeWalker(w, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const p = node.parentElement;
      if (!p) return NodeFilter.FILTER_REJECT;
      if (p.closest('span.wl, span.tg, code, pre')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let node;
  while ((node = jalan.nextNode()) && hasil.length < banyak) {
    const data = node.data;
    const teks = data.toLowerCase();
    let dari = 0;
    while (hasil.length < banyak) {
      const idx = teks.indexOf(target, dari);
      if (idx < 0) break;
      const sblm = data[idx - 1] || '';
      const sblmNode = sblm.match(BUKAN_KATA) || idx === 0;
      const sdh = data[idx + target.length] || '';
      const sdhNode = sdh.match(BUKAN_KATA) || idx + target.length === data.length;
      if (sblmNode && sdhNode) {
        hasil.push({ node, dari: idx, sampai: idx + target.length });
        break;
      }
      dari = idx + target.length;
    }
  }
  return { wadah: w, hasil };
}

/* petunjuk satu sebutan pertama di blok tertentu */
export function sebutanPertama(blok, judul) {
  if (!blok || !judul) return null;
  const { wadah: w, hasil } = cariSebutan(blok.content, judul, 1);
  return hasil.length ? { wadah: w, ...hasil[0] } : null;
}

/* Bungkus sebutan pertama menjadi wikilink sungguhan, lalu simpan.
   Jika `istilahCocok` adalah alias berbeda dari `judul`, formatnya [[judul|alias]]
   supaya teks kalimat asli tetap terbaca natural. */
export function tautkanSebutan(noteSumberId, bid, judul, istilahCocok = '') {
  const cat = state.notes.find(x => x.id === noteSumberId);
  if (!cat || !judul) return false;
  const blok = (cat.blocks || []).find(b => b.id === bid);
  if (!blok) return false;
  const cari = istilahCocok || judul;
  const t = sebutanPertama(blok, cari);
  if (!t) return false;

  /* node asli terbelah: [sebelum] [sebutan] [sesudah] — ganti bagian
     tengah dengan <span class="wl">[[judul]]</span> atau [[judul|alias]] */
  const sisa = t.node.splitText(t.dari);
  const sesudah = sisa.splitText(cari.length);
  const span = document.createElement('span');
  span.className = 'wl';
  const asli = sisa.data || cari;
  span.textContent = asli.toLowerCase() === judul.toLowerCase() ? `[[${judul}]]` : `[[${judul}|${asli}]]`;
  sisa.parentNode.replaceChild(span, sisa);

  blok.content = t.wadah.innerHTML;
  touch(cat);
  save();
  return true;
}

/** C3.4: Tautkan SEMUA sebutan belum tertaut (judul + alias) ke catatan aktif secara aman. */
export function tautkanSemuaSebutan(n) {
  const judul = teksJudul(n);
  if (!judul) return 0;
  const istilahList = istilahCatatan(n);
  let jumlah = 0;
  for (const x of lainnya(n)) {
    let ubahNote = false;
    for (const b of (x.blocks || [])) {
      if (!b || b.type === 'code' || b.type === 'divider') continue;
      for (const ist of istilahList) {
        const t = sebutanPertama(b, ist);
        if (!t) continue;
        const sisa = t.node.splitText(t.dari);
        sisa.splitText(ist.length);
        const span = document.createElement('span');
        span.className = 'wl';
        const asli = sisa.data || ist;
        span.textContent = asli.toLowerCase() === judul.toLowerCase() ? `[[${judul}]]` : `[[${judul}|${asli}]]`;
        sisa.parentNode.replaceChild(span, sisa);
        b.content = t.wadah.innerHTML;
        ubahNote = true;
        jumlah++;
        break;
      }
    }
    if (ubahNote) touch(x);
  }
  if (jumlah > 0) save();
  return jumlah;
}

export function panelRujukan(n) {
  const judul = teksJudul(n);
  if (!judul) return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-bulb"/></svg >${tr('Unlinked mention')}<span class="n">0</span></div>
    <p class="dm-kosong">${tr('Beri judul pada catatan ini — penyebutan judul di catatan lain dideteksi lewat teks polos.')}</p></section>`;

  const istilahList = istilahCatatan(n);
  const baris = [];               /* {id, bid, istilah, cuplikan, bisaTaut} */
  lainnya(n).forEach(x => {
    (x.blocks || []).forEach(b => {
      if (!b || b.type === 'code' || b.type === 'divider') return;
      for (const ist of istilahList) {
        const { hasil } = cariSebutan(b.content, ist, 1);
        if (!hasil.length) continue;
        baris.push({
          id: x.id, bid: b.id, istilah: ist,
          cuplikan: teksCuplikan(hasil[0].node.data, hasil[0].dari, ist.length),
          bisaTaut: true,
        });
        break;
      }
    });
  });
  const isi = baris.length === 0
    ? '<p class="dm-kosong">' + tr('Tidak ada penyebutan tak terformat: judul ini tidak muncul sebagai teks polos di catatan lain.') + '</p>'
    : baris.slice(0, 30).map(r => `
      <div class="bl-row bl" role="button" tabindex="0" data-dm-buka="${r.id}" data-dm-bid="${r.bid}">
        <div class="bl-b">
          <div class="bl-t">${esc((state.notes.find(x => x.id === r.id) || {}).title || tr('(tanpa judul)'))}${r.istilah.toLowerCase() !== judul.toLowerCase() ? `<span class="cnt">${esc(r.istilah)}</span>` : ''}</div>
          <div class="bl-c">${r.cuplikan}</div>
        </div>
        <button type="button" class="btn btn-sec bl-taut" data-sebut-taut="${r.id}:${r.bid}" data-sebut-ist="${esc(r.istilah)}">${tr('Tautkan')}</button>
      </div>`).join('');
  const tombolSemua = baris.length >= 2
    ? `<button type="button" class="btn btn-sec bl-taut-all" data-sebut-taut-semua>${tr('Tautkan semua')}</button>`
    : '';
  return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-bulb"/></svg >${tr('Unlinked mention')}<span class="n">${baris.length}</span>${tombolSemua}</div>${isi}</section>`;
}

/* ── K10 · Rujukan blok (transklusi baca-saja) ── */
export function panelRujukanBlok(n) {
  const daftar = rujukanCatatan(n);
  const baris = daftar.map(r => {
    const h = r.hasil;
    if (h.status === 'ok') {
      const sumber = esc(teksJudul(h.n) || tr('(tanpa judul)'));
      return `
      <div class="bl-row bl" role="button" tabindex="0" data-dm-buka="${h.n.id}" data-dm-bid="${h.blok.id}">
        <div class="bl-b">
          <div class="bl-t">${sumber}</div>
          <div class="bl-c">${esc(h.teks) || '<i>' + tr('(blok kosong)') + '</i>'}</div>
        </div>
      </div>`;
    }
    const pesan = h.status === 'terkunci' ? tr('Catatan sumber terkunci — buka dulu untuk melihat isinya.')
      : h.status === 'blok-hilang' ? tr('Blok sumber sudah tidak ada. Rujukan ini rusak.')
      : tr('Catatan sumber tidak ditemukan. Rujukan ini rusak.');
    return `
      <div class="bl-row bl bl-rusak">
        <div class="bl-b">
          <div class="bl-t">![[${esc(r.judul)}#^${esc(r.ref)}]]</div>
          <div class="bl-c">${pesan}</div>
        </div>
      </div>`;
  }).join('');
  const isi = daftar.length === 0
    ? '<p class="dm-kosong">' + tr('Tidak ada rujukan. Tulis ![[Judul#^id]] sebagai satu baris untuk menampilkan blok catatan lain di sini.') + '</p>'
    : baris;
  return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-bulb"/></svg>${tr('Rujukan blok')}<span class="n">${daftar.length}</span></div>${isi}</section>`;
}

/* ── K11 · Catatan yatim ── */
export function panelYatim(n) {
  if (!catatanYatim(n)) return '';
  return `<section class="panel"><div class="panel-h">
    <svg class="ico"><use href="#i-bulb"/></svg>${tr('Catatan yatim')}<span class="n">1</span></div>
    <p class="dm-kosong">${tr('Catatan ini tidak menaut ke catatan lain dan tidak ditaut catatan lain. Tambahkan [[Judul]] untuk menghubungkannya.')}</p></section>`;
}

/* ── 4. Local graph ──
   Pusat = catatan ini. Langkah 1: tetangga langsung (ditaut ke sini atau menaut
   ke sini). Langkah 2 (opsional): tetangga dari tetangga. Maksimal MAKS_SIMPUL
   simpul; sisanya disebut di bawah grafik. Tepi = tautan asli antar simpul. */
const MAKS_SIMPUL = 50;
const MAKS_MATI = 3;
let langkahGraf = 1;

export function langkahGrafAktif() { return langkahGraf; }
export function setLangkahGraf(n) { langkahGraf = n === 2 ? 2 : 1; return langkahGraf; }

/* Peta tautan seluruh catatan yang terlihat: keluar[id] = [{judul}], masuk[judulKecil] = Set(id). */
function petaTautan(n) {
  const daftar = [n, ...lainnya(n)];
  const keluar = new Map();
  const masuk = new Map();
  const perJudul = new Map();
  for (const x of daftar) {
    const j = teksJudul(x).toLowerCase();
    if (j && !perJudul.has(j)) perJudul.set(j, x);
  }
  for (const x of daftar) {
    const list = [];
    (x.blocks || []).forEach(b => wlDariBlok(b).forEach(w => {
      if (!list.some(l => l.judul === w.judul)) list.push(w);
    }));
    keluar.set(x.id, list);
    list.forEach(w => {
      const j = w.judul.toLowerCase();
      if (!masuk.has(j)) masuk.set(j, new Set());
      masuk.get(j).add(x.id);
    });
  }
  return { keluar, masuk, perJudul, byId: new Map(daftar.map(x => [x.id, x])) };
}

/* Simpul & tepi graf lokal. Mengembalikan { simpul: [{x, lv}], mati: [judul], tepi: [[idA, idB]], dilewati }. */
function bangunGraf(n, langkah) {
  const peta = petaTautan(n);
  const kunciJudul = x => teksJudul(x).toLowerCase();
  const simpul = new Map([[n.id, { x: n, lv: 0 }]]);
  const dibuang = new Set();
  const tetangga = x => {
    /* tetangga keluar (yang ditaut x) dan masuk (yang menaut ke x) */
    const hasil = [];
    for (const w of peta.keluar.get(x.id) || []) {
      const t = peta.perJudul.get(w.judul.toLowerCase());
      if (t && t.id !== x.id) hasil.push(t);
    }
    for (const id of peta.masuk.get(kunciJudul(x)) || []) {
      const t = peta.byId.get(id);
      if (t && t.id !== x.id) hasil.push(t);
    }
    const unik = new Map();
    hasil.forEach(t => unik.set(t.id, t));
    return [...unik.values()].sort((p, q) => teksJudul(p).localeCompare(teksJudul(q)));
  };
  const tambah = (x, lv) => {
    if (simpul.has(x.id)) return;
    if (simpul.size >= MAKS_SIMPUL) { dibuang.add(x.id); return; }
    simpul.set(x.id, { x, lv });
  };

  const lv1 = tetangga(n);
  lv1.forEach(x => tambah(x, 1));
  if (langkah >= 2) {
    for (const x of lv1) tetangga(x).forEach(y => tambah(y, 2));
  }

  /* tautan mati dari catatan pusat (catatan belum dibuat) */
  const mati = [];
  for (const w of peta.keluar.get(n.id) || []) {
    if (!peta.perJudul.has(w.judul.toLowerCase()) && !mati.includes(w.judul)) mati.push(w.judul);
  }

  /* tepi: pasangan simpul yang saling menaut (satu arah pun cukup) */
  const tepi = [];
  const ada = new Set();
  for (const [id, { x }] of simpul) {
    for (const w of peta.keluar.get(id) || []) {
      const t = peta.perJudul.get(w.judul.toLowerCase());
      if (!t || t.id === id || !simpul.has(t.id)) continue;
      const k = id < t.id ? id + '\u0001' + t.id : t.id + '\u0001' + id;
      if (!ada.has(k)) { ada.add(k); tepi.push([id, t.id]); }
    }
  }
  return { simpul: [...simpul.values()], mati: mati.slice(0, MAKS_MATI), tepi, dilewati: dibuang.size };
}

/* ── 4. Local graph ── */
export function panelGraf(n) {
  const g = bangunGraf(n, langkahGraf);
  const lv1 = g.simpul.filter(s => s.lv === 1);
  const lv2 = g.simpul.filter(s => s.lv === 2);
  const total = g.simpul.length + g.mati.length;

  const tombol = [1, 2].map(k => `<button type="button" class="btn btn-sec${langkahGraf === k ? ' on' : ''}" style="padding:3px 9px;font-size:12px" data-graf-langkah="${k}" aria-pressed="${langkahGraf === k}">${k === 1 ? tr('1 langkah') : tr('2 langkah')}</button>`).join('');
  const header = `<div class="panel-h">
    <svg class="ico"><use href="#i-graph"/></svg>${tr('Local graph')}<span class="n">${total}</span>
    <span style="margin-left:auto;display:flex;gap:6px">${tombol}
    <button type="button" class="btn btn-sec" style="padding:3px 9px;font-size:12px" data-buka-graf>${tr('Layar penuh')}</button></span></div>`;

  if (total === 1) {
    return `<section class="panel">${header}
      <p class="dm-kosong">${tr('Belum ada tetangga. Tulis [[Judul Catatan Lain]] — begitu tautannya ada, catatan itu muncul di sini bersama backlinknya.')}</p></section>`;
  }

  /* posisi deterministik: lingkaran. Langkah 2 memakai cincin luar. */
  const dua = lv2.length > 0;
  const R1 = dua ? { x: 28, y: 22 } : { x: 33, y: 26 };
  const R2 = { x: 45, y: 41 };
  const posCincin = (i, jum, r) => {
    const sudut = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, jum);
    return { x: +(50 + r.x * Math.cos(sudut)).toFixed(1), y: +(50 + r.y * Math.sin(sudut)).toFixed(1) };
  };
  const titik = [{ id: n.id, me: true, x: 50, y: 50 }];
  const nama = x => String(teksJudul(x) || tr('(tanpa judul)')).slice(0, 20);
  const cincin1 = [...lv1.map(s => ({ id: s.x.id, judul: nama(s.x) })),
    ...g.mati.map(j => ({ id: 'mati:' + j, judul: String(j).slice(0, 20), mati: true, judulAsli: j }))];
  cincin1.forEach((z, i) => titik.push({ ...z, ...posCincin(i, cincin1.length, R1) }));
  lv2.forEach((s, i) => titik.push({ id: s.x.id, judul: nama(s.x), lv: 2, ...posCincin(i, lv2.length, R2) }));

  const posisi = new Map(titik.map(t => [t.id, t]));
  const garis = g.tepi.map(([a, b]) => {
    const pa = posisi.get(a), pb = posisi.get(b);
    if (!pa || !pb) return '';
    return `<line x1="${pa.x}%" y1="${pa.y}%" x2="${pb.x}%" y2="${pb.y}%"/>`;
  }).join('');

  const titikHtml = titik.map(t => {
    const ket = t.mati
      ? ` data-dm-buat="${esc(t.judulAsli)}"`
      : t.me ? '' : ` data-dm-buka="${t.id}"`;
    const cls = (t.me ? 'me' : t.mati ? 'dead' : (t.lv === 2 ? 'lv2' : ''));
    const label = t.me ? (teksJudul(n) || tr('(tanpa judul)')) : t.judul;
    return `<div class="gnode ${cls}" style="left:${t.x}%;top:${t.y}%" role="button" tabindex="0"${ket} aria-label="${esc(t.mati ? tr('Buat') + ' ' + t.judulAsli : t.me ? tr('Catatan ini') : tr('Buka') + ' ' + t.judul)}">
      <span class="gdot"></span><span>${esc(label)}</span></div>`;
  }).join('');

  const catatanBatas = g.dilewati > 0
    ? `<p class="dm-kosong" style="padding:6px 2px 0">${tr('Menampilkan {n} simpul; {m} lainnya disembunyikan.', { n: g.simpul.length, m: g.dilewati })}</p>`
    : '';
  return `<section class="panel">${header}
    <div class="graph">
      <svg style="position:absolute;inset:0;width:100%;height:100%" stroke="var(--border-strong)" stroke-width="1" aria-hidden="true">${garis}</svg>
      ${titikHtml}
    </div>${catatanBatas}</section>`;
}

/* ── B2. Catatan Terkait otomatis (AI Pencarian Makna — hormati privasi D19 via lainnya(n)) ── */
export function panelTerkaitAi(n) {
  const sudahTaut = new Set();
  (n.blocks || []).forEach(b => wlDariBlok(b).forEach(w => {
    const t = cariJudul(w.judul);
    if (t) sudahTaut.add(t.id);
  }));
  const aktif = {
    id: n.id,
    judul: teksJudul(n),
    tag: Array.isArray(n.tags) ? n.tags : [],
    teks: plainText(n),
  };
  const kandidat = lainnya(n).map(x => ({
    id: x.id,
    judul: teksJudul(x),
    tag: Array.isArray(x.tags) ? x.tags : [],
    teks: plainText(x),
    updatedAt: x.updatedAt || 0,
  }));
  const daftar = rekomendasiCatatanTerkait(aktif, kandidat, { kecualikanIds: sudahTaut, maks: 5, ambang: 0.22 });
  const isi = daftar.length === 0
    ? `<p class="dm-kosong">${tr('Belum ada catatan lain yang semakna.')}</p>`
    : daftar.map(item => {
      const topik = item.konsepLabel.length ? ` · ${esc(tr(item.konsepLabel[0]))}` : '';
      return `<div class="bl" data-dm-buka="${esc(item.id)}" role="button" tabindex="0">
        <div class="bl-t">${esc(item.judul || tr('(tanpa judul)'))}</div>
        <div class="bl-c">${tr('Kemiripan makna')} <b>${item.persen}%</b>${topik}</div>
      </div>`;
    }).join('');
  return `<section class="panel" data-panel-terkait-ai>
    <div class="ph"><svg class="ico"><use href="#i-sparkle"/></svg><span>${tr('Catatan terkait (AI)')}</span><span class="n">${daftar.length}</span></div>
    ${isi}
  </section>`;
}

/* C3.16 · Panel Progres & Rollup Relasi (muncul otomatis jika ada relasi/proyek/induk) */
export function panelRollup(n) {
  const r = hitungRollupCatatan(n, state.notes || []);
  if (!r.punyaRelasi) return '';
  const progHtml = r.tugas.total > 0
    ? `<div class="rl-prog">
        <div class="rl-prog-top"><span>${tr('Progres tugas')}</span><b>${r.tugas.selesai}/${r.tugas.total} (${r.tugas.persen}%)</b></div>
        <div class="rl-bar"><i style="width:${r.tugas.persen}%"></i></div>
      </div>`
    : '';
  const numHtml = r.numerik.length
    ? `<div class="rl-nums">${r.numerik.map(x => `<span class="rl-chip"><b>${esc(x.kunci)}</b>: ${esc(x.tampilan)}</span>`).join('')}</div>`
    : '';
  const listHtml = r.terkait.map(it => `<div class="bl" data-dm-buka="${esc(it.id)}" role="button" tabindex="0">
      <div class="bl-t">${esc(it.judul)}<span class="cnt">${it.arah === 'anak' ? tr('anak') : tr('terkait')}</span></div>
      ${it.total > 0 ? `<div class="bl-c">${tr('Tugas')}: ${it.selesai}/${it.total}</div>` : ''}
    </div>`).join('');
  return `<section class="panel" data-panel-rollup>
    <div class="panel-h"><svg class="ico"><use href="#i-link2"/></svg>${tr('Rollup relasi')}<span class="n">${r.terkait.length}</span></div>
    ${progHtml}${numHtml}${listHtml}
  </section>`;
}

/* ── pemuat: render ke #dm (dipanggil tiap render & tiap selesai simpan) ── */
export function muatPanels() {
  if (cur !== 'editor') return;
  const dm = document.querySelector('.dm');
  const n = state.notes.find(x => x.id === state.openId);
  if (!dm || !n) return;
  dm.innerHTML = [panelRollup(n), panelTautan(n), panelBalik(n), panelTerkaitAi(n), panelRujukan(n), panelRujukanBlok(n), panelYatim(n), panelGraf(n)].filter(Boolean).join('');
}

/* ── bantu kecil ── */
const teksBlok = b => (wadah(b).textContent || '').replace(/\s+/g, ' ').trim();
const potongTeks = (t, n) => (t.length > n ? t.slice(0, n).trimEnd() + '…' : t);

/* cuplikan sebutan: konteks ±45 karakter di sekitar kata yang cocok,
   kata yang cocok ditebalkan (gaya .bl-c b sudah ada) */
function teksCuplikan(data, dari, panjang) {
  const a = Math.max(0, dari - 45);
  const b = Math.min(data.length, dari + panjang + 45);
  const awal = a > 0 ? '…' : '';
  const akhir = b < data.length ? '…' : '';
  const sebelum = data.slice(a, dari).replace(/\s+/g, ' ');
  const cocok = data.slice(dari, dari + panjang).replace(/\s+/g, ' ');
  const sesudah = data.slice(dari + panjang, b).replace(/\s+/g, ' ');
  return `${awal}${esc(sebelum)}<b>${esc(cocok)}</b>${esc(sesudah)}${akhir}`;
}
