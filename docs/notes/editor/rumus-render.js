/* Mesin renderer rumus matematika LaTeX-ringan offline & aman XSS + definisi keypad simbol.
   Diekstrak dari blok-generasi-baru.js (Gelombang 6). */

import { esc } from '../../core/dom.js?v=20261212080826';
import { t as tr } from '../../core/i18n.js?v=20261212080826';

export const SIMBOL_MATH = {
  '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\delta': 'δ', '\\epsilon': 'ε',
  '\\zeta': 'ζ', '\\eta': 'η', '\\theta': 'θ', '\\lambda': 'λ', '\\mu': 'μ',
  '\\xi': 'ξ', '\\pi': 'π', '\\rho': 'ρ', '\\sigma': 'σ', '\\tau': 'τ',
  '\\phi': 'φ', '\\psi': 'ψ', '\\omega': 'ω', '\\Gamma': 'Γ', '\\Delta': 'Δ',
  '\\Lambda': 'Λ', '\\Pi': 'Π', '\\Sigma': '∑', '\\Phi': 'Φ', '\\Psi': 'Ψ',
  '\\Omega': 'Ω', '\\infty': '∞', '\\pm': '±', '\\mp': '∓', '\\times': '×',
  '\\cdot': '·', '\\div': '÷', '\\neq': '≠', '\\leq': '≤', '\\geq': '≥',
  '\\approx': '≈', '\\equiv': '≡', '\\sim': '∼', '\\propto': '∝',
  '\\rightarrow': '→', '\\leftarrow': '←', '\\to': '→',
  '\\Rightarrow': '⇒', '\\Leftarrow': '⇐', '\\Leftrightarrow': '⇔',
  '\\sum': '∑', '\\prod': '∏', '\\int': '∫', '\\oint': '∮', '\\partial': '∂', '\\nabla': '∇',
  '\\in': '∈', '\\notin': '∉', '\\subset': '⊂', '\\subseteq': '⊆', '\\cup': '∪', '\\cap': '∩',
  '\\forall': '∀', '\\exists': '∃', '\\therefore': '∴', '\\because': '∵',
  '\\angle': '∠', '\\perp': '⊥', '\\parallel': '∥', '\\deg': '°',
  '\\lfloor': '⌊', '\\rfloor': '⌋', '\\lceil': '⌈', '\\rceil': '⌉',
  '\\lim': 'lim', '\\sin': 'sin', '\\cos': 'cos', '\\tan': 'tan', '\\log': 'log', '\\ln': 'ln',
};

export const KEYPAD_RUMUS_TABS = {
  aljabar: [
    ['\\frac{}{}', 'a/b'],
    ['\\sqrt{}', '√x'],
    ['\\sqrt[3]{}', '∛x'],
    ['^{2}', 'x²'],
    ['_{i}', 'xᵢ'],
    ['\\pm ', '±'],
    ['\\times ', '×'],
    ['\\div ', '÷'],
    ['\\leq ', '≤'],
    ['\\geq ', '≥'],
    ['\\neq ', '≠'],
    ['\\approx ', '≈'],
  ],
  kalkulus: [
    ['\\sum_{i=1}^{n}', '∑'],
    ['\\prod_{i=1}^{n}', '∏'],
    ['\\int_{a}^{b}', '∫'],
    ['\\lim_{x \\to 0}', 'lim'],
    ['\\partial ', '∂'],
    ['\\nabla ', '∇'],
    ['\\infty', '∞'],
    ['\\Rightarrow ', '⇒'],
    ['\\Leftrightarrow ', '⇔'],
    ['\\in ', '∈'],
    ['\\forall ', '∀'],
    ['\\therefore ', '∴'],
  ],
  yunani: [
    ['\\alpha', 'α'],
    ['\\beta', 'β'],
    ['\\gamma', 'γ'],
    ['\\theta', 'θ'],
    ['\\lambda', 'λ'],
    ['\\pi', 'π'],
    ['\\sigma', 'σ'],
    ['\\Delta', 'Δ'],
    ['\\Omega', 'Ω'],
    ['\\vec{}', 'v⃗'],
    ['\\binom{n}{k}', '(n/k)'],
    ['\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', '[M]'],
  ],
};

/** Render ekspresi TeX ringan menjadi HTML tipografi matematika 100% offline & aman XSS. */
export function renderRumusMatematika(mentah) {
  let s = esc(String(mentah || '').trim());
  if (!s) return `<span class="math-empty">${esc(tr('Ketuk untuk mengisi rumus…'))}</span>`;

  s = s.replace(/\\text\{([^{}]*)\}/g, '<span class="math-txt">$1</span>');

  s = s.replace(/\\begin\{(p|b|v)?matrix\}([\s\S]*?)\\end\{(?:p|b|v)?matrix\}/g, (_, jenis, isi) => {
    const baris = isi.trim().split(/\\\\/).map(r =>
      `<tr>${r.split('&').map(c => `<td>${c.trim()}</td>`).join('')}</tr>`
    ).join('');
    const tbl = `<table class="math-mat">${baris}</table>`;
    if (jenis === 'p') return `<span class="math-delim">(</span>${tbl}<span class="math-delim">)</span>`;
    if (jenis === 'b') return `<span class="math-delim">[</span>${tbl}<span class="math-delim">]</span>`;
    if (jenis === 'v') return `<span class="math-delim">|</span>${tbl}<span class="math-delim">|</span>`;
    return tbl;
  });

  s = s.replace(/\\binom\{([^{}]+)\}\{([^{}]+)\}/g,
    '<span class="math-binom"><span class="mb-d">(</span><span class="mb-s"><span>$1</span><span>$2</span></span><span class="mb-d">)</span></span>');

  s = s.replace(/\\vec\{([^{}]+)\}/g, '<span class="math-vec">$1</span>');
  s = s.replace(/\\overline\{([^{}]+)\}/g, '<span class="math-over">$1</span>');

  s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
  s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/\^([a-zA-Z0-9+\-]+)/g, '<sup>$1</sup>');
  s = s.replace(/_([a-zA-Z0-9+\-]+)/g, '<sub>$1</sub>');

  for (let i = 0; i < 2; i++) {
    s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g,
      '<span class="math-sqrt"><sup class="ms-n">$1</sup><span class="ms-v">√</span><span class="ms-b">$2</span></span>');
    s = s.replace(/\\sqrt\{([^{}]+)\}/g,
      '<span class="math-sqrt"><span class="ms-v">√</span><span class="ms-b">$1</span></span>');
  }

  for (let i = 0; i < 3; i++) {
    s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,
      '<span class="math-frac"><span class="mf-num">$1</span><span class="mf-den">$2</span></span>');
  }

  const urutKunci = Object.keys(SIMBOL_MATH).sort((a, b) => b.length - a.length);
  for (const k of urutKunci) {
    s = s.split(k).join(SIMBOL_MATH[k]);
  }
  return s;
}
