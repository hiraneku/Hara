/* Hybrid Router & JSON Tool Calling (Fase 4.4):
   Menghubungkan seluruh otak Asisten Karakter Hara secara mulus:
   - Perintah aksi cepat jelas → Otak Instan 0 MB (< 10 ms) + suara karakter.
   - Percakapan bebas, penalaran, ringkasan, & perintah berantai → LLM Lokal (Qwen3.5 2B /
     Gemma 3 1B via Android llama.cpp) atau Slot Ollama/OpenAI-Compatible + seluruh konteks
     Fase 2 (Persona & Anchor) & Fase 3 (Memori 3-Lapis, Lorebook, Exemplar, Playbooks, RAG)
     + JSON Tool Calling ke seluruh Tool Registry Hara dengan guard destruktif 1-ketuk. */

import { t as tr } from '../core/i18n.js?v=20261214220854';
import { ambilPrefAsisten } from './simpan.js?v=20261214220854';
import { karakterAktif } from './karakter.js?v=20261214220854';
import { kumpulkanLivingContext } from './rag-lokal.js?v=20261214220854';
import { rakitKonteksOptimal } from './konteks.js?v=20261214220854';
import { daftarSkemaTools, jalankanTool } from './tools.js?v=20261214220854';
import {
  analisisIntent, prosesPesanInstan, hiasBalasanKarakter,
} from './otak-instan.js?v=20261214220854';
import {
  ambilSetelanLlm, statusMesinLlm, jalankanInferensiLlm, hentikanInferensiLlm, pisahThinking,
} from './mesin-llm.js?v=20261214220854';
import {
  ambilSetelanWeb, deteksiKueriWeb, cariWebPublik, formatKonteksWebUntukLlm,
} from './cari-web.js?v=20261214220854';

/* Deteksi apakah pesan berpotensi meminta aksi pada alat aplikasi Hara (Catatan, Kalender,
   Tugas, Musik, Tema, Navigasi, Memori, Kalkulator, atau Cari Web).
   Jika hanya sapaan / obrolan biasa ("Halo", "Apa kabar?"), tidak perlu menyisipkan ~900 token
   skema 22 tool sehingga prefill Qwen3.5 2B di Android jauh lebih cepat (~3× lebih ringan). */
export function perluSkemaToolLlm(masukan = '', { catatanKonteks = null } = {}) {
  const s = String(masukan || '').trim();
  if (!s) return false;
  if (catatanKonteks) return true;
  if (/\b(?:lalu|kemudian|setelah\s+itu|habis\s+itu|and\s+then)\b|それから|そして/i.test(s)) return true;
  return /\b(?:catatan|catat|tulis(?:kan)?|ringkas(?:kan)?|cari\s+(?:catatan|file|web|berita|info)|hapus|arsip|agenda|jadwal|kalender|acara|meeting|rapat|ingatkan|pengingat|tugas|todo|to-do|checklist|centang|selesai(?:kan)?|musik|lagu|putar|play|pause|jeda|skip|eq|equalizer|bass|sleep\s*timer|timer\s*tidur|tema|gelap|terang|dark|light|buka\s+(?:layar|halaman|beranda|catatan|musik|kalender|studio|renamer|pengaturan)|pindah\s+ke|hitung|kalkulator|ingat\s+bahwa|memori|rangkuman\s+hari|ringkasan\s+harian|note|notes|calendar|schedule|task|music|theme|open\s+|navigate|delete|create|add\s+(?:note|task|event)|summarize)\b|メモ|ノート|予定|カレンダー|タスク|音楽|再生|テーマ|開いて|削除|作成|覚えて|計算/i.test(s);
}

/* Susun panduan singkat JSON Tool Calling agar Qwen3.5 2B dapat memanggil alat Hara secara hemat token. */
export function susunInstruksiToolCalling() {
  const skema = daftarSkemaTools();
  const ringkas = skema.map(s => {
    const keys = s.params ? Object.keys(s.params) : [];
    const p = keys.length ? `(${keys.join(',')})` : '()';
    return `- ${s.id}${p}: ${s.deskripsi}`;
  }).join('\n');

  return [
    'Alat Hara (pakai HANYA jika diminta aksi aplikasi):',
    ringkas,
    'Format: <tool_call>{"tool":"id","args":{...}}</tool_call>. Untuk chat biasa, jawab langsung tanpa <tool_call>.',
  ].join('\n');
}

