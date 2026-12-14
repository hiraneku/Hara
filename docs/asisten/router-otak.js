/* Hybrid Router & JSON Tool Calling (Fase 4.4):
   Menghubungkan seluruh otak Asisten Karakter Hara secara mulus:
   - Perintah aksi cepat jelas → Otak Instan 0 MB (< 10 ms) + suara karakter.
   - Percakapan bebas, penalaran, ringkasan, & perintah berantai → LLM Lokal (Qwen3.5 2B /
     Gemma 3 1B via Android llama.cpp) atau Slot Ollama/OpenAI-Compatible + seluruh konteks
     Fase 2 (Persona & Anchor) & Fase 3 (Memori 3-Lapis, Lorebook, Exemplar, Playbooks, RAG)
     + JSON Tool Calling ke seluruh Tool Registry Hara dengan guard destruktif 1-ketuk. */

import { t as tr } from '../core/i18n.js?v=20261214063822';
import { ambilPrefAsisten } from './simpan.js?v=20261214063822';
import { karakterAktif } from './karakter.js?v=20261214063822';
import { kumpulkanLivingContext } from './rag-lokal.js?v=20261214063822';
import { rakitKonteksOptimal } from './konteks.js?v=20261214063822';
import { daftarSkemaTools, jalankanTool } from './tools.js?v=20261214063822';
import {
  analisisIntent, prosesPesanInstan, hiasBalasanKarakter,
} from './otak-instan.js?v=20261214063822';
import {
  ambilSetelanLlm, statusMesinLlm, jalankanInferensiLlm, hentikanInferensiLlm, pisahThinking,
} from './mesin-llm.js?v=20261214063822';

/* Susun panduan singkat JSON Tool Calling agar Qwen3.5 2B dapat memanggil alat Hara secara hemat token. */
export function susunInstruksiToolCalling() {
  const skema = daftarSkemaTools();
  const ringkas = skema.map(s => {
    const p = s.params && Object.keys(s.params).length
      ? ` args=${JSON.stringify(s.params)}`
      : '';
    return `- ${s.id}: ${s.deskripsi}${p}`;
  }).join('\n');

  return [
    'Alat Hara yang tersedia (gunakan HANYA bila pengguna meminta aksi pada aplikasi Hara):',
    ringkas,
    'Jika perlu menjalankan alat, sertakan blok tepat berformat:',
    '<tool_call>{"tool":"id_alat","args":{...}}</tool_call>',
    'Boleh memanggil lebih dari satu <tool_call> untuk perintah berantai. Jika hanya mengobrol, jawab langsung tanpa <tool_call>.',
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
} = {}) {
  const pref = prefOpsi || ambilPrefAsisten();
  const karakter = karOpsi || karakterAktif();
  const st = ambilSetelanLlm();
  const keputusan = putuskanRuteOtak(masukan, { sekarang, setelan: st });

  if (keputusan.rute === 'instan') {
    return prosesPesanInstan(masukan, { sekarang, pref, karakter });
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
    batasToken: st.nCtx,
    cadanganJawaban: st.maxTokens,
    sertakanRag: true,
  });

  /* Tambahkan skema Tool Calling ringkas pada pesan sistem pertama */
  const pesanLlm = konteks.pesan.map((m, idx) => (
    idx === 0 && m.role === 'system'
      ? { role: 'system', content: `${m.content}\n\n${susunInstruksiToolCalling()}` }
      : { ...m }
  ));

  let akumulasi = '';
  const hasilLlm = await jalankanInferensiLlm({
    pesan: pesanLlm,
    setelan: st,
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
      aksi: [],
      dibatalkan: true,
    };
  }

  /* Fallback mulus ke Otak Instan 0 MB jika mesin LLM gagal / timeout agar chat tetap berfungsi */
  if (!hasilLlm.ok || !hasilLlm.teks?.trim()) {
    const fb = await prosesPesanInstan(masukan, { sekarang, pref, karakter });
    return {
      ...fb,
      catatanFallback: hasilLlm.pesan || '',
    };
  }

  /* Pisahkan blok <think>...</think> (Qwen3.5) dan ekstrak JSON Tool Calls */
  const { pemikiran, jawaban } = pisahThinking(hasilLlm.teks);
  const { calls, teksBersih } = uraiToolCallsLlm(jawaban);

  const aksiGabung = [];
  const hasilToolTeks = [];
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
    sumber: calls.length ? 'aksi' : 'llm',
    toolDipakai: toolTerakhir,
    aksi: aksiGabung.slice(0, 6),
    konfirmasi: konfirmasiDestruktif,
    segarLayar,
    tokensPerSec: hasilLlm.tokensPerSec || 0,
    mesin: hasilLlm.mesin || '',
  };
}
