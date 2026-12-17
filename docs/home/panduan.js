import { TEMA_STUDIO } from './tema-studio.js?v=20261216024527';

// Pertahankan seluruh rentang tumpukan, termasuk slot nonaktif di antaranya.
export const kebutuhan = [
  ['rencana','Mengatur hari',['agenda','fokus','ringkas']],
  ['belajar','Belajar dan fokus',['bento','fokus','spotlight']],
  ['ide','Mencatat ide',['coretan','lanjut','spotlight','kilas']],
  ['santai','Menikmati waktu luang',['musik','kenangan','sahabat']],
  ['rutin','Menjaga kebiasaan',['habit','bento','ringkas']],
];
export function urutanPanduan(w,pilihan) {
  const prioritas = [...new Set(pilihan.flatMap(k=>kebutuhan.find(x=>x[0]===k)?.[2] || []))];
  const tetap = new Set();
  for (const [id,atas] of Object.entries(w.sambung)) {
    const awal = w.urutan.indexOf(atas);
    if (awal>=0) for (const x of w.urutan.slice(awal,w.urutan.indexOf(id)+1)) tetap.add(x);
  }
  const bebas = id=>w.tampil[id] && !w.kunci[id] && !tetap.has(id);
  const antre = w.urutan.filter(bebas).sort((a,b)=>{
    const nilai = id=>prioritas.includes(id)?prioritas.indexOf(id):Infinity;
    return nilai(a)-nilai(b);
  });
  return w.urutan.map(id=>bebas(id)?antre.shift():id);
}

const suasana = {cozy:'Soft & Cozy',midnight:'Midnight',signature:'Nature',minimal:'Minimal',pastel:'Dreamy'};
const gaya = {kartu:'Kartu',hero:'Hero',penuh:'Penuh',melayang:'Melayang',mati:'Nonaktif'};
function visual(tr) {
  const opsi = (id,nama,data)=>`<label>${tr(nama)}<select data-bp-opsi="${id}">
    <option value="">${tr('Tanpa perubahan')}</option>
    ${Object.entries(data).map(([k,v])=>`<option value="${k}">${tr(v)}</option>`).join('')}</select></label>`;
  return `<h4>${tr('Suasana dan karakter')}</h4>
    <div class="bp-pal">
      ${Object.entries(suasana).map(([id,nama])=>{
        const [a,b,c] = TEMA_STUDIO.find(x=>x.id===id).swatch;
        return `<button type="button" data-bp-tema="${id}" aria-pressed="false"><i style="background:linear-gradient(110deg,${a},${b});border-right:8px solid ${c}"></i>${nama}</button>`;
      }).join('')}
    </div>
    <p>${tr('Ketuk lagi untuk membatalkan. Tema mengubah latar, jam, dan kartu. Warna terkunci tetap dipertahankan.')}</p>
    <div class="bp-opsi">${opsi('mode','Sahabat Hara',gaya)}${opsi('ukuran','Ukuran karakter',{kecil:'Kecil',normal:'Normal',besar:'Besar'})}${opsi('sisi','Posisi',{kiri:'Kiri',kanan:'Kanan'})}</div>
    <div class="bp-contoh"><div><small>${tr('Contoh visual')}</small><strong></strong><span></span></div><img alt="" loading="lazy"></div>
    <p>${tr('Contoh dengan Maou. Karakter aktif dan izin tidak berubah.')}</p>`;
}

export function panelPanduan(tr) {
  return `<details class="bh-panduan">
    <summary><span>${tr('Personalisasi Beranda')}<small>${tr('Panduan opsional')}</small></span></summary>
    <h4>${tr('Apa yang ingin kamu utamakan?')}</h4>
    <p>${tr('Pilih satu atau beberapa kebutuhan. Pilihan pertama diprioritaskan. Hanya urutan widget aktif yang berubah.')}</p>
    <div class="bp-pilih">${kebutuhan.map(([id,nama])=>`<button type="button" data-bp="${id}" aria-pressed="false">${tr(nama)}</button>`).join('')}</div>
    ${visual(tr)}
    <h4>${tr('Pratinjau urutan')}</h4><ol></ol>
    <p role="status"></p>
    <div class="bp-aksi"><button type="button" data-bp="lewati">${tr('Lewati')}</button><button type="button" data-bp="simpan" disabled>${tr('Terapkan')}</button></div>
  </details>`;
}