/* Ekstrak seluruh panggilan tool JSON dari keluaran LLM secara aman (0% eval). */
export function uraiToolCallsLlm(teks = '') {
  const s = String(teks || '');
  const calls = [];
  let teksBersih = s;

  /* 1. Format resmi <tool_call>{...}</tool_call> */
  const reTag = /<tool_call>\s*(\{[\s\S]*?\})\s*<\/tool_call>/gi;
  let m;
  while ((m = reTag.exec(s)) !== null) {
    try {
      const obj = JSON.parse(m[1]);
      if (obj && typeof obj.tool === 'string' && obj.tool.trim()) {
        calls.push({
          tool: obj.tool.trim(),
          args: obj.args && typeof obj.args === 'object' ? obj.args : {},
        });
      }
    } catch { /* abaikan JSON cacat */ }
  }
  teksBersih = teksBersih.replace(reTag, '').trim();

  /* 2. Fallback: blok ```json {"tool": "...", "args": {...}} ``` jika tidak memakai tag */
  if (!calls.length) {
    const reFence = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi;
    while ((m = reFence.exec(s)) !== null) {
      try {
        const obj = JSON.parse(m[1]);
        if (obj && typeof obj.tool === 'string' && obj.tool.trim()) {
          calls.push({
            tool: obj.tool.trim(),
            args: obj.args && typeof obj.args === 'object' ? obj.args : {},
          });
          teksBersih = teksBersih.replace(m[0], '').trim();
        }
      } catch { /* abaikan */ }
    }
  }

  return { calls: calls.slice(0, 4), teksBersih };
}

/* Tentukan apakah pesan ditangani Otak Instan 0 MB (<10 ms) atau dikirim ke LLM lokal. */
export function putuskanRuteOtak(masukan, { sekarang = new Date(), setelan = null } = {}) {
  const st = setelan || ambilSetelanLlm();
  const status = statusMesinLlm();
  const intent = analisisIntent(masukan, sekarang);

  if (intent.jenis === 'kosong') return { rute: 'instan', intent, alasan: 'kosong' };
  if (!status.siapLlm || st.modeRouter === 'instan') {
    return { rute: 'instan', intent, alasan: 'llm_nonaktif' };
  }

  /* Perintah berantai (mengandung "lalu", "kemudian", "setelah itu", "and then") lebih mantap lewat LLM Tool Calling */
  const berantai = /\b(?:lalu|kemudian|setelah\s+itu|habis\s+itu|and\s+then)\b|それから|そして/i.test(masukan);
  if (berantai) {
    return { rute: 'llm', intent, alasan: 'perintah_berantai' };
  }

  if (st.modeRouter === 'llm') {
    /* Bahkan di mode Utamakan LLM, perintah eksplisit ganti karakter & ingat fakta instan tetap diproses akurat */
    if (intent.jenis === 'ganti_karakter' || intent.jenis === 'ingat_fakta') {
      return { rute: 'instan', intent, alasan: 'perintah_sistem_langsung' };
    }
    return { rute: 'llm', intent, alasan: 'mode_utamakan_llm' };
  }

  /* Mode Hybrid Otomatis (default):
     - Aksi Hara jelas, ganti karakter, ingat fakta, info waktu/musik → Otak Instan (<10 ms)
     - Obrolan bebas, pertanyaan RAG kompleks, ringkasan, sapaan kaya → LLM lokal! */
  const jenisInstanCepat = new Set([
    'tool', 'ganti_karakter', 'ingat_fakta', 'lihat_memori', 'info_musik', 'info_waktu',
  ]);
  if (jenisInstanCepat.has(intent.jenis)) {
    return { rute: 'instan', intent, alasan: 'aksi_cepat_jelas' };
  }

  return { rute: 'llm', intent, alasan: 'chat_atau_penalaran' };
}

export function hentikanGenerasiAktif() {
  return hentikanInferensiLlm();
}

