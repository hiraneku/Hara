/* Ikon SVG ringkas & tajam untuk ruang gelap Studio Foto. */

const P = {
  crop:      '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  filter:    '<circle cx="9.5" cy="9.5" r="5.5"/><circle cx="14.5" cy="14.5" r="5.5"/>',
  cahaya:    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  warna:     '<path d="M12 2.8S6 9.9 6 14.4a6 6 0 0 0 12 0C18 9.9 12 2.8 12 2.8z"/>',
  detail:    '<path d="M12 3 3 19h18L12 3z"/><path d="M12 9v5"/>',
  rotKiri:   '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  rotKanan:  '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  balikH:    '<path d="M12 3v18"/><path d="m8 7-5 5 5 5V7z"/><path d="m16 7 5 5-5 5V7z"/>',
  balikV:    '<path d="M3 12h18"/><path d="m7 8 5-5 5 5H7z"/><path d="m7 16 5 5 5-5H7z"/>',
  undo:      '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>',
  redo:      '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>',
  banding:   '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
  hist:      '<path d="M4 19h16"/><path d="M6 19v-5M10 19V9M14 19v-8M18 19v-4"/>',
  ekspor:    '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
  buka:      '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-9 9"/>',
  reset:     '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/>',
  auto:      '<path d="m12 3 1.7 4.6L18.3 9l-4.6 1.7L12 15.3l-1.7-4.6L5.7 9l4.6-1.4z"/><path d="M5 19l1-2.5L8.5 16 6 15l-1-2.5L4 15l-2.5 1L4 16.5z"/>',
  tambah:    '<path d="M12 5v14M5 12h14"/>',
  hapus:     '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  salin:     '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  tempel:    '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  zoomIn:    '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
  zoomOut:   '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
  tutup:     '<path d="M6 6l12 12M18 6 6 18"/>',
  centang:   '<path d="M5 12.5 10 17.5 19 6.5"/>',
  proyek:    '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  catatan:   '<path d="M5 3h9l5 5v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
  bagi:      '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.3 10.8 7.4-3.6M8.3 13.2l7.4 3.6"/>',
  lebih:     '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
};

export function ikon(nama, kelas = '') {
  return `<svg class="ft-ico${kelas ? ' ' + kelas : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[nama] || ''}</svg>`;
}