export function pasangPanduan(bg,{ambil,simpan,paduVisual,perilaku,simpanPerilaku,selesai,daftar,tr}) {
  const panel = bg.querySelector('.bh-panduan');
  if (!panel) return;
  const pilihan = [];
  const status = panel.querySelector('[role=status]');
  const terapkan = panel.querySelector('[data-bp=simpan]');
  const pilih = id=>panel.querySelector(`[data-bp-opsi="${id}"]`);
  const contoh = panel.querySelector('.bp-contoh');
  let awal, draf, ukuran, preset = '';
  const tanda = ()=>JSON.stringify([ambil(),perilaku().ukuran]);
  function intip() {
    awal = tanda();
    const [tema,lama] = JSON.parse(awal);
    const palet = TEMA_STUDIO.find(x=>x.id===preset);
    draf = palet ? paduVisual(tema,palet.patch) : tema;
    const w = draf.widget;
    const mode = pilih('mode').value || (w.tampil.sahabat?draf.sahabat.mode:'mati');
    const skala = ['hero','penuh','melayang'].includes(mode);
    pilih('ukuran').parentElement.hidden = !skala;
    pilih('sisi').parentElement.hidden = mode!=='melayang';
    ukuran = skala && pilih('ukuran').value || lama;
    if (pilih('mode').value) {
      w.tampil.sahabat = mode!=='mati';
      if (mode!=='mati') draf.sahabat.mode = mode;
    }
    if (mode==='melayang' && pilih('sisi').value) draf.sahabat.kiri = pilih('sisi').value==='kiri';
    const lamaUrutan = w.urutan;
    const urutan = urutanPanduan(w,pilihan);
    w.urutan = urutan;
    const berubah = JSON.stringify([draf,ukuran])!==awal;
    const kosong = !Object.values(w.tampil).some(Boolean);
    terapkan.disabled = !berubah || kosong;
    status.textContent = kosong ? tr('Sisakan minimal satu widget') : pilihan.length && !berubah ? tr('Urutan sudah sesuai atau posisi widget terkunci.') : '';
    contoh.style.background = palet ? `linear-gradient(125deg,${draf.latar.warna1},${draf.latar.warna2})` : '';
    contoh.querySelector('strong').textContent = suasana[preset] || tr('Tanpa perubahan');
    contoh.querySelector('span').textContent = tr(gaya[mode] || mode);
    contoh.classList.toggle('bp-kiri',mode==='melayang' && draf.sahabat.kiri);
    const img = contoh.querySelector('img');
    img.hidden = mode==='mati';
    const aset = mode==='melayang'?'chibi':mode==='penuh'?'penuh':'hero';
    img.src = `asisten/aset/maou-${aset}.webp`;
    img.style.height = ({kecil:78,normal:98,besar:118})[ukuran]+'px';
    const list = panel.querySelector('ol');
    list.replaceChildren();
    for (const id of urutan.filter(id=>w.tampil[id])) {
      const li = panel.ownerDocument.createElement('li');
      li.textContent = tr(daftar.find(x=>x.id===id).nama);
      li.classList.toggle('bp-baru',urutan.indexOf(id)<lamaUrutan.indexOf(id));
      list.append(li);
    }
  }
  panel.ontoggle = ()=>{ if (panel.open) intip(); };
  panel.onchange = intip;
  panel.onclick = e=>{
    const warna = e.target.closest('[data-bp-tema]');
    if (warna) {
      preset = preset===warna.dataset.bpTema?'':warna.dataset.bpTema;
      for (const item of panel.querySelectorAll('[data-bp-tema]')) item.setAttribute('aria-pressed',String(item.dataset.bpTema===preset));
      intip();
      return;
    }
    const btn = e.target.closest('[data-bp]');
    if (!btn) return;
    const id = btn.dataset.bp;
    if (id==='lewati') {
      pilihan.length = 0;
      preset = '';
      panel.querySelectorAll('select').forEach(el=>el.value='');
      panel.querySelectorAll('[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'));
      panel.open = false;
      panel.querySelector('summary').focus();
    } else if (id==='simpan') {
      if (tanda()!==awal) { intip(); status.textContent = tr('Susunan berubah. Periksa pratinjau lagi.'); return; }
      const lama = perilaku().ukuran;
      const ganti = ukuran!==lama;
      if (ganti && !simpanPerilaku('ukuran',ukuran)) { status.textContent = tr('Pengaturan gagal disimpan'); return; }
      if (simpan(draf)) selesai();
      else {
        if (ganti) simpanPerilaku('ukuran',lama);
        status.textContent = tr('Pengaturan gagal disimpan');
      }
    } else {
      if (pilihan.includes(id)) pilihan.splice(pilihan.indexOf(id),1); else pilihan.push(id);
      btn.setAttribute('aria-pressed',String(pilihan.includes(id)));
      intip();
    }
  };
}