/* Titik masuk utama untuk layar Chat AI (menggantikan pemanggilan langsung prosesPesanInstan). */
export async function prosesPesanHybrid(masukan, {
  riwayatPesan = [],
  sekarang = new Date(),
  pref: prefOpsi = null,
  karakter: karOpsi = null,
  onStream = null,
  onStatus = null,
  paksaWeb = false,
  catatanKonteks = null,
  mode = 'normal',          /* 'normal' | 'regenerate' | 'continue' */
  teksSebelum = '',
  variasiKe = 0,
  authorsNoteSesi = null,
  moodSesi = '',
} = {}) {
  const pref = prefOpsi || ambilPrefAsisten();
  const karakter = karOpsi || karakterAktif();
  const st = ambilSetelanLlm();
  const stWeb = ambilSetelanWeb();

  const statusAktif = statusMesinLlm();
  const modePromptAktif = statusAktif.jenis === 'endpoint' ? 'penuh' : 'padat';
  const batasKonteksEfektif = statusAktif.jenis === 'endpoint' ? Math.max(st.nCtx, 8192) : st.nCtx;

  /* Mode Continue (Lanjutkan jawaban terakhir tanpa mengulang dari awal) */
  if (mode === 'continue') {
    const ekor = String(teksSebelum || '').trim();
    if (!statusAktif.siapLlm) {
      const lanjutan = ekor
        ? tr('Kalau mau kita dalami lagi dari poin terakhir, sebutkan bagian mana yang ingin diuraikan lebih rinci atau aktifkan mesin LLM offline untuk kelanjutan panjang.')
        : tr('Silakan tuliskan arah topik yang ingin dilanjutkan.');
      return {
        teks: hiasBalasanKarakter(lanjutan, pref, { sapa: false, karakter }),
        sumber: 'instan',
        aksi: [],
      };
    }
    const lc = kumpulkanLivingContext(sekarang, {
      ...pref,
      panggilanUser: karakter.panggilanUser || pref.panggilanUser,
    });
    const konteks = rakitKonteksOptimal({
      karakter,
      riwayatPesan,
      pesanTerbaru: masukan || 'Lanjutkan jawaban sebelumnya.',
      livingContext: lc,
      batasToken: batasKonteksEfektif,
      cadanganJawaban: st.maxTokens,
      sertakanRag: false,
      authorsNoteSesi,
      moodSesi,
      modePrompt: modePromptAktif,
    });
    const pesanLanjut = [
      ...konteks.pesan,
      ...(ekor ? [{ role: 'assistant', content: ekor }] : []),
      {
        role: 'user',
        content: 'Lanjutkan langsung dari akhir jawabanmu sebelumnya tanpa mengulang kalimat yang sudah ditulis. Pertahankan gaya karakter.',
      },
    ];
    let akumulasiLanjut = '';
    const resLanjut = await jalankanInferensiLlm({
      pesan: pesanLanjut,
      setelan: st,
      onToken: chunk => {
        akumulasiLanjut += chunk;
        if (typeof onStream === 'function') {
          const { pemikiran, jawaban, sedangBerpikir } = pisahThinking(akumulasiLanjut);
          onStream({ teks: jawaban.trim(), pemikiran, sedangBerpikir });
        }
      },
    });
    const { pemikiran, jawaban } = pisahThinking(resLanjut.teks || akumulasiLanjut);
    return {
      teks: jawaban.trim() || tr('Tidak ada kelanjutan tambahan.'),
      pemikiran,
      sumber: 'llm',
      tokensPerSec: resLanjut.tokensPerSec || 0,
      cacheReusedTokens: resLanjut.cacheReusedTokens || 0,
      aksi: [],
    };
  }

  const detWeb = deteksiKueriWeb(masukan, { paksaWeb, modeWeb: stWeb.modeWeb });

  /* Jalur Mode Online Opsional (Web Search Publik) — selalu menghormati saklar privasi! */
  let sumberWebKonteks = [];
  let teksKonteksWeb = '';
  if (detWeb.perluWeb) {
    if (stWeb.modeWeb === 'offline') {
      return {
        teks: tr('Mode Online sedang dimatikan (**Offline Murni**). Tidak ada data yang dikirim ke internet. Kamu bisa menyalakan **Online Search (Saat Diminta)** kapan saja jika mengizinkan pencarian web publik.'),
        sumber: 'instan',
        aksi: [{ jenis: 'aktifkan-web', target: 'minta', label: tr('Aktifkan Cari Web') }],
      };
    }
    const resWeb = await cariWebPublik(detWeb.kueri);
    if (resWeb.ok && resWeb.sumber.length) {
      sumberWebKonteks = resWeb.sumber;
      teksKonteksWeb = formatKonteksWebUntukLlm(detWeb.kueri, resWeb.sumber);
    } else if (!statusMesinLlm().siapLlm) {
      return {
        teks: resWeb.ok
          ? tr('Tidak ditemukan hasil web publik untuk "{kueri}".', { kueri: detWeb.kueri })
          : (resWeb.pesan || tr('Pencarian web belum berhasil.')),
        sumber: 'web',
        sumberWeb: [],
        aksi: [],
      };
    }
  }

  /* Jika hasil web ditemukan tetapi LLM offline tidak sedang aktif -> sajikan ringkasan + sumber klik */
  if (sumberWebKonteks.length && !statusMesinLlm().siapLlm) {
    const baris = [tr('Hasil pencarian web publik untuk **"{kueri}"**:', { kueri: detWeb.kueri })];
    sumberWebKonteks.forEach((s, i) => {
      baris.push(`${i + 1}. **${s.judul}** _(${s.domain})_${s.cuplikan ? ` — ${s.cuplikan}` : ''}`);
    });
    return {
      teks: hiasBalasanKarakter(baris.join('\n'), pref, { sapa: false, karakter }),
      sumber: 'web',
      sumberWeb: sumberWebKonteks,
      aksi: [],
    };
  }

  const keputusan = putuskanRuteOtak(masukan, { sekarang, setelan: st });

  if (keputusan.rute === 'instan' && !sumberWebKonteks.length && !catatanKonteks) {
    const resInstan = await prosesPesanInstan(masukan, { sekarang, pref, karakter });
    if (mode === 'regenerate' && resInstan?.teks && resInstan.sumber !== 'aksi') {
      const pembukaAlt = [
        tr('Versi lain yang lebih ringkas:'),
        tr('Coba kita lihat dari sudut berbeda:'),
        tr('Dengan penyampaian alternatif:'),
      ];
      const prefAlt = pembukaAlt[Math.abs(Number(variasiKe) || 0) % pembukaAlt.length];
      return { ...resInstan, teks: `${prefAlt}\n\n${resInstan.teks}` };
    }
    return resInstan;
  }

  /* Jika tidak ada LLM aktif tetapi datang dari tombol "Tanya Karakter" di Editor Catatan */
  if (!statusMesinLlm().siapLlm && catatanKonteks) {
    const cuplikan = String(catatanKonteks.isi || '').trim().slice(0, 650);
    const ringkas = cuplikan
      ? `${tr('Aku sedang melihat catatan **"{judul}"**.', { judul: catatanKonteks.judul })}\n\n${cuplikan}${catatanKonteks.isi.length > 650 ? '…' : ''}\n\n${tr('Mau kuringkas, kubuatkan daftar tugas, atau kubuatkan soal kuis dari catatan ini?')}`
      : tr('Catatan **"{judul}"** masih kosong. Tulis idemu di sini dan aku bantu menyusunnya.', { judul: catatanKonteks.judul });
    return {
      teks: hiasBalasanKarakter(ringkas, pref, { sapa: false, karakter }),
      sumber: 'rag',
      aksi: catatanKonteks.id ? [{ jenis: 'buka-catatan', target: catatanKonteks.id, label: catatanKonteks.judul }] : [],
    };
  }

  /* Rakit konteks penuh Fase 2 + Fase 3 dalam batas jendela konteks perangkat */
  const lc = kumpulkanLivingContext(sekarang, {
    ...pref,
    panggilanUser: karakter.panggilanUser || pref.panggilanUser,
  });
  const konteks = rakitKonteksOptimal({
    karakter,
    riwayatPesan,
    pesanTerbaru: masukan,
    livingContext: lc,
    batasToken: batasKonteksEfektif,
    cadanganJawaban: st.maxTokens,
    sertakanRag: true,
    authorsNoteSesi,
    moodSesi,
    modePrompt: modePromptAktif,
  });

  /* Tambahkan skema Tool Calling HANYA bila pesan mengindikasikan aksi pada aplikasi Hara */
  const tambahanSys = [];
  if (perluSkemaToolLlm(masukan, { catatanKonteks })) {
    tambahanSys.push(susunInstruksiToolCalling());
  }
  if (catatanKonteks && catatanKonteks.judul) {
    tambahanSys.push(`Catatan Hara yang sedang dibuka pengguna ("${catatanKonteks.judul}"):\n${String(catatanKonteks.isi || '').slice(0, 1400)}`);
  }
  if (teksKonteksWeb) {
    tambahanSys.push(teksKonteksWeb);
  }
  const pesanLlm = tambahanSys.length
    ? konteks.pesan.map((m, idx) => (
      idx === 0 && m.role === 'system'
        ? { role: 'system', content: `${m.content}\n\n${tambahanSys.join('\n\n')}` }
        : { ...m }
    ))
    : konteks.pesan;

  const stEfektif = mode === 'regenerate'
    ? { ...st, temperature: Math.min(1.15, Math.max(0.5, Number(st.temperature || 0.7) + 0.12)) }
    : st;
  let akumulasi = '';
  const hasilLlm = await jalankanInferensiLlm({
    pesan: pesanLlm,
    setelan: stEfektif,
    onStatus,
    onToken: chunk => {
      akumulasi += chunk;
      if (typeof onStream === 'function') {
        const { pemikiran, jawaban, sedangBerpikir } = pisahThinking(akumulasi);
        /* Sembunyikan tag <tool_call> mentah saat streaming agar tampilan tetap bersih */
        const tampil = jawaban.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '').trim();
        onStream({ teks: tampil, pemikiran, sedangBerpikir });
      }
    },
  });

  if (hasilLlm.dibatalkan) {
    const { pemikiran, jawaban } = pisahThinking(akumulasi);
    const teksAkhir = jawaban.replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '').trim()
      || tr('Generasi dihentikan.');
    return {
      teks: teksAkhir,
      pemikiran,
      sumber: 'llm',
      sumberWeb: sumberWebKonteks,
      aksi: [],
      dibatalkan: true,
    };
  }

  /* Fallback mulus ke Otak Instan 0 MB jika mesin LLM gagal / timeout agar chat tetap berfungsi */
  if (!hasilLlm.ok || !hasilLlm.teks?.trim()) {
    const fb = await prosesPesanInstan(masukan, { sekarang, pref, karakter });
    return {
      ...fb,
      sumberWeb: sumberWebKonteks,
      catatanFallback: hasilLlm.pesan || '',
    };
  }

  /* Pisahkan blok <think>...</think> (Qwen3.5) dan ekstrak JSON Tool Calls */
  const { pemikiran, jawaban } = pisahThinking(hasilLlm.teks);
  const { calls, teksBersih } = uraiToolCallsLlm(jawaban);

  const aksiGabung = [];
  const hasilToolTeks = [];
  const sumberWebGabung = [...sumberWebKonteks];
  let konfirmasiDestruktif = null;
  let segarLayar = false;
  let toolTerakhir = '';

  if (calls.length) {
    const skemaIds = new Set(daftarSkemaTools().map(s => s.id));
    for (const c of calls) {
      if (!skemaIds.has(c.tool)) continue;
      toolTerakhir = c.tool;
      const res = await jalankanTool(c.tool, c.args, {
        konfirmasiDestruktif: pref.konfirmasiDestruktif !== false,
        ctx: { livingContext: lc, pref, karakter, sekarang },
      });
      if (res.butuhKonfirmasi) {
        konfirmasiDestruktif = res.konfirmasi;
        hasilToolTeks.push(res.teks);
        break; /* Hentikan rantai saat menunggu persetujuan 1-ketuk aksi destruktif */
      }
      if (res.teks) hasilToolTeks.push(res.teks);
      if (Array.isArray(res.aksi)) aksiGabung.push(...res.aksi);
      if (Array.isArray(res.sumberWeb)) sumberWebGabung.push(...res.sumberWeb);
      if (res.segarLayar) segarLayar = true;
    }
  }

  const bagianTeks = [];
  if (teksBersih) bagianTeks.push(teksBersih);
  if (hasilToolTeks.length) bagianTeks.push(hasilToolTeks.join('\n'));

  const teksFinal = hiasBalasanKarakter(bagianTeks.join('\n\n').trim() || jawaban, pref, {
    sapa: false,
    karakter,
  });

  return {
    teks: teksFinal,
    pemikiran,
    sumber: sumberWebGabung.length ? 'web' : (calls.length ? 'aksi' : 'llm'),
    sumberWeb: sumberWebGabung.slice(0, 6),
    toolDipakai: toolTerakhir,
    aksi: aksiGabung.slice(0, 6),
    konfirmasi: konfirmasiDestruktif,
    segarLayar,
    tokensPerSec: hasilLlm.tokensPerSec || 0,
    cacheReusedTokens: hasilLlm.cacheReusedTokens || 0,
    mesin: hasilLlm.mesin || '',
  };
}
