/* Mesin sorotan sintaksis kode ringan 100% offline & aman XSS (diekstrak dari blok-modern.js — Gelombang 6).
   Hanya aktif di Mode Baca agar kursor contenteditable di Mode Tulis 100% murni. */

import { esc } from '../../core/dom.js?v=20261212050212';

export const KW_MAP = {
  js: /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|async|await|try|catch|throw|new|class|extends|import|export|from|default|typeof|instanceof|true|false|null|undefined)\b/g,
  ts: /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|async|await|try|catch|throw|new|class|extends|implements|interface|type|enum|import|export|from|default|readonly|public|private|true|false|null|undefined)\b/g,
  py: /\b(def|class|return|if|elif|else|for|while|in|not|and|or|import|from|as|try|except|finally|with|yield|lambda|pass|break|continue|async|await|True|False|None)\b/g,
  sql: /\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|LIMIT|AS|AND|OR|NOT|NULL|DISTINCT|COUNT|SUM|AVG)\b/gi,
  bash: /\b(if|then|else|fi|for|do|done|while|case|esac|function|export|local|echo|return|exit|cd|git|npm|node)\b/g,
  css: /\b(display|flex|grid|position|color|background|border|padding|margin|font|width|height|transform|transition|opacity|z-index|important)\b/g,
  java: /\b(public|private|protected|class|interface|extends|implements|static|final|void|int|long|double|boolean|String|return|if|else|for|while|new|try|catch|import|package|true|false|null)\b/g,
  go: /\b(package|import|func|return|var|const|type|struct|interface|if|else|for|range|go|defer|chan|map|select|case|default|true|false|nil)\b/g,
  rust: /\b(fn|let|mut|const|struct|enum|impl|trait|pub|use|mod|match|if|else|for|while|loop|return|async|await|self|Self|true|false|Some|None|Ok|Err)\b/g,
  cpp: /\b(int|long|double|float|char|bool|void|auto|const|static|struct|class|public|private|return|if|else|for|while|include|namespace|using|std|true|false|nullptr)\b/g,
};

/** Sorot sintaksis ringan 100% offline & aman XSS untuk blok kode. */
export function sorotSintaksisKode(teks, lang = '') {
  const mentah = String(teks ?? '');
  if (!mentah) return '';
  const lg = String(lang || '').toLowerCase().trim();
  const normLg = lg === 'javascript' ? 'js'
    : lg === 'typescript' ? 'ts'
    : lg === 'python' ? 'py'
    : lg === 'sh' || lg === 'shell' ? 'bash'
    : lg;

  /* Simpan komentar & string di slot sementara ber-kunci huruf agar tidak bentrok dengan regex angka/keyword */
  const slot = [];
  const kodeSlot = n => {
    let x = n, out = '';
    do { out = String.fromCharCode(65 + (x % 26)) + out; x = Math.floor(x / 26) - 1; } while (x >= 0);
    return out;
  };
  const simpan = (cls, isi) => {
    const k = kodeSlot(slot.length);
    slot.push([k, `<span class="${cls}">${esc(isi)}</span>`]);
    return `\u0000_${k}_\u0001`;
  };

  let s = mentah;
  if (normLg === 'py' || normLg === 'bash') {
    s = s.replace(/(#[^\n]*)/g, m => simpan('ck-com', m));
  } else if (normLg === 'sql') {
    s = s.replace(/(--[^\n]*)/g, m => simpan('ck-com', m));
  } else if (normLg === 'html' || normLg === 'xml') {
    s = s.replace(/(<!--[\s\S]*?-->)/g, m => simpan('ck-com', m));
  } else {
    s = s.replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g, m => simpan('ck-com', m));
  }
  s = s.replace(/(`(?:\\[\s\S]|[^`])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g, m => simpan('ck-str', m));

  s = esc(s);

  if (normLg === 'html' || normLg === 'xml') {
    s = s.replace(/(&lt;\/?)([a-zA-Z][\w:-]*)/g, '$1<span class="ck-kw">$2</span>');
  } else {
    const kw = KW_MAP[normLg] || KW_MAP.js;
    if (normLg !== 'json') {
      s = s.replace(kw, '<span class="ck-kw">$&</span>');
    } else {
      s = s.replace(/\b(true|false|null)\b/g, '<span class="ck-kw">$1</span>');
    }
  }
  s = s.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="ck-num">$1</span>');

  const petaSlot = new Map(slot);
  return s.replace(/\u0000_([A-Z]+)_\u0001/g, (_, k) => petaSlot.get(k) || '');
}

/** Terapkan/cabut syntax highlighting pada semua `.b-code` saat keluar/masuk Mode Baca. */
export function terapkanSorotKodeBaca(root, aktif) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.b-code').forEach(el => {
    if (aktif) {
      if (el.dataset.rawCode === undefined) {
        const raw = (el.innerText !== undefined ? el.innerText : el.textContent || '').replace(/\u200b/g, '');
        el.dataset.rawCode = raw;
      }
      const lang = el.getAttribute('data-lang') || '';
      const peg = el.querySelector('.bh');
      el.innerHTML = sorotSintaksisKode(el.dataset.rawCode, lang);
      if (peg) el.appendChild(peg);
      el.classList.add('code-hl');
    } else if (el.dataset.rawCode !== undefined) {
      const raw = el.dataset.rawCode;
      const peg = el.querySelector('.bh');
      delete el.dataset.rawCode;
      el.textContent = raw;
      if (peg) el.appendChild(peg);
      el.classList.remove('code-hl');
    }
  });
}
