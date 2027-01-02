/* Layar Buku Catatan Maou (asisten-buku — 23.2/S11): panel visual diary
   harian di atas store IndexedDB yang sudah ada (memori-idb). Daftar
   mengikuti kompartemen aktif persis seperti sesi chat (ordinary/owner)
   dan karakter aktif — entri kompartemen lain tidak pernah tampil.
   Tulis/sunting lewat store yang sama dengan jalur chat 21.5, termasuk
   penolakan rahasia; hapus langsung dari panel yang memang dibuka
   khusus untuk mengelola catatan ini. */
import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { go } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { karakterAktif } from './karakter.js?v=20261216024527';
import { pembicaraAktifSekarang } from './owner-bond.js?v=20261216024527';
import {
  daftarBukuCatatanMaou, tulisBukuCatatanMaou,
  updateBukuCatatanMaou, hapusBukuCatatanMaou,
} from './memori-idb.js?v=20261216024527';

/* Kosakata mood yang sama dengan deteksi emosi persona-runtime. */
const MOODS_BUKU = Object.freeze([
  { id: 'nyaman', label: 'Nyaman' },
  { id: 'bahagia', label: 'Bahagia' },
  { id: 'sedih', label: 'Sedih' },
  { id: 'penasaran', label: 'Penasaran' },
  { id: 'malu', label: 'Malu' },
  { id: 'gugup', label: 'Gugup' },
  { id: 'marah_tenang', label: 'Marah Tenang' },
]);

let editId = '';

function konteksBuku() {
  const kar = karakterAktif();
  return {
    kar,
    komp: kar?.ownerBond?.aktif ? pembicaraAktifSekarang(kar) : 'ordinary',
    karakterId: kar?.id || 'maou-sylvaine',
  };
}

const labelMood = id => MOODS_BUKU.find(m => m.id === id)?.label || String(id || '').trim() || 'Nyaman';
const fmtTanggalBuku = iso => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : String(iso || '');
};

function htmlIsiBuku() {
  const { komp, karakterId } = konteksBuku();
  const entri = daftarBukuCatatanMaou({ kompartemen: komp, karakterId, batas: 60 });
  return `
  <form id="as-buku-form" class="as-buku-form">
    <textarea class="as-buku-ta" name="isi" rows="3" maxlength="800" placeholder="${esc(tr('Tulis isi catatan harian…'))}" aria-label="${esc(tr('Tulis isi catatan harian…'))}" required></textarea>
    <div class="as-buku-form-row">
      <label class="as-buku-mood-lab">${esc(tr('Mood'))}
        <select class="as-buku-mood-sel" name="mood">${MOODS_BUKU.map(m => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join('')}</select>
      </label>
      <button type="submit" class="as-buku-simpan">${esc(tr('Tulis entri hari ini'))}</button>
    </div>
  </form>
  <div class="as-buku-list">
    ${entri.length ? entri.map(item => `
    <article class="as-buku-item" data-buku-id="${esc(item.id)}">
      <header class="as-buku-head">
        <time datetime="${esc(item.tanggalIso || '')}">${esc(fmtTanggalBuku(item.tanggalIso))}</time>
        <span class="as-buku-mood">${esc(labelMood(item.mood))}</span>
      </header>
      ${editId === item.id ? `
      <div class="as-buku-edit">
        <textarea class="as-buku-ta" data-buku-edit-ta rows="3" maxlength="800" aria-label="${esc(tr('Sunting isi catatan'))}">${esc(item.isi)}</textarea>
        <div class="as-buku-acts">
          <button type="button" class="as-buku-btn utama" data-buku="simpan" data-id="${esc(item.id)}">${esc(tr('Simpan'))}</button>
          <button type="button" class="as-buku-btn" data-buku="batal">${esc(tr('Batal'))}</button>
        </div>
      </div>` : `
      <p class="as-buku-isi">${esc(item.isi)}</p>
      <div class="as-buku-acts">
        <button type="button" class="as-buku-btn" data-buku="sunting" data-id="${esc(item.id)}">${esc(tr('Sunting'))}</button>
        <button type="button" class="as-buku-btn bahaya" data-buku="hapus" data-id="${esc(item.id)}">${esc(tr('Hapus'))}</button>
      </div>`}
    </article>`).join('') : `<p class="as-buku-kosong">${esc(tr('Belum ada catatan harian.'))}</p>`}
  </div>`;
}

function segarkanBuku() {
  const isi = document.getElementById('as-buku-isi');
  if (isi) isi.innerHTML = htmlIsiBuku();
}

export function renderBukuCatatanMaou() {
  const { komp, karakterId } = konteksBuku();
  const jumlah = daftarBukuCatatanMaou({ kompartemen: komp, karakterId, batas: 60 }).length;
  return `
    <div class="as-lab-root" id="as-buku-root">
      <header class="as-hdr as-lab-hdr">
        <button type="button" class="as-ikon-btn" id="as-buku-kembali" aria-label="${esc(tr('Kembali'))}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <div class="as-lab-judul-wrap">
          <h1 class="as-judul">${esc(tr('Buku Catatan Maou'))}</h1>
          <div class="as-sub as-lab-sub">
            <span class="as-dot-live" aria-hidden="true"></span>
            <span>${esc(tr('Catatan harian Maou — hanya tersimpan di perangkat ini'))} · ${jumlah}</span>
          </div>
        </div>
      </header>
      <div class="as-lab-isi" id="as-buku-isi">
        ${htmlIsiBuku()}
      </div>
    </div>`;
}

export function pasangEventBukuCatatanMaou() {
  const root = document.getElementById('as-buku-root');
  if (!root || root.dataset.terpasang) return;
  root.dataset.terpasang = '1';

  document.getElementById('as-buku-kembali')?.addEventListener('click', () => go('asisten'));

  root.addEventListener('submit', async e => {
    const form = e.target.closest('#as-buku-form');
    if (!form) return;
    e.preventDefault();
    const fd = new FormData(form);
    const { komp, karakterId } = konteksBuku();
    const res = await tulisBukuCatatanMaou({
      isi: String(fd.get('isi') || ''),
      mood: String(fd.get('mood') || 'nyaman'),
      kompartemen: komp,
      karakterId,
    });
    if (!res) { toast(tr('Isi entri mengandung rahasia dan tidak bisa disimpan.')); return; }
    editId = '';
    toast(tr('Entri tersimpan di Buku Catatan Maou'));
    segarkanBuku();
  });

  root.addEventListener('click', async e => {
    const btn = e.target.closest('[data-buku]');
    if (!btn) return;
    const aksi = btn.dataset.buku;
    const id = btn.dataset.id || '';
    const { komp } = konteksBuku();
    if (aksi === 'sunting') {
      editId = id;
      segarkanBuku();
      root.querySelector('[data-buku-edit-ta]')?.focus();
    } else if (aksi === 'batal') {
      editId = '';
      segarkanBuku();
    } else if (aksi === 'simpan') {
      const ta = btn.closest('.as-buku-edit')?.querySelector('[data-buku-edit-ta]');
      const res = await updateBukuCatatanMaou(id, { isi: ta?.value || '' }, { kompartemen: komp });
      if (!res) { toast(tr('Isi entri mengandung rahasia dan tidak bisa disimpan.')); return; }
      editId = '';
      toast(tr('Entri diperbarui'));
      segarkanBuku();
    } else if (aksi === 'hapus') {
      const ok = await hapusBukuCatatanMaou(id, { kompartemen: komp });
      if (editId === id) editId = '';
      if (ok) toast(tr('Entri dihapus'));
      segarkanBuku();
    }
  });
}
